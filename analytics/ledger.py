"""The SQLite ledger is the source of truth. Sheets is a projection."""
import hashlib
import json
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

LM_IDS = ('LM01', 'LM02', 'LM03')
IDENTITIES = ('telegram_user_id', 'bothelp_id', 'cuser_id')
BOTHELP_EVENTS = frozenset("""
start repeat_start subscription_prompt subscription_check subscription_yes subscription_no
lm_issued lm_reissued video_click watched_self_report message_step_reached message_sent
cta program_click tariff_view tariff_select pay_click inbound_message help stop resume unsubscribe blocked
""".split())
REQUIRES_PROVIDER_EVIDENCE = {'message_sent', 'unsubscribe', 'blocked'}
EVENT_COLUMNS = tuple("""
event_id idempotency_key contact_id event_at source_system event_name funnel_id block_id
button_id content_id lm order_id confirmation mode
""".split())


class Conflict(ValueError):
    pass


def utc(now=None):
    value = datetime.now(timezone.utc) if now is None else datetime.fromtimestamp(now, timezone.utc)
    return value.isoformat(timespec='milliseconds')


def field(value, limit=160):
    if value is None or value == '':
        return None
    if not isinstance(value, (str, int)) or isinstance(value, bool) or len(str(value)) > limit:
        raise ValueError('Invalid field')
    return str(value)


def identifier(value):
    value = field(value)
    if value is not None and not re.fullmatch(r'[a-zA-Z0-9:_-]+', value):
        raise ValueError('Invalid identifier')
    return value


def occurred_at(value):
    if value is None:
        return utc()
    if not isinstance(value, str):
        raise ValueError('Use an ISO timestamp')
    date = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if date.tzinfo is None:
        raise ValueError('Timestamp must include its offset')
    return date.astimezone(timezone.utc).isoformat(timespec='milliseconds')


