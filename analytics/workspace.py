"""Operational reports over the existing CRM ledger."""
import argparse
import json
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from commerce import queue_notice
from ledger import Conflict, Ledger, field, identifier, occurred_at, utc

MOSCOW = ZoneInfo('Europe/Moscow')
STATUSES = (
    'paid', 'access_granted', 'awaiting_materials', 'materials_received',
    'reviewing', 'feedback_sent', 'completed',
)
TARIFF_REVIEW = 'review'
SECTIONS = {'overview', 'content', 'magnets', 'lessons', 'broadcasts', 'funnels', 'people', 'reviews'}


def period(start, end):
    if not start or not end:
        raise ValueError('Both Moscow dates are required')
    start, end = date.fromisoformat(start), date.fromisoformat(end)
    if not 0 <= (end - start).days <= 365:
        raise ValueError('Invalid reporting period')
    return tuple(occurred_at(datetime.combine(day, datetime.min.time(), MOSCOW).isoformat())
                 for day in (start, end + timedelta(days=1)))


def as_dicts(rows):
    return [dict(row) for row in rows]


def review_queue(db):
    return as_dicts(db.execute("""
        SELECT o.order_id, o.contact_id, c.name, c.username, o.paid_at, a.status AS access_status,
               coalesce(r.status, CASE WHEN a.status='granted' THEN 'access_granted' ELSE 'paid' END) AS status,
               r.assignee, r.materials_received_at, r.support_started_at, r.support_due_at, r.updated_at
        FROM orders o JOIN contacts c USING(contact_id) LEFT JOIN access a USING(order_id)
        LEFT JOIN reviews r USING(order_id)
        WHERE o.tariff=? AND o.paid_at IS NOT NULL AND o.refunded_minor<o.amount_minor
        ORDER BY coalesce(r.status,'')='completed', o.paid_at, o.order_id
    """, (TARIFF_REVIEW,)))


def update_review(ledger, data):
    order_id = identifier(data.get('order_id'))
    if not order_id:
        raise ValueError('An order is required')
    key = identifier(data.get('idempotency_key'))
    actor = field(data.get('actor'))
    status = data.get('status')
    if not key or not actor or status not in STATUSES:
        raise ValueError('A status, operator and idempotency key are required')
    requested = {name: field(data.get(name)) for name in ('assignee', 'support_started_at', 'support_due_at')}
    for name in ('support_started_at', 'support_due_at'):
        if requested[name]:
            requested[name] = occurred_at(requested[name])
    payload = {'status': status, 'actor': actor, **requested}
    with ledger.transaction() as db:
        current = next((row for row in review_queue(db) if row['order_id'] == order_id), None)
        if not current:
            raise LookupError('Confirmed review order not found')
        if not ledger.event(db, 'crm', 'review_status_changed', key, order_id=order_id,
                            contact_id=current['contact_id'], payload=payload):
            return current
        current_index, requested_index = map(STATUSES.index, (current['status'], status))
        if requested_index not in {current_index, current_index + 1}:
            raise Conflict('Move a review to the next status')
        if requested_index >= 1 and current['access_status'] != 'granted':
            raise Conflict('Channel access has not been confirmed')
        values = {name: requested[name] or current[name] for name in requested}
        if values['support_due_at'] and (not values['support_started_at']
                                        or values['support_due_at'] < values['support_started_at']):
            raise ValueError('The explicit support deadline must follow its start')
        now = utc()
        received = current['materials_received_at']
        if not received and status == 'materials_received':
            received = now
            queue_notice(db, order_id, 'materials_notice', now)
        db.execute("""
            INSERT INTO reviews(order_id,status,assignee,materials_received_at,support_started_at,support_due_at,updated_at)
            VALUES(?,?,?,?,?,?,?)
            ON CONFLICT(order_id) DO UPDATE SET status=excluded.status, assignee=excluded.assignee,
                materials_received_at=excluded.materials_received_at, support_started_at=excluded.support_started_at,
                support_due_at=excluded.support_due_at, updated_at=excluded.updated_at
        """, (order_id, status, values['assignee'], received, values['support_started_at'], values['support_due_at'], now))
        return {**current, **values, 'status': status, 'materials_received_at': received, 'updated_at': now}


