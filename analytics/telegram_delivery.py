"""Telegram delivery using outbound Bot API calls only."""

import argparse
import json
import os
import re
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from commerce import paid_entitlement, required_id, save_access
from ledger import Ledger, utc


class TelegramRejected(RuntimeError):
    def __init__(self, code):
        self.code = code


class DeliveryUnknown(RuntimeError):
    pass


class Telegram:
    def __init__(self, token):
        if not re.fullmatch(r'[0-9]+:[A-Za-z0-9_-]+', token):
            raise ValueError('Telegram token is unavailable or invalid')
        self.root = f'https://api.telegram.org/bot{token}/'

    def call(self, method, **fields):
        request = Request(self.root + method, data=json.dumps(fields).encode(), method='POST',
                          headers={'Content-Type': 'application/json'})
        try:
            with urlopen(request, timeout=5) as response:
                data = json.load(response)
        except HTTPError as error:
            if 400 <= error.code < 500:
                raise TelegramRejected(error.code) from None
            raise DeliveryUnknown() from None
        except (OSError, URLError, ValueError):
            raise DeliveryUnknown() from None
        if data.get('ok') is not True:
            code = data.get('error_code')
            if type(code) is int and 400 <= code < 500:
                raise TelegramRejected(code)
            raise DeliveryUnknown()
        return data['result']


def member_is_present(member):
    return (member.get('status') in {'member', 'administrator', 'creator'}
            or (member.get('status') == 'restricted' and member.get('is_member') is True))


def confirm_access(ledger, client, channel_id, data):
    order_id = required_id(data, 'order_id')
    expected_cuser = required_id(data, 'cuser_id')
    expected_user = required_id(data, 'telegram_user_id')
    if not expected_user.isdecimal() or not re.fullmatch(r'-[1-9][0-9]+', str(channel_id)):
        raise ValueError('Telegram IDs are required')
    with ledger.transaction() as db:
        order = paid_entitlement(db, order_id)
        if order['cuser_id'] != expected_cuser or order['telegram_user_id'] != expected_user:
            raise PermissionError('Order belongs to another contact')
        if order['status'] == 'granted':
            return {'inserted': False, 'status': 'granted'}
        subject = {'chat_id': int(channel_id), 'user_id': int(expected_user)}
        error_code = None
        try:
            present = member_is_present(client.call('getChatMember', **subject))
            if not present:
                try:
                    client.call('approveChatJoinRequest', **subject)
                except TelegramRejected as error:
                    if error.code != 400:
                        raise
                    error_code = error.code
                present = member_is_present(client.call('getChatMember', **subject))
        except TelegramRejected as error:
            if error.code != 403:
                raise
            return save_access(ledger, db, order, 'access_failed',
                               'telegram-rights:' + order_id, utc(), 'telegram_forbidden')
        if present:
            return save_access(ledger, db, order, 'access_granted', 'telegram-member:' + order_id, utc())
        status = 'awaiting_join_request' if error_code else 'awaiting_membership'
        return {'inserted': False, 'status': status}


def message_for(job):
    outcomes = {'payment_notice': 'Оплата подтверждена', 'access_granted_notice': 'Доступ подтверждён',
                'access_failed_notice': 'Ошибка выдачи доступа', 'materials_notice': 'Получены материалы на разбор'}
    tariff = {'sam': 'САМ', 'review': 'С РАЗБОРОМ'}[job['tariff']]
    access = {'pending': 'ожидает заявки', 'failed': 'ошибка', 'granted': 'подтверждён'}[job['access_status']]
    text = [
        outcomes[job['kind']],
        'Продукт «Дорогой SMM»',
        f"Заказ {job['order_id']} · {tariff} · {job['amount_minor'] / 100:,.2f} {job['currency']}",
        f"Оплата {job['paid_at']}",
        f"Лид-магнит {job['lm']}",
        f"Доступ {access}",
    ]
    if job['source']:
        text.append(f"Источник {job['source']}")
    if job['content_id']:
        text.append(f"ID контента {job['content_id']}")
    if job['name']:
        text.append(f"Покупатель {job['name']}")
    if job['username']:
        text.append('@' + job['username'].lstrip('@'))
    if job['kind'] == 'access_failed_notice' and job['access_error']:
        text.append(f"Причина {job['access_error']}")
    if job['kind'] == 'payment_notice' and job['tariff'] == 'review':
        text.append('Требуется личный разбор')
    return '\n'.join(text)


def deliver_notifications(ledger, client, chat_id):
    if not re.fullmatch(r'-[1-9][0-9]+', str(chat_id)):
        raise ValueError('A private service group ID is required')
    sent = 0
    while sent < 30:
        with ledger.transaction() as db:
            row = db.execute("""
                SELECT j.job_id,j.kind,o.order_id,o.tariff,o.amount_minor,o.currency,o.paid_at,o.source,
                       o.lm,o.content_id,c.name,c.username,a.status AS access_status,a.error AS access_error
                FROM integration_jobs j JOIN orders o USING(order_id)
                JOIN contacts c ON c.contact_id=o.contact_id JOIN access a ON a.order_id=o.order_id
                WHERE j.state='pending' AND j.kind IN
                    ('payment_notice','access_granted_notice','access_failed_notice','materials_notice')
                ORDER BY j.updated_at,j.job_id LIMIT 1
            """).fetchone()
            if row is None:
                return sent
            db.execute("UPDATE integration_jobs SET state='sending',attempts=attempts+1,updated_at=? WHERE job_id=?",
                       (utc(), row['job_id']))
        try:
            client.call('sendMessage', chat_id=int(chat_id), text=message_for(row))
            status = 'sent'
        except TelegramRejected as error:
            status = 'pending' if error.code == 429 else 'failed'
        except DeliveryUnknown:
            status = 'uncertain'
        with ledger.transaction() as db:
            db.execute('UPDATE integration_jobs SET state=?,updated_at=? WHERE job_id=?',
                       (status, utc(), row['job_id']))
        if status != 'sent':
            return sent
        sent += 1
    return sent


def main():
    parser = argparse.ArgumentParser(description='Inspect or dispatch queued payment notifications')
    parser.add_argument('--send', action='store_true')
    args = parser.parse_args()
    mode = os.environ['DATA_MODE']
    ledger = Ledger(Path(os.environ['WATCH_DB']).resolve(strict=True), mode)
    if not args.send:
        with ledger.transaction(write=False) as db:
            for row in db.execute('SELECT state,count(*) FROM integration_jobs GROUP BY state'):
                print(*row)
        return
    group_key = 'TELEGRAM_TEST_ALERT_CHAT_ID' if mode == 'test' else 'TELEGRAM_ALERT_CHAT_ID'
    chat_id = os.environ[group_key]
    if mode == 'test' and chat_id == os.getenv('TELEGRAM_ALERT_CHAT_ID'):
        raise SystemExit('Use a separate service group for tests')
    print('Notifications delivered:', deliver_notifications(ledger, Telegram(os.environ['TELEGRAM_BOT_TOKEN']), chat_id))


if __name__ == '__main__':
    main()
