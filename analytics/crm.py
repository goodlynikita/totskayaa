"""Mirror the event ledger and latest watch metrics in Google Sheets."""
import fcntl
import json
import os
import sys
from pathlib import Path
from urllib.parse import quote

from ledger import EVENT_COLUMNS, Ledger, utc
from reports import WATCH_COLUMNS, crm_rows

EVENT_DETAIL_COLUMNS = (
    'lesson_id', 'watched_seconds', 'total_seconds', 'duration_seconds',
    'checkpoint_percent', 'completion_percent',
    'source', 'tariff', 'amount_minor', 'currency', 'provider_order_id',
    'access_status', 'access_error',
)
SHEET_EVENT_COLUMNS = EVENT_COLUMNS + EVENT_DETAIL_COLUMNS
VIDEO_EVENTS = ('video_opened', 'video_started', 'video_checkpoint', 'video_completed')
SHEET_EVENTS = (
    'lm_issued', 'lm_reissued', *VIDEO_EVENTS,
    'order_created', 'payment_success', 'payment_failed', 'payment_refunded',
    'access_granted', 'access_failed',
)


def column_name(length):
    lead, rest = divmod(length - 1, 26)
    return (column_name(lead) if lead else '') + chr(65 + rest)


def serialize_event(row):
    details = json.loads(row['payload'])
    values = dict(row)
    if row['event_name'] in VIDEO_EVENTS or row['event_name'] in ('lm_issued', 'lm_reissued'):
        values['lesson_id'] = details.get('lesson_id', row['lm'])
    for key in ('watched', 'total', 'duration'):
        if key + '_ms' in details:
            values[key + '_seconds'] = details[key + '_ms'] / 1000
    values['checkpoint_percent'] = details.get('percent')
    values['completion_percent'] = details.get('threshold_percent')
    for key in ('source', 'tariff', 'amount_minor', 'currency', 'provider_order_id'):
        values[key] = details.get(key)
    if row['event_name'] in ('access_granted', 'access_failed'):
        values['access_status'] = row['event_name'].removeprefix('access_')
        values['access_error'] = details.get('error')
    return values


class Sheets:
    def __init__(self, http, spreadsheet, tab, columns):
        self.http = http
        self.destination_key = f'{spreadsheet}:{tab}'
        self.root = "https://sheets.googleapis.com/v4/spreadsheets/" + quote(spreadsheet, safe="") + "/values/"
        self.tab = "'" + tab.replace("'", "''") + "'"
        self.columns = tuple(columns)
        self.last_column = column_name(len(columns))

    def call(self, method, cells, suffix="", **kw):
        response = self.http.request(method, self.root + quote(self.tab + "!" + cells, safe="") + suffix,
                                     timeout=15, **kw)
        response.raise_for_status()
        return response.json()

    def assert_header(self):
        if self.call('GET', f'A1:{self.last_column}1').get('values', [[]])[0] != list(self.columns):
            raise ValueError('CRM spreadsheet tab headers do not match the integration contract')

    def row_values(self, item):
        return [item.get(column) if item.get(column) is not None else '' for column in self.columns]

    def existing_rows(self, *, ids_only=False):
        columns = 'A2:A' if ids_only else f'A2:{self.last_column}'
        values = self.call('GET', columns, params={'valueRenderOption': 'UNFORMATTED_VALUE'}).get('values', [])
        result = {}
        for number, cells in enumerate(values, start=2):
            if not cells:
                continue
            key = cells[0]
            if key in result:
                raise ValueError('Duplicate primary key in CRM tab')
            result[key] = (number, cells + [''] * (len(self.columns) - len(cells)))
        return result

    def append(self, rows):
        self.call('POST', f'A:{self.last_column}', ':append',
                  params={'valueInputOption': 'RAW', 'insertDataOption': 'INSERT_ROWS'},
                  json={'values': rows})

    def update(self, row_number, row):
        self.call('PUT', f'A{row_number}:{self.last_column}{row_number}',
                  params={'valueInputOption': 'RAW'}, json={'values': [row]})


def deliver_events(ledger, target, lesson):
    destination = target.destination_key
    with ledger.transaction(write=False) as db:
        placeholders = ','.join('?' for _ in SHEET_EVENTS)
        pending = db.execute(
            f'SELECT e.* FROM events e WHERE lm=? AND event_name IN ({placeholders}) '
            'AND NOT EXISTS(SELECT 1 FROM sheet_delivery s WHERE s.event_id=e.event_id '
            'AND s.destination=?) ORDER BY rowid LIMIT 100',
            (lesson, *SHEET_EVENTS, destination)
        ).fetchall()
    if not pending:
        return 0
    existing = target.existing_rows(ids_only=True)
    rows = [target.row_values(serialize_event(row)) for row in pending if row['event_id'] not in existing]
    if rows:
        target.append(rows)
    with ledger.transaction() as db:
        db.executemany('INSERT OR IGNORE INTO sheet_delivery(destination,event_id,delivered_at) VALUES(?,?,?)',
                       [(destination, row['event_id'], utc()) for row in pending])
    return len(pending)


def deliver_watch(ledger, target, lesson):
    with ledger.transaction(write=False) as db:
        snapshot = crm_rows(db, lesson, limit=None)
    existing = target.existing_rows()
    additions = []
    changes = 0
    for item in snapshot:
        values = target.row_values(item)
        previous = existing.get(item['watch_id'])
        if previous is None:
            additions.append(values)
        elif previous[1] != values:
            target.update(previous[0], values)
            changes += 1
    if additions:
        target.append(additions)
    return changes + len(additions)


def sync(ledger, event_sheet, watch_sheet, lesson):
    with open(str(ledger.path) + '.sheets.lock', 'ab') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        event_sheet.assert_header()
        watch_sheet.assert_header()
        return deliver_events(ledger, event_sheet, lesson), deliver_watch(ledger, watch_sheet, lesson)


def main():
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2.service_account import Credentials

    mode = os.environ['DATA_MODE']
    database = Path(os.environ['WATCH_DB']).resolve(strict=True)
    sheet_id_key = 'CRM_TEST_SPREADSHEET_ID' if mode == 'test' else 'CRM_SPREADSHEET_ID'
    spreadsheet = os.environ[sheet_id_key]
    tabs = ('TEST_EVENTS', 'TEST_WATCH') if mode == 'test' else ('EVENTS', 'WATCH')
    auth = Credentials.from_service_account_file(os.environ['GOOGLE_APPLICATION_CREDENTIALS'],
                                                  scopes=['https://www.googleapis.com/auth/spreadsheets'])
    with AuthorizedSession(auth) as session:
        event_sheet = Sheets(session, spreadsheet, tabs[0], SHEET_EVENT_COLUMNS)
        watch_sheet = Sheets(session, spreadsheet, tabs[1], WATCH_COLUMNS)
        events, views = sync(Ledger(database, mode), event_sheet, watch_sheet, os.environ['LESSON_ID'])
        print('Events acknowledged:', events, '| Watch rows updated:', views)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        sys.exit('Sheets delivery failed and can be retried (' + type(exc).__name__ + ')')
