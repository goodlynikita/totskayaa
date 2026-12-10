"""Verification of Prodamus notifications before writing to the payment ledger."""

import hashlib
import hmac
import json
import re
from decimal import Decimal
from urllib.parse import parse_qsl

from commerce import register_receipt, required_id


FORM_KEY = re.compile(r'[A-Za-z0-9_]+(?:\[[A-Za-z0-9_]+\]){0,5}')
AMOUNT = re.compile(r'[0-9]{1,9}(?:\.[0-9]{1,2})?')


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('Duplicate notification parameter')
        result[key] = value
    return result


def form_data(body):
    result = {}
    for key, value in parse_qsl(body, keep_blank_values=True, strict_parsing=True,
                               max_num_fields=200, errors='strict'):
        if not FORM_KEY.fullmatch(key):
            raise ValueError('Invalid form key')
        *path, leaf = re.findall(r'[A-Za-z0-9_]+', key)
        subtree = result
        for segment in path:
            subtree = subtree.setdefault(segment, {})
            if not isinstance(subtree, dict):
                raise ValueError('Conflicting form structure')
        if leaf in subtree:
            raise ValueError('Duplicate notification parameter')
        subtree[leaf] = value
    return result


def normalize(value):
    if isinstance(value, dict):
        if value and all(re.fullmatch(r'0|[1-9][0-9]*', key) for key in value):
            keys = sorted(value, key=int)
            if keys == [str(i) for i in range(len(keys))]:
                return [normalize(value[key]) for key in keys]
            return {key: normalize(value[key]) for key in keys}
        return {key: normalize(value[key]) for key in sorted(value)}
    if isinstance(value, list):
        return [normalize(item) for item in value]
    if value is None or value is False:
        return ''
    if value is True:
        return '1'
    if isinstance(value, Decimal):
        if not value.is_finite() or abs(value.adjusted()) > 30:
            raise ValueError('Invalid number')
        return format(value.normalize(), 'f')
    if isinstance(value, (str, int)):
        return str(value)
    raise ValueError('Unsupported notification value')


def signature(fields, secret):
    content = json.dumps(normalize(fields), ensure_ascii=False, separators=(',', ':'))
    content = content.replace('/', r'\/').replace('\u2028', r'\u2028').replace('\u2029', r'\u2029')
    return hmac.new(secret.encode(), content.encode(), hashlib.sha256).hexdigest()


def receive(ledger, body, content_type, supplied_signature, secret):
    if not secret or not re.fullmatch(r'[0-9a-fA-F]{64}', supplied_signature or ''):
        raise PermissionError('Missing provider signature')
    payload = body.decode('utf-8')
    if content_type == 'application/json':
        data = json.loads(payload, object_pairs_hook=unique_object, parse_float=Decimal)
    elif content_type == 'application/x-www-form-urlencoded':
        data = form_data(payload)
    else:
        raise ValueError('Unsupported notification format')
    if not isinstance(data, dict) or not data:
        raise ValueError('Empty notification')
    fields = data.get('submit', data)
    if not isinstance(fields, dict) or not fields:
        raise ValueError('Invalid signed fields')
    if not hmac.compare_digest(signature(fields, secret), supplied_signature.lower()):
        raise PermissionError('Invalid provider signature')
    if ledger.mode == 'live' and str(fields.get('demo_mode', '0')) not in {'', '0', 'False'}:
        raise PermissionError('Demo receipt in live mode')
    if fields.get('payment_status') != 'success':
        return {'accepted': False, 'reason': 'not_successful'}
    provider_order = required_id(fields, 'order_id')
    amount = str(fields.get('sum', ''))
    if not AMOUNT.fullmatch(amount) or str(fields.get('currency', '')).upper() != 'RUB':
        raise ValueError('Unsupported payment amount or currency')
    return register_receipt(ledger, {
        'event_name': 'payment_success',
        'order_id': required_id(fields, 'order_num'),
        'provider_order_id': provider_order,
        'amount_minor': int(Decimal(amount) * 100),
        'currency': 'RUB',
        'event_at': fields.get('date'),
        'idempotency_key': 'success:' + hashlib.sha256(provider_order.encode()).hexdigest(),
    })
