"""Deliver the confirmed Mini App opening tag back to BotHelp."""
import json
import os
import secrets
import sys
import time
from contextlib import closing
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener

import fcntl
from ledger import Ledger, utc


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class BotHelp:
    def __init__(self, client_id, client_secret, *, opener=None):
        self.client_id = client_id
        self.client_secret = client_secret
        self.opener = opener or build_opener(NoRedirect)
        self.authorization = None
        self.valid_until = 0.0

    def json_response(self, request):
        with closing(self.opener.open(request, timeout=10)) as response:
            return json.loads(response.read(32000))

    def authorize(self):
        if time.monotonic() < self.valid_until:
            return self.authorization
        boundary = secrets.token_hex(18)
        fields = {'grant_type': 'client_credentials', 'client_id': self.client_id, 'client_secret': self.client_secret}
        body = ''.join(
            f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'
            for key, value in fields.items()
        ) + f'--{boundary}--\r\n'
        result = self.json_response(Request('https://oauth.bothelp.io/oauth2/token',
            data=body.encode(), headers={'Content-Type': 'multipart/form-data; boundary=' + boundary},
            method='POST'))
        token = result['access_token']
        if not isinstance(token, str) or not token or result.get('token_type', '').lower() != 'bearer':
            raise ValueError('Invalid BotHelp token response')
        self.authorization = 'Bearer ' + token
        self.valid_until = time.monotonic() + max(0, int(result['expires_in']) - 60)
        return self.authorization

    def add_tag(self, cuid, tag):
        url = 'https://api.bothelp.io/v1/subscribers/cuid/' + quote(cuid, safe='')
        body = json.dumps([{'op': 'add', 'path': '/tags', 'value': [tag]}]).encode()
        for attempt in range(2):
            try:
                response = self.json_response(Request(url, data=body, method='PATCH', headers={
                    'Authorization': self.authorize(), 'Content-Type': 'application/json',
                }))
            except HTTPError as exc:
                if exc.code != 401 or attempt:
                    raise
                self.valid_until = 0
            else:
                if response.get('success') is not True:
                    raise ValueError('BotHelp did not confirm the change')
                return


def deliver(ledger, client, lesson, tag):
    # Separate from Sheets. A transient failure leaves this contact eligible for retry.
    lock_file = str(ledger.path) + '.bothelp.lock'
    with open(lock_file, 'ab') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        with ledger.transaction(write=False) as db:
            pending = db.execute("""
                SELECT DISTINCT c.contact_id,c.cuser_id FROM events e
                JOIN contacts c ON c.contact_id=e.contact_id
                WHERE e.lm=? AND e.mode=? AND e.source_system='mini_app' AND e.event_name='video_opened'
                AND c.cuser_id IS NOT NULL AND EXISTS (
                    SELECT 1 FROM events issued WHERE issued.contact_id=c.contact_id AND issued.lm=e.lm
                    AND issued.source_system='bothelp' AND issued.event_name IN ('lm_issued','lm_reissued')
                )
                AND NOT EXISTS(SELECT 1 FROM bothelp_tag_delivery d WHERE d.contact_id=c.contact_id AND d.lm=e.lm)
                ORDER BY c.contact_id LIMIT 20
            """, (lesson, ledger.mode)).fetchall()
        for row in pending:
            client.add_tag(row['cuser_id'], tag)
            with ledger.transaction() as db:
                db.execute('INSERT OR IGNORE INTO bothelp_tag_delivery VALUES(?,?,?)',
                           (row['contact_id'], lesson, utc()))
        return len(pending)


def main():
    database = Path(os.environ['WATCH_DB']).resolve(strict=True)
    if os.getenv('BOTHELP_SYNC_ENABLED') != '1':
        raise SystemExit('BotHelp delivery is disabled')
    mode = os.environ['DATA_MODE']
    tag = os.environ['BOTHELP_OPENED_TAG']
    if mode == 'test' and not tag.startswith('test_'):
        raise SystemExit('Use a test-only BotHelp tag with the test database')
    ledger = Ledger(database, mode)
    client = BotHelp(os.environ['BOTHELP_CLIENT_ID'], os.environ['BOTHELP_CLIENT_SECRET'])
    print('Opening tags delivered:', deliver(ledger, client, os.environ['LESSON_ID'], tag))


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        sys.exit('BotHelp delivery failed and can be retried (' + type(exc).__name__ + ')')