class Ledger:
    def __init__(self, path, mode):
        self.path = Path(path)
        self.mode = mode
        if mode not in {'test', 'live'}:
            raise ValueError('Separate test and live databases')
        with self.transaction() as db:
            for migration in sorted(Path(__file__).with_name('migrations').glob('*.sql')):
                db.executescript(migration.read_text())
            db.execute('CREATE TABLE IF NOT EXISTS deployment(mode TEXT NOT NULL)')
            db.execute('INSERT INTO deployment SELECT ? WHERE NOT EXISTS(SELECT 1 FROM deployment)', (mode,))
            if db.execute('SELECT mode FROM deployment').fetchone()[0] != mode:
                raise ValueError('Database was initialized in a different mode')

    @contextmanager
    def transaction(self, write=True):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            db.execute('PRAGMA foreign_keys=ON')
            db.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    def contact(self, db, identities, *, name=None, username=None):
        ids = {k: identifier(identities.get(k)) for k in IDENTITIES}
        ids = {key: value for key, value in ids.items() if value is not None}
        if not ids or ('telegram_user_id' in ids and not re.fullmatch(
                r'[1-9][0-9]{0,19}|local-preview', ids['telegram_user_id'])):
            raise ValueError('A valid provider identity is required')
        matches = db.execute('SELECT * FROM contacts WHERE ' +
                             ' OR '.join(f'{key}=?' for key in ids), tuple(ids.values())).fetchall()
        if len(matches) > 1:
            raise Conflict('Provider identifiers resolve to different contacts')
        if matches:
            contact = matches[0]
            if any(contact[k] not in {None, value} for k, value in ids.items()):
                raise Conflict('Identity differs from verified mapping')
            db.execute('UPDATE contacts SET ' + ','.join(f'{key}=?' for key in ids) +
                       ',name=coalesce(?,name),username=coalesce(?,username) WHERE contact_id=?',
                       (*ids.values(), field(name), field(username), contact['contact_id']))
            return contact['contact_id']
        contact_id = uuid.uuid4().hex
        db.execute('INSERT INTO contacts(contact_id,telegram_user_id,bothelp_id,cuser_id,name,username) VALUES(?,?,?,?,?,?)',
                   (contact_id, *(ids.get(key) for key in IDENTITIES), field(name), field(username)))
        return contact_id

    def event(self, db, system, name, key, *, contact_id=None, event_at=None, confirmation='confirmed', **meta):
        key = identifier(key)
        if key is None:
            raise ValueError('An idempotency key is required')
        event_id = hashlib.sha256(f'{system}:{key}'.encode()).hexdigest()
        lm = meta.get('lm')
        if lm is not None and lm not in LM_IDS:
            raise ValueError('Unknown lead magnet')
        references = [identifier(meta.get(k)) for k in EVENT_COLUMNS[6:12]]
        details = json.dumps(meta.get('payload', {}), ensure_ascii=False, sort_keys=True)
        prior = db.execute('SELECT * FROM events WHERE event_id=?', (event_id,)).fetchone()
        if prior:
            if (prior['contact_id'], prior['event_name'], prior['confirmation'], prior['payload'],
                    *[prior[k] for k in EVENT_COLUMNS[6:12]]) != (
                    contact_id, name, confirmation, details, *references):
                raise Conflict('Idempotency key was reused with a different event')
            return False
        db.execute('INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                   (event_id, key, contact_id, occurred_at(event_at), system, name,
                    *references, confirmation, self.mode, details))
        return True

    def from_bothelp(self, data):
        kind = data.get('event_name')
        if kind not in BOTHELP_EVENTS:
            raise ValueError('Unsupported BotHelp event')
        with self.transaction() as db:
            # IDs arrive only over the authenticated server-to-server route.
            contact = self.contact(db, data, name=data.get('name'), username=data.get('username'))
            key = data.get('idempotency_key')
            when = occurred_at(data.get('event_at'))
            evidence = identifier(data.get('provider_evidence_id'))
            if kind in REQUIRES_PROVIDER_EVIDENCE and not evidence:
                raise ValueError('This event requires provider evidence')
            meta = {k: data[k] for k in EVENT_COLUMNS[6:12] if k in data and k != 'order_id'}
            source = field(data.get('source'))
            inserted = self.event(db, 'bothelp', kind, key, contact_id=contact, event_at=when,
                                  confirmation='observed' if kind == 'message_step_reached' else 'confirmed',
                                  payload={'source': source, 'platform': field(data.get('platform')),
                                           'evidence_id': evidence, 'keyword': field(data.get('keyword'))}, **meta)
            if not inserted:
                return {'contact_id': contact, 'inserted': False}
            if kind in ('start', 'repeat_start'):
                db.execute('UPDATE contacts SET first_at=?,first_source=?,first_content_id=? '
                           'WHERE contact_id=? AND first_at IS NULL', (when, source, meta.get('content_id'), contact))
            if kind in ('start', 'repeat_start', 'cta', 'program_click', 'tariff_select'):
                db.execute('UPDATE contacts SET last_at=?,last_source=coalesce(?,last_source),'
                           'last_content_id=coalesce(?,last_content_id) WHERE contact_id=? AND (last_at IS NULL OR last_at<=?)',
                           (when, source, meta.get('content_id'), contact, when))
            if kind in ('subscription_yes', 'subscription_no', 'unsubscribe'):
                db.execute('UPDATE contacts SET subscription_status=? WHERE contact_id=?', (kind, contact))
            if kind in ('lm_issued', 'stop', 'resume'):
                db.execute("UPDATE contacts SET active_lm=?,warmup_status=? WHERE contact_id=? "
                           "AND NOT EXISTS(SELECT 1 FROM orders WHERE contact_id=? AND paid_at IS NOT NULL)",
                           (meta.get('lm'), 'stopped' if kind == 'stop' else 'active', contact, contact))
            return {'contact_id': contact, 'inserted': True}

    def funnel_gate(self, contact_id):
        with self.transaction(write=False) as db:
            paid = db.execute('SELECT 1 FROM orders WHERE contact_id=? AND paid_at IS NOT NULL', (contact_id,)).fetchone()
            pending = db.execute("SELECT 1 FROM orders WHERE contact_id=? AND status='pending'", (contact_id,)).fetchone()
            return {'purchased': bool(paid), 'pending': not paid and bool(pending)}
