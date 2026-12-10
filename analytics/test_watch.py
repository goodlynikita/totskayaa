import hmac
import json
import threading
import time
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlencode
from unittest.mock import Mock

from app import make_handler
from bothelp import BotHelp, deliver
from commerce import create_order, record_access, register_receipt
from crm import SHEET_EVENT_COLUMNS, Sheets, sync
from ledger import Conflict, Ledger
from reports import WATCH_COLUMNS
from watch import Watch, telegram_identity


def signed_init_data(now, token='fixture-token', user=41):
    values = {'auth_date': str(int(now)), 'user': json.dumps({'id': user})}
    key = hmac.digest(b'WebAppData', token.encode(), 'sha256')
    data = '\n'.join(f'{k}={v}' for k, v in sorted(values.items()))
    return urlencode({**values, 'hash': hmac.digest(key, data.encode(), 'sha256').hex()})


class Tests(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.ledger = Ledger(Path(self.tmp.name) / 'watch.sqlite3', 'test')
        self.watch = Watch(self.ledger, 'LM02', 20, 90)
        self.issuance = {
            'telegram_user_id': '41', 'cuser_id': 'contact-41', 'bothelp_id': '707',
            'event_name': 'lm_issued', 'lm': 'LM02', 'funnel_id': 'fixture-funnel',
            'idempotency_key': 'fixture-issue-41',
        }

    def issue(self):
        return self.ledger.from_bothelp(self.issuance)['contact_id']

    def test_telegram_signature_and_expiry(self):
        data = signed_init_data(2000)
        self.assertEqual(telegram_identity(data, 'fixture-token', 2050), '41')
        for payload, now in [(data.replace('41', '51'), 2050), (data, 3000), (data + '&auth_date=2000', 2050)]:
            with self.assertRaises(ValueError):
                telegram_identity(payload, 'fixture-token', now)

    def test_signed_identity_must_have_a_verified_issuance(self):
        with self.assertRaises(PermissionError):
            self.watch.start('41', now=1000)
        contact = self.issue()
        self.assertEqual(self.issue(), contact)
        with self.assertRaises(Conflict):
            self.ledger.from_bothelp({**self.issuance, 'telegram_user_id': '42'})
        self.assertEqual(self.watch.start('41', now=1000)['watched_ms'], 0)

    def test_seek_overlap_resume_milestones_and_deduplication(self):
        self.issue()
        token = self.watch.start('41', now=1000)['session']
        with self.assertRaises(ValueError):
            self.watch.report(token, 1, 1000, 19500, now=1001)
        self.assertFalse(self.watch.report(token, 1, 17500, 20000, now=1005)['completed'])
        self.watch.report(token, 2, 0, 7000, now=1010)
        status = self.watch.report(token, 3, 3000, 7500, now=1015)
        self.assertEqual((status['watched_ms'], status['total_ms']), (10000, 14000))
        reopened = self.watch.start('41', now=1020)
        self.assertEqual(reopened['position_ms'], 7500)
        newer = reopened['session']
        with self.assertRaises(LookupError):
            self.watch.report(token, 4, 7500, 7600, now=1021)
        self.assertTrue(self.watch.report(newer, 1, 7500, 15500, now=1025)['completed'])
        self.assertEqual(self.watch.report(newer, 1, 7500, 15500, now=1026)['total_ms'], 22000)
        self.assertEqual(self.watch.report(newer, 2, 15500, 17500, now=1028)['watched_ms'], 20000)
        with self.ledger.transaction(write=False) as db:
            events = [dict(row) for row in db.execute('SELECT * FROM events')]
        counts = {name: sum(row['event_name'] == name for row in events) for name in
                  ('video_opened', 'video_started', 'video_progress', 'video_checkpoint', 'video_completed')}
        self.assertEqual(counts, {'video_opened': 2, 'video_started': 2, 'video_progress': 5,
                                  'video_checkpoint': 6, 'video_completed': 1})
        self.assertEqual(len({row['contact_id'] for row in events}), 1)
        self.assertEqual({row['mode'] for row in events}, {'test'})

    def test_queue_delivers_opening_once_even_after_reopen(self):
        self.issue()
        self.watch.start('41', now=1000)
        self.watch.start('41', now=1005)
        client = Mock(spec=BotHelp)
        client.add_tag.side_effect = TimeoutError
        with self.assertRaises(TimeoutError):
            deliver(self.ledger, client, 'LM02', 'test_lm02_player_opened')
        client.add_tag.side_effect = None
        self.assertEqual(deliver(self.ledger, client, 'LM02', 'test_lm02_player_opened'), 1)
        self.assertEqual(deliver(self.ledger, client, 'LM02', 'test_lm02_player_opened'), 0)
        client.add_tag.assert_called_with('contact-41', 'test_lm02_player_opened')

    def test_sheets_retry_does_not_duplicate_rows_and_watch_is_updated(self):
        self.issue()
        token = self.watch.start('41', now=1000)['session']
        self.watch.report(token, 1, 0, 10000, now=1006)
        events = self.sheet_fixture(SHEET_EVENT_COLUMNS)
        watch = self.sheet_fixture(WATCH_COLUMNS)
        real_append = events.append.side_effect

        def lost_confirmation(rows):
            real_append(rows)
            raise TimeoutError

        events.append.side_effect = lost_confirmation
        with self.assertRaises(TimeoutError):
            sync(self.ledger, events, watch, 'LM02')
        events.append.side_effect = real_append
        initial = sync(self.ledger, events, watch, 'LM02')
        self.assertEqual(initial[1], 1)
        self.assertEqual(events.append.call_count, 1)
        self.assertEqual(sync(self.ledger, events, watch, 'LM02'), (0, 0))
        self.watch.report(token, 2, 10000, 20000, now=1012)
        self.assertEqual(sync(self.ledger, events, watch, 'LM02')[1], 1)
        self.assertEqual(watch.append.call_count, 1)
        self.assertEqual(watch.update.call_count, 1)

    def test_sheets_include_order_payment_and_access_once(self):
        self.issue()
        order = {
            **self.issuance, 'order_id': 'fixture-order', 'idempotency_key': 'order-created',
            'tariff': 'review', 'source': 'reels', 'content_id': 'fixture-video',
        }
        create_order(self.ledger, order)
        receipt = {
            'order_id': 'fixture-order', 'provider_order_id': 'fixture-receipt',
            'idempotency_key': 'receipt-notification', 'event_name': 'payment_success',
            'amount_minor': 699000, 'currency': 'RUB',
        }
        register_receipt(self.ledger, receipt)
        register_receipt(self.ledger, receipt)
        access = {'order_id': 'fixture-order', 'idempotency_key': 'confirmed-access',
                  'event_name': 'access_granted'}
        record_access(self.ledger, access)
        record_access(self.ledger, access)
        events = self.sheet_fixture(SHEET_EVENT_COLUMNS)
        watch = self.sheet_fixture(WATCH_COLUMNS)

        self.assertEqual(sync(self.ledger, events, watch, 'LM02'), (4, 0))
        self.assertEqual(sync(self.ledger, events, watch, 'LM02'), (0, 0))
        by_kind = {
            row['event_name']: row for _, values in events.existing_rows().values()
            for row in [dict(zip(SHEET_EVENT_COLUMNS, values))]
        }
        self.assertEqual(set(by_kind), {'lm_issued', 'order_created', 'payment_success', 'access_granted'})
        self.assertEqual(by_kind['payment_success']['amount_minor'], 699000)
        self.assertEqual(by_kind['payment_success']['provider_order_id'], 'fixture-receipt')
        self.assertEqual(by_kind['access_granted']['access_status'], 'granted')
        self.assertEqual({row['mode'] for row in by_kind.values()}, {'test'})

        second_destination = self.sheet_fixture(SHEET_EVENT_COLUMNS)
        second_destination.destination_key = 'fixture:replacement'
        self.assertEqual(sync(self.ledger, second_destination, watch, 'LM02'), (4, 0))

    @staticmethod
    def sheet_fixture(columns):
        sheet = Mock(spec=Sheets)
        sheet.destination_key = 'fixture:' + columns[0]
        rows = {}
        sheet.row_values.side_effect = lambda row: [row[key] if row.get(key) is not None else '' for key in columns]
        sheet.existing_rows.side_effect = lambda **kwargs: rows.copy()
        def append(items):
            for row in items:
                rows[row[0]] = (len(rows) + 2, row)
        sheet.append.side_effect = append
        sheet.update.side_effect = lambda number, row: rows.update({row[0]: (number, row)})
        return sheet

    def test_http_issuance_media_progress_and_crm(self):
        file = Path(self.tmp.name) / 'fixture.mp4'
        file.write_bytes(b'0123456789')
        server = ThreadingHTTPServer(('127.0.0.1', 0), make_handler(
            self.watch, 'fixture-token', file, bothelp_token='issue-secret',
            funnel_id='fixture-funnel', crm_token='crm-secret', receipt_token='relay-secret',
            crm_write_token='operator-secret', pages_origin='https://pages.example.test'))
        self.addCleanup(server.server_close)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.shutdown)

        def request(method, path, data=None, **header):
            client = HTTPConnection('127.0.0.1', server.server_port, timeout=5)
            try:
                client.request(method, path, json.dumps(data) if data is not None else None,
                               {'Content-Type': 'application/json', **header})
                response = client.getresponse()
                return response.status, dict(response.getheaders()), response.read()
            finally:
                client.close()

        issuance_path = '/api/bothelp/issuance'
        session_path = '/api/session'
        init = {'init_data': signed_init_data(time.time())}
        origin = 'https://pages.example.test'
        status, headers, _ = request('OPTIONS', session_path, Origin=origin)
        self.assertEqual((status, headers['Access-Control-Allow-Origin']), (204, origin))
        self.assertEqual(request('OPTIONS', session_path, Origin='https://other.example.test')[0], 403)
        self.assertEqual(request('OPTIONS', issuance_path, Origin=origin)[0], 403)
        status, headers, _ = request('GET', '/api/crm/watch', Origin=origin)
        self.assertEqual((status, headers['Access-Control-Allow-Origin']), (401, origin))
        self.assertEqual(request('GET', '/api/crm/watch')[0], 401)
        report_path = '/api/crm/report?section=overview&from=2026-01-01&through=2026-01-02'
        self.assertEqual(request('GET', report_path)[0], 401)
        self.assertEqual(request('GET', report_path, Authorization='Bearer crm-secret')[0], 200)
        self.assertEqual(request('POST', '/api/payment/receipt', {}, Authorization='Bearer issue-secret')[0], 401)
        self.assertEqual(request('POST', '/api/crm/review', {}, Authorization='Bearer crm-secret')[0], 401)
        self.assertEqual(request('POST', session_path, init)[0], 403)
        self.assertEqual(request('POST', issuance_path, self.issuance)[0], 401)
        self.assertEqual(request('POST', issuance_path, self.issuance, Authorization='Bearer issue-secret')[0], 200)
        code, headers, body = request('POST', session_path, init)
        self.assertEqual(code, 200)
        session = json.loads(body)
        path = session['media_url']
        bare_path = path.partition('?')[0]
        self.assertEqual(request('GET', bare_path)[0], 401)
        self.assertEqual(request('GET', bare_path + '?ticket=' + session['session'])[0], 401)
        code, headers, data = request('GET', path, Range='bytes=3-6', Origin=origin)
        self.assertEqual((code, headers['Content-Range'], data), (206, 'bytes 3-6/10', b'3456'))
        self.assertEqual(headers['Access-Control-Allow-Origin'], origin)
        self.assertEqual(request('GET', path, Range='bytes=11-')[0], 416)
        status, _, body = request('POST', '/api/watch', {
            'session': session['session'], 'seq': 1, 'start_ms': 0, 'end_ms': 100})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)['watched_ms'], 100)
        reply = request('GET', '/api/crm/watch', Authorization='Bearer crm-secret')
        self.assertEqual(json.loads(reply[2])['rows'][0]['unique_seconds'], 0.1)
        self.assertEqual(request('GET', '/api/crm/watch.csv', Authorization='Bearer crm-secret')[0], 200)


if __name__ == '__main__':
    unittest.main()
