import hashlib
import hmac
import json
import threading
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlencode

from app import make_handler
from commerce import create_order
from ledger import Ledger
from prodamus import receive, signature
from telegram_delivery import DeliveryUnknown, TelegramRejected, confirm_access, deliver_notifications
from watch import Watch
from workspace import update_review


class FakeTelegram:
    def __init__(self):
        self.calls = []
        self.present = False
        self.requested = False
        self.approve_error = None
        self.send_error = None

    def call(self, method, **details):
        self.calls.append((method, details))
        if method == 'getChatMember':
            return {'status': 'member' if self.present else 'left'}
        if method == 'approveChatJoinRequest':
            if self.approve_error:
                raise self.approve_error
            if not self.requested:
                raise TelegramRejected(400)
            self.present = True
        if method == 'sendMessage' and self.send_error:
            raise self.send_error
        return True


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.ledger = Ledger(Path(directory.name) / 'test.sqlite3', 'test')
        self.purchase = {'order_id': 'test-order', 'cuser_id': 'test-contact', 'telegram_user_id': '12345'}
        self.payment = {'order_num': 'test-order', 'order_id': 'test-provider-order',
                        'sum': '6990.00', 'currency': 'RUB', 'payment_status': 'success',
                        'date': '2026-01-01T13:00:00+03:00'}
        self.secret = 'fixture-signing-key'
        self.client = FakeTelegram()
        create_order(self.ledger, {**self.purchase, 'lm': 'LM02', 'tariff': 'review',
                                  'idempotency_key': 'checkout-1', 'source': 'test-reels',
                                  'content_id': 'test-content'})

    def receipt(self, payload=None):
        if payload is None:
            payload = self.payment
        return receive(self.ledger, urlencode(payload).encode(), 'application/x-www-form-urlencoded',
                       signature(payload, self.secret), self.secret)

    def test_hmac_canonical_form_and_signed_order_fields(self):
        encoded = r'{"items":[{"active":"1","name":"Урок\/1","price":"6990"}],"shop":"Тест"}'.encode()
        expected = hmac.new(self.secret.encode(), encoded, hashlib.sha256).hexdigest()
        fields = {'shop': 'Тест', 'items': {'0': {'price': 6990, 'name': 'Урок/1', 'active': True}}}
        self.assertEqual(signature(fields, self.secret), expected)
        raw = json.dumps({'submit': self.payment, 'order_num': 'unchecked-order'}).encode()
        with self.assertRaises(PermissionError):
            receive(self.ledger, raw, 'application/json', '0' * 64, self.secret)
        self.assertTrue(receive(self.ledger, raw, 'application/json',
                                signature(self.payment, self.secret), self.secret)['inserted'])
        self.assertFalse(self.receipt()['inserted'])
        with self.ledger.transaction(write=False) as db:
            self.assertEqual(db.execute('SELECT warmup_status FROM contacts').fetchone()[0], 'purchased')
            self.assertEqual(db.execute('SELECT count(*) FROM integration_jobs').fetchone()[0], 1)

    def test_unmatched_receipt_does_not_grant_access(self):
        self.assertEqual(self.receipt({**self.payment, 'sum': '2990'})['reason'], 'amount_mismatch')
        self.assertEqual(self.receipt({**self.payment, 'order_num': 'wrong'})['reason'], 'unknown_order')
        self.assertFalse(self.receipt({**self.payment, 'payment_status': 'failed'})['accepted'])
        with self.assertRaises(LookupError):
            confirm_access(self.ledger, self.client, '-100123', self.purchase)
        self.assertEqual(self.client.calls, [])

    def test_membership_and_material_notifications(self):
        self.receipt()
        with self.assertRaises(PermissionError):
            confirm_access(self.ledger, self.client, '-100123', {**self.purchase, 'telegram_user_id': '54321'})
        self.assertEqual(self.client.calls, [])
        self.assertEqual(confirm_access(self.ledger, self.client, '-100123', self.purchase)['status'],
                         'awaiting_join_request')
        self.client.approve_error = TelegramRejected(403)
        self.assertEqual(confirm_access(self.ledger, self.client, '-100123', self.purchase)['status'], 'failed')
        self.client.approve_error = None
        self.client.requested = True
        self.assertTrue(confirm_access(self.ledger, self.client, '-100123', self.purchase)['inserted'])
        self.assertFalse(confirm_access(self.ledger, self.client, '-100123', self.purchase)['inserted'])
        for index, status in enumerate(('access_granted', 'awaiting_materials', 'materials_received')):
            update_review(self.ledger, {'order_id': 'test-order', 'actor': 'fixture',
                                        'status': status, 'idempotency_key': f'review-{index}'})
        self.assertEqual(deliver_notifications(self.ledger, self.client, '-100456'), 4)
        messages = [details for method, details in self.client.calls if method == 'sendMessage']
        self.assertTrue(all(item['chat_id'] == -100456 for item in messages))
        self.assertTrue(any('Получены материалы' in item['text'] for item in messages))
        self.assertEqual(deliver_notifications(self.ledger, self.client, '-100456'), 0)

    def test_ambiguous_send_does_not_duplicate_notification(self):
        self.receipt()
        self.client.send_error = DeliveryUnknown()
        self.assertEqual(deliver_notifications(self.ledger, self.client, '-100456'), 0)
        self.client.send_error = None
        self.assertEqual(deliver_notifications(self.ledger, self.client, '-100456'), 0)
        self.assertEqual([method for method, _ in self.client.calls], ['sendMessage'])
        with self.ledger.transaction(write=False) as db:
            self.assertEqual(db.execute('SELECT state FROM integration_jobs').fetchone()[0], 'uncertain')

    def test_provider_http_callback_for_standalone_tariff(self):
        media = self.ledger.path.with_suffix('.mp4')
        server = ThreadingHTTPServer(('127.0.0.1', 0), make_handler(
            Watch(self.ledger, 'LM02', 60, 90), 'fixture-token', media,
            prodamus_secret=self.secret, access_token='fixture-access',
            telegram_client=self.client, access_channel_id='-100123'))
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)

        def post(path, body, mime, **headers):
            connection = HTTPConnection('127.0.0.1', server.server_port, timeout=3)
            try:
                connection.request('POST', path, body, {'Content-Type': mime, **headers})
                result = connection.getresponse()
                return result.status, result.read()
            finally:
                connection.close()

        purchase = {**self.purchase, 'order_id': 'test-sam-order'}
        receipt = {**self.payment, 'order_num': purchase['order_id'], 'sum': '2990.00'}
        callback = '/api/payment/prodamus'
        body = urlencode(receipt).encode()
        mime = 'application/x-www-form-urlencoded'
        headers = {'Sign': signature(receipt, self.secret)}
        self.assertEqual(post(callback, body, mime)[0], 403)
        self.assertEqual(post(callback, body, mime, **headers)[0], 409)
        create_order(self.ledger, {**purchase, 'lm': 'LM02', 'tariff': 'sam', 'idempotency_key': 'checkout-2'})
        self.assertEqual(post(callback, body, mime, **headers), (200, b'success'))
        self.assertEqual(post(callback, body, mime, **headers), (200, b'success'))
        self.client.requested = True
        endpoint = '/api/access/telegram'
        body = json.dumps(purchase).encode()
        self.assertEqual(post(endpoint, body, 'application/json')[0], 401)
        code, result = post(endpoint, body, 'application/json', Authorization='Bearer fixture-access')
        self.assertEqual((code, json.loads(result)['status']), (200, 'granted'))


if __name__ == '__main__':
    unittest.main()
