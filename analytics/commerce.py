"""Normalized events from trusted order and payment relays."""
from ledger import Conflict, LM_IDS, field, identifier, occurred_at

PRICES = {'sam': 299000, 'review': 699000}
SUCCESS = 'payment_success'
REFUND = 'payment_refunded'
FAILURE = 'payment_failed'


def queue_notice(db, order_id, kind, when):
    db.execute(
        'INSERT OR IGNORE INTO integration_jobs(job_id,order_id,kind,updated_at) VALUES(?,?,?,?)',
        (f'{kind}:{order_id}', order_id, kind, when),
    )


def required_id(data, name):
    value = identifier(data.get(name))
    if value is None:
        raise ValueError(f'Missing {name}')
    return value


def create_order(ledger, data):
    order_id = required_id(data, 'order_id')
    request_key = required_id(data, 'idempotency_key')
    tariff, lm = data.get('tariff'), data.get('lm')
    if not isinstance(tariff, str) or tariff not in PRICES or lm not in LM_IDS:
        raise ValueError('Expected a known tariff and lead magnet')
    source = field(data.get('source'))
    content_id = identifier(data.get('content_id'))
    block_id = identifier(data.get('block_id'))
    created_at = occurred_at(data.get('event_at'))
    with ledger.transaction() as db:
        contact = ledger.contact(db, data)
        values = contact, lm, tariff, PRICES[tariff], 'RUB', source, content_id, block_id
        stored = db.execute('SELECT * FROM orders WHERE order_id=? OR request_key=?',
                            (order_id, request_key)).fetchall()
        if stored:
            keys = ('contact_id', 'lm', 'tariff', 'amount_minor', 'currency', 'source', 'content_id', 'block_id')
            if len(stored) != 1 or (stored[0]['order_id'], stored[0]['request_key'],
                                    *[stored[0][key] for key in keys]) != (order_id, request_key, *values):
                raise Conflict('The order reference is already in use')
            return {'order_id': order_id, 'inserted': False}
        db.execute("""
            INSERT INTO orders(order_id,request_key,created_at,contact_id,lm,tariff,amount_minor,currency,source,content_id,block_id)
            VALUES(?,?,?,?,?,?,?,?,?,?,?)
        """, (order_id, request_key, created_at, *values))
        ledger.event(db, 'orders', 'order_created', request_key, event_at=created_at, contact_id=contact,
                     lm=lm, content_id=content_id, block_id=block_id, order_id=order_id,
                     payload={'source': source, 'tariff': tariff, 'amount_minor': PRICES[tariff], 'currency': 'RUB'})
        return {'order_id': order_id, 'inserted': True}


