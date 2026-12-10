import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from commerce import create_order, record_access, register_receipt
from ledger import Conflict, Ledger
from workspace import digest, period, review_queue, update_review, workspace_report


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.ledger = Ledger(Path(directory.name) / 'fixture.sqlite3', 'test')
        self.order = {
            'telegram_user_id': '41', 'cuser_id': 'fixture-user', 'lm': 'LM02', 'tariff': 'review',
            'order_id': 'fixture-order', 'idempotency_key': 'order-request', 'source': 'fixture-social',
            'content_id': 'fixture-video', 'block_id': 'fixture-offer', 'event_at': '2026-01-04T01:00:00+03:00',
        }
        self.receipt = {
            'order_id': 'fixture-order', 'provider_order_id': 'fixture-receipt', 'currency': 'RUB',
            'amount_minor': 699000, 'event_name': 'payment_success', 'idempotency_key': 'receipt-event',
            'event_at': '2026-01-04T01:05:00+03:00',
        }

    def test_click_is_not_payment_and_verified_receipt_deduplicates(self):
        create_order(self.ledger, self.order)
        self.assertFalse(create_order(self.ledger, self.order)['inserted'])
        self.ledger.from_bothelp({**self.order, 'event_name': 'pay_click', 'idempotency_key': 'clicked'})
        with self.ledger.transaction(write=False) as db:
            self.assertIsNone(db.execute('SELECT paid_at FROM orders').fetchone()[0])
            self.assertEqual(review_queue(db), [])
        wrong = {**self.receipt, 'amount_minor': 299000, 'idempotency_key': 'wrong'}
        self.assertFalse(register_receipt(self.ledger, wrong)['accepted'])
        unknown = {**self.receipt, 'order_id': 'missing', 'idempotency_key': 'unknown'}
        self.assertFalse(register_receipt(self.ledger, unknown)['accepted'])
        self.assertTrue(register_receipt(self.ledger, self.receipt)['inserted'])
        self.assertFalse(register_receipt(self.ledger, self.receipt)['inserted'])
        changed_key = {**self.receipt, 'idempotency_key': 'provider-retried'}
        self.assertFalse(register_receipt(self.ledger, changed_key)['inserted'])
        with self.ledger.transaction(write=False) as db:
            self.assertEqual(len(review_queue(db)), 1)
            self.assertEqual(db.execute('SELECT count(*) FROM payment_exceptions').fetchone()[0], 2)
            self.assertEqual(db.execute('SELECT count(*) FROM access').fetchone()[0], 1)
            self.assertEqual(db.execute('SELECT source,content_id FROM orders').fetchone()[:],
                             ('fixture-social', 'fixture-video'))

    def test_review_status_requires_access_and_support_dates_remain_empty(self):
        create_order(self.ledger, self.order)
        register_receipt(self.ledger, self.receipt)
        operator = {'order_id': 'fixture-order', 'actor': 'test-operator'}
        advance = {**operator, 'status': 'access_granted', 'idempotency_key': 'review-1'}
        with self.assertRaises(Conflict):
            update_review(self.ledger, advance)
        access = {'order_id': 'fixture-order', 'idempotency_key': 'access-1', 'event_name': 'access_granted'}
        self.assertTrue(record_access(self.ledger, access)['inserted'])
        self.assertFalse(record_access(self.ledger, access)['inserted'])
        update_review(self.ledger, advance)
        update_review(self.ledger, {**operator, 'status': 'awaiting_materials', 'idempotency_key': 'review-2'})
        received = update_review(self.ledger, {**operator, 'status': 'materials_received', 'idempotency_key': 'review-3'})
        self.assertIsNotNone(received['materials_received_at'])
        self.assertIsNone(received['support_started_at'])
        self.assertIsNone(received['support_due_at'])

    def test_moscow_period_and_refunds(self):
        create_order(self.ledger, self.order)
        register_receipt(self.ledger, self.receipt)
        refund = {**self.receipt, 'event_name': 'payment_refunded', 'idempotency_key': 'refund-event',
                  'event_at': '2026-01-05T01:05:00+03:00'}
        self.assertTrue(register_receipt(self.ledger, refund)['inserted'])
        self.assertFalse(register_receipt(self.ledger, refund)['inserted'])
        self.assertEqual(period('2026-01-04', '2026-01-04')[0], '2026-01-03T21:00:00.000+00:00')
        with self.ledger.transaction(write=False) as db:
            report = digest(db, 'test', '2026-01-04', '2026-01-05', weekly=True)['reports']
            self.assertEqual(report['sales'][0]['gross_minor'], 699000)
            self.assertEqual(report['refunds'][0]['refunded_minor'], 699000)
            self.assertEqual(report['reviews_open'], 0)
            self.assertEqual(workspace_report(db, 'test', 'reviews', '2026-01-04', '2026-01-05'), [])
        with self.assertRaises(LookupError):
            record_access(self.ledger, {'order_id': 'fixture-order', 'idempotency_key': 'after-refund',
                                         'event_name': 'access_granted'})


if __name__ == '__main__':
    unittest.main()