def workspace_report(db, mode, section, start, end):
    if section not in SECTIONS:
        raise ValueError('Unknown report')
    bounds = period(start, end)
    event_filter = "mode=? AND event_at>=? AND event_at<? AND confirmation IN ('confirmed','observed')"
    args = (mode, *bounds)
    if section == 'reviews':
        return review_queue(db)
    if section == 'overview':
        rows = as_dicts(db.execute(f"""
            SELECT event_name AS metric, count(*) AS events, count(DISTINCT contact_id) AS people
            FROM events WHERE {event_filter} GROUP BY event_name ORDER BY event_name
        """, args))
        new = db.execute('SELECT count(*) FROM contacts WHERE first_at>=? AND first_at<?', bounds).fetchone()[0]
        rows.insert(0, {'metric': 'new_contacts', 'events': new, 'people': new})
        return rows
    if section == 'content':
        return as_dicts(db.execute(f"""
            WITH traffic AS (
                SELECT content_id,count(DISTINCT contact_id) AS entries FROM events
                WHERE {event_filter} AND event_name IN ('start','repeat_start') GROUP BY content_id
            ), sales AS (
                SELECT content_id,count(*) AS payments,sum(amount_minor) AS gross_minor
                FROM orders WHERE paid_at>=? AND paid_at<? GROUP BY content_id
            )
            SELECT c.content_id,c.platform,c.views,c.sample_at,coalesce(t.entries,0) AS entries,
                   coalesce(s.payments,0) AS payments,coalesce(s.gross_minor,0) AS gross_minor
            FROM content c LEFT JOIN traffic t USING(content_id) LEFT JOIN sales s USING(content_id)
            ORDER BY payments DESC, entries DESC, c.content_id
        """, (*args, *bounds)))
    if section == 'lessons':
        return as_dicts(db.execute(f"""
            SELECT lm,event_name,json_extract(payload,'$.percent') AS checkpoint,count(*) AS events,
                   count(DISTINCT contact_id) AS people
            FROM events WHERE {event_filter} AND event_name IN (
                'lm_issued','lm_reissued','video_opened','video_started','video_checkpoint','video_completed','cta'
            )
            GROUP BY lm,event_name,checkpoint ORDER BY lm,event_name,checkpoint
        """, args))
    if section == 'people':
        return as_dicts(db.execute(f"""
            SELECT c.contact_id,c.name,c.username,c.first_source,c.first_content_id,
                   c.last_source,c.last_content_id,c.subscription_status,c.active_lm,c.warmup_status
            FROM contacts c
            WHERE EXISTS(SELECT 1 FROM events e WHERE e.contact_id=c.contact_id AND {event_filter})
            ORDER BY c.last_at DESC,c.contact_id LIMIT 1000
        """, args))
    groups = {
        'magnets': ('lm', "AND lm IS NOT NULL"),
        'broadcasts': ('lm,block_id', "AND block_id IS NOT NULL AND event_name IN "
                       "('message_step_reached','message_sent','cta','stop','unsubscribe','blocked')"),
        'funnels': ('lm,funnel_id,block_id', 'AND funnel_id IS NOT NULL'),
    }
    columns, rule = groups[section]
    return as_dicts(db.execute(f"""
        SELECT {columns},event_name,count(*) AS events,count(DISTINCT contact_id) AS people
        FROM events WHERE {event_filter} {rule}
        GROUP BY {columns},event_name ORDER BY {columns},event_name
    """, args))


def digest(db, mode, start, end, weekly=False):
    sections = ('overview', 'content', 'magnets', 'lessons', 'broadcasts', 'funnels') if weekly else ('overview',)
    reports = {name: workspace_report(db, mode, name, start, end) for name in sections}
    reports['sales'] = as_dicts(db.execute("""
        SELECT tariff, currency, count(*) AS payments, sum(amount_minor) AS gross_minor
        FROM orders WHERE paid_at>=? AND paid_at<? GROUP BY tariff,currency ORDER BY tariff,currency
    """, period(start, end)))
    reports['refunds'] = as_dicts(db.execute("""
        SELECT json_extract(payload,'$.tariff') AS tariff, count(*) AS refunds,
               sum(json_extract(payload,'$.amount_minor')) AS refunded_minor
        FROM events
        WHERE mode=? AND source_system='prodamus' AND event_name='payment_refunded'
          AND confirmation='confirmed' AND event_at>=? AND event_at<?
        GROUP BY tariff ORDER BY tariff
    """, (mode, *period(start, end))))
    reports['reviews_open'] = sum(row['status'] != 'completed' for row in review_queue(db))
    return {'mode': mode, 'from_msk': start, 'through_msk': end, 'reports': reports}


def telegram_digest(report):
    reports = report['reports']
    events = {row['metric']: row for row in reports['overview']}
    labels = {
        'new_contacts': 'Новые пользователи', 'subscription_yes': 'Подтверждённые подписки',
        'lm_issued': 'Выданные лид-магниты', 'video_started': 'Зрители уроков',
        'tariff_select': 'Выборы тарифа', 'access_failed': 'Ошибки выдачи доступа',
    }
    lines = [f"Дорогой SMM · {report['from_msk']} – {report['through_msk']} (МСК)"]
    if report['mode'] == 'test':
        lines.append('Тестовые данные')
    for event, label in labels.items():
        aggregate = 'people' if event in {'subscription_yes', 'video_started'} else 'events'
        lines.append(f"{label} · {events.get(event, {}).get(aggregate, 0)}")
    names = {'sam': 'САМ', 'review': 'С РАЗБОРОМ'}
    for row in reports['sales']:
        tariff = names[row['tariff']]
        lines.append(f"{tariff} · оплат {row['payments']} · {row['gross_minor'] / 100:,.2f} ₽")
    for row in reports['refunds']:
        tariff = names[row['tariff']]
        lines.append(f"{tariff} · возвратов {row['refunds']} · {row['refunded_minor'] / 100:,.2f} ₽")
    lines.append(f"Открытые разборы · {reports['reviews_open']}")
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description='Create an internal CRM report without sending it')
    parser.add_argument('--db', required=True)
    parser.add_argument('--mode', required=True, choices=['test','live'])
    parser.add_argument('--from', dest='start', required=True)
    parser.add_argument('--through', required=True)
    parser.add_argument('--weekly', action='store_true')
    parser.add_argument('--telegram-format', action='store_true', help='Print a compact summary')
    args = parser.parse_args()
    ledger = Ledger(args.db, args.mode)
    with ledger.transaction(write=False) as db:
        report = digest(db, ledger.mode, args.start, args.through, args.weekly)
    print(telegram_digest(report) if args.telegram_format else json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