def register_receipt(ledger, data):
    kind = data.get('event_name')
    if kind not in (SUCCESS, REFUND, FAILURE):
        raise ValueError('Unexpected payment event')
    order_id = identifier(data.get('order_id'))
    provider_id = required_id(data, 'provider_order_id')
    event_id = required_id(data, 'idempotency_key')
    amount = data.get('amount_minor')
    if type(amount) is not int or amount <= 0 or data.get('currency') != 'RUB':
        raise ValueError('Expected a positive amount in kopecks')
    when = occurred_at(data.get('event_at'))
    with ledger.transaction() as db:
        order = db.execute('SELECT * FROM orders WHERE order_id=?', (order_id,)).fetchone()
        claimed = db.execute('SELECT order_id FROM orders WHERE provider_order_id=?', (provider_id,)).fetchone()
        reason = None
        if not order:
            reason = 'unknown_order'
        elif (claimed and claimed['order_id'] != order_id) or order['provider_order_id'] not in (None, provider_id):
            reason = 'provider_order_mismatch'
        elif kind != REFUND and amount != order['amount_minor']:
            reason = 'amount_mismatch'
        if reason:
            db.execute('INSERT OR IGNORE INTO payment_exceptions VALUES(?,?,?,?,?)',
                       (event_id, order_id, provider_id, when, reason))
            return {'accepted': False, 'reason': reason}
        if kind == SUCCESS and order['paid_at']:
            return {'accepted': True, 'inserted': False}
        recorded = ledger.event(
            db, 'prodamus', kind, event_id, contact_id=order['contact_id'], event_at=when,
            lm=order['lm'], order_id=order_id, block_id=order['block_id'], content_id=order['content_id'],
            payload={'provider_order_id': provider_id, 'amount_minor': amount, 'currency': 'RUB',
                     'tariff': order['tariff'], 'source': order['source']},
        )
        if not recorded:
            return {'accepted': True, 'inserted': False}
        if kind == SUCCESS:
            db.execute("UPDATE orders SET status='paid',paid_at=?,provider_order_id=? WHERE order_id=?",
                       (when, provider_id, order_id))
            db.execute("UPDATE contacts SET active_lm=NULL,warmup_status='purchased' WHERE contact_id=?",
                       (order['contact_id'],))
            db.execute("UPDATE orders SET status='superseded' WHERE contact_id=? AND order_id<>? AND status='pending'",
                       (order['contact_id'], order_id))
            db.execute("INSERT INTO access(access_id,order_id,contact_id,tariff,status,updated_at) VALUES(?,?,?,?,?,?)",
                       (order_id, order_id, order['contact_id'], order['tariff'], 'pending', when))
            queue_notice(db, order_id, 'payment_notice', when)
        elif kind == REFUND:
            refunded = order['refunded_minor'] + amount
            if not order['paid_at'] or refunded > order['amount_minor']:
                raise Conflict('Refund outside the confirmed payment')
            status = 'refunded' if refunded == order['amount_minor'] else 'partially_refunded'
            db.execute("UPDATE orders SET refunded_minor=?,status=? WHERE order_id=?", (refunded, status, order_id))
        elif not order['paid_at'] and order['status'] == 'pending':
            db.execute("UPDATE orders SET status='failed' WHERE order_id=?", (order_id,))
        return {'accepted': True, 'inserted': True}


def record_access(ledger, data):
    kind = data.get('event_name')
    if kind not in ('access_granted', 'access_failed'):
        raise ValueError('Unexpected access event')
    order_id = required_id(data, 'order_id')
    key = required_id(data, 'idempotency_key')
    when = occurred_at(data.get('event_at'))
    error = field(data.get('error'))
    if kind == 'access_failed' and not error:
        raise ValueError('An access failure needs an error code')
    with ledger.transaction() as db:
        row = paid_entitlement(db, order_id)
        return save_access(ledger, db, row, kind, key, when, error)


def paid_entitlement(db, order_id):
    row = db.execute("""
        SELECT a.*,o.lm,o.content_id,c.telegram_user_id,c.cuser_id
        FROM access a JOIN orders o USING(order_id) JOIN contacts c ON c.contact_id=a.contact_id
        WHERE a.order_id=? AND o.paid_at IS NOT NULL AND o.refunded_minor<o.amount_minor
    """, (order_id,)).fetchone()
    if not row:
        raise LookupError('No active entitlement')
    return row


def save_access(ledger, db, row, kind, key, when, error=None):
    status = 'granted' if kind == 'access_granted' else 'failed'
    if row['status'] == 'granted':
        if status == 'failed':
            raise Conflict('Access was already granted')
        return {'inserted': False, 'status': status}
    order_id = row['order_id']
    inserted = ledger.event(db, 'access', kind, key, order_id=order_id, event_at=when,
                            contact_id=row['contact_id'], lm=row['lm'], content_id=row['content_id'],
                            payload={'error': error})
    if inserted:
        db.execute('UPDATE access SET status=?,updated_at=?,error=? WHERE order_id=?',
                   (status, when, error, order_id))
        queue_notice(db, order_id, kind + '_notice', when)
    return {'inserted': inserted, 'status': status}
