import {byId} from './data.mjs';

export const WEEKS = 4.3;

export function num(v, {max = 1e9, min = 0, decimals = true} = {}) {
  const s = String(v ?? '').trim().replace(/[\s  ]/g, '').replace(',', '.');
  if (s === '') return null;
  if (!(decimals ? /^\d+(\.\d+)?$/ : /^\d+$/).test(s)) return NaN;
  const n = Number(s);
  return n < min || n > max ? NaN : n;
}
const ok = n => typeof n === 'number' && Number.isFinite(n);
export const up = (n, step) => Math.ceil(n / step - 1e-9) * step;
export const rub = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 0}).format(Math.round(n)) + ' ₽';
export const hrs = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1}).format(n) + ' ч';

// Ставка в час до налога: (доход на руки + расходы) / часы в месяц / (1 − налог)
// Часы: одна — свои часы в неделю; команда — люди × средние часы одного.
// Рабочий день для стратегии считается по часам одного человека.
export function rateOf(r) {
  const buffer = num(r.buffer || 0, {max: 100});
  const people = r.team ? num(r.people, {max: 100, decimals: false}) : 1;
  const per = num(r.hours, {max: 120});
  const hasHours = ok(per) && per > 0 && ok(people) && people > 0;
  const week = hasHours ? per * people : null;
  if (r.known) {
    const rate = num(r.rate, {max: 1e6});
    if (!ok(rate) || rate <= 0) return {error: 'Укажи ставку в час.'};
    return {rate, buffer: ok(buffer) ? buffer : 0, monthHours: week ? week * WEEKS : null, day: hasHours ? per / 5 : 6, people, per};
  }
  const income = num(r.income), costs = num(r.costs || 0), tax = num(r.tax || 0, {max: 99});
  if (!ok(income) || income <= 0) return {error: 'Укажи, сколько хочешь получать чистыми в месяц.'};
  if (r.team && !(ok(people) && people > 0)) return {error: 'Укажи, сколько человек работает на клиентов.'};
  if (!hasHours) return {error: 'Укажи, сколько часов в неделю идёт на работу с клиентами.'};
  if (!ok(costs) || !ok(tax) || !ok(buffer)) return {error: 'Проверь расходы, налог и запас.'};
  const monthHours = week * WEEKS;
  return {rate: (income + costs) / monthHours / (1 - tax / 100), buffer, monthHours, tax, income, costs,
    hoursWeek: week, day: per / 5, people, per, team: !!r.team};
}

// Стратегия: срок в днях × сколько часов в день на неё уходит
export function lineHours(l, R) {
  const s = byId[l.sid];
  if (s.id === 'strategy') {
    const d = num(l.days, {max: 60});
    const per = num(l.perDay, {max: 24});
    return ok(d) ? d * (ok(per) && per > 0 ? per : (R?.day || 6)) : null;
  }
  const min = l.timeUnit === 'min';
  const t = num(l.time, {max: min ? 12000 : 200});
  return ok(t) ? (min ? t / 60 : t) : null;
}

export function marketOf(l) {
  const s = byId[l.sid];
  return s.variants ? s.variants[l.variant || 'simple'].market : s.market;
}

// Расчёт одной строки пакета
export function line(l, R) {
  const s = byId[l.sid];
  const entered = s.unit === 'мес' ? 1 : num(l.count, {max: 10000, decimals: false});
  const count = ok(entered) && l.countUnit === 'week' ? Math.round(entered * WEEKS) : entered;
  const time = lineHours(l, R);
  const own = num(l.price, {max: 1e8});
  const auto = ok(time) && R.rate ? up(time * (1 + R.buffer / 100) * R.rate, 50) : null;
  const unit = ok(own) && own > 0 ? own : auto;
  const m = marketOf(l);
  const title = s.id === 'custom' ? (l.name || '').trim() || 'Своя услуга' : s.title;
  const error = !ok(count) || count < 1 ? 'количество' : !ok(time) || time <= 0 ? 'время' : !unit ? 'цена' : '';
  // В режиме «поднять чек»: по факту (count) минус по договору (contract) = сверх договора
  let extra = Math.min(l.extra || 0, ok(count) ? count : 0);
  if (s.unit !== 'мес' && l.contract !== undefined && String(l.contract).trim() !== '') {
    const c = num(l.contract, {max: 10000, decimals: false});
    if (ok(c)) extra = Math.max(0, (ok(count) ? count : 0) - (l.countUnit === 'week' && !s.once ? Math.round(c * WEEKS) : c));
  }
  return {...l, extra, s, title, count: ok(count) ? count : 0, time: ok(time) ? time : 0, auto, unit: unit || 0, own: ok(own) && own > 0,
    market: m, once: !!s.once, error,
    hours: (ok(time) ? time : 0) * (1 + R.buffer / 100) * (ok(count) ? count : 0),
    minimum: (auto || 0) * (ok(count) ? count : 0)};
}

export function calculate(p, rateInput) {
  const R = rateOf(rateInput);
  if (R.error) return {error: R.error, lines: [], R};
  const all = p.items.map(l => line(l, R));
  if (!all.length) return {error: 'Выбери хотя бы одну услугу.', lines: all, R};
  const bad = all.find(l => l.error);
  if (bad) return {error: 'Проверь ' + bad.error + ' в услуге «' + bad.title + '».', lines: all, R};
  // Стратегия «внутри первого месяца» не добавляется к месячной цене
  const inside = all.find(l => l.s.id === 'strategy' && l.mode === 'inside') || null;
  const lines = all.filter(l => l !== inside);
  if (!lines.length) return {error: 'Добавь услуги, которые будут оплачиваться каждый месяц: стратегия у тебя входит в первый месяц.', lines, R};

  const sum = f => lines.reduce((a, l) => a + f(l), 0);
  const minimum = sum(l => l.minimum);
  const ownTotal = sum(l => l.unit * l.count);
  const hours = sum(l => l.hours);
  const marketMin = sum(l => (l.market && !l.market.info ? l.market.min : l.unit) * l.count);
  const marketMax = sum(l => (l.market && !l.market.info ? (l.market.max ?? l.market.min) : l.unit) * l.count);
  const covered = lines.filter(l => l.market && !l.market.info).length;
  const base = Math.max(minimum, ownTotal);

  let verdict, recommended;
  if (!covered) { verdict = 'own'; recommended = up(base, 1000); }
  else if (base < marketMin) { verdict = 'below'; recommended = up(base, 1000); }
  else if (base <= marketMax) { verdict = 'inside'; recommended = up(base, 1000); }
  else { verdict = 'above'; recommended = up(base, 1000); }

  const offer = num(p.offer, {max: 1e9});
  const price = ok(offer) && offer > 0 ? offer : recommended;
  const factor = ownTotal ? price / ownTotal : 1;
  const onceShare = sum(l => l.once ? l.unit * l.count : 0);
  const monthly = up((ownTotal - onceShare) * factor, 1000);

  let insideInfo = null;
  if (inside) {
    const mm = num(inside.minMonths, {max: 36, decimals: false});
    const days = num(inside.days, {max: 60});
    const monthPrice = onceShare > 0 ? monthly : price;
    const covered1 = up(monthPrice * (ok(days) ? days : 0) / 30, 100);
    insideInfo = {line: inside, price: inside.unit, hours: inside.hours, days: ok(days) ? days : 0, minMonths: ok(mm) && mm > 0 ? mm : 3,
      covered: covered1, gap: Math.max(0, inside.unit - covered1)};
  }

  const fee = num(p.fee, {max: 1e9});
  const extra = sum(l => Math.min(l.extra || 0, l.count) * l.unit);
  const contractValue = sum(l => (l.count - Math.min(l.extra || 0, l.count)) * l.unit);
  return {lines, R, minimum, ownTotal, hours, marketMin, marketMax, covered, verdict, recommended, price, factor,
    hasOnce: onceShare > 0, monthly: onceShare > 0 ? monthly : price, inside: insideInfo,
    load: R.monthHours ? hours / R.monthHours : null,
    fee: ok(fee) ? fee : 0, actualRate: ok(fee) && hours ? fee / hours : null, extra, contractValue,
    error: p.mode === 'growth' && !(ok(fee) && fee > 0) ? 'Укажи, сколько клиент платит сейчас.' : ''};
}

// Тарифы: счётчики по каждой услуге, цены с тем же коэффициентом
export function defaultTiers(lines) {
  const t = {};
  for (const l of lines) {
    const g = l.s.group, n = l.count;
    const light = g === 'video' || g === 'promo' || l.once;
    t[l.key] = [light ? 0 : l.s.unit === 'мес' ? 1 : Math.max(1, Math.ceil(n / 2)), n,
      l.s.unit === 'мес' || l.once ? n : Math.ceil(n * 1.5)];
  }
  return t;
}

export function tierPrices(r, tiers) {
  return [0, 1, 2].map(i => {
    let total = 0, once = 0;
    const items = [];
    for (const l of r.lines) {
      const n = tiers[l.key]?.[i] ?? (i === 1 ? l.count : 0);
      if (!n) continue;
      const v = l.unit * n * r.factor;
      total += v; if (l.once) once += v;
      items.push({...l, count: n});
    }
    if (i === 1) return {items, total: r.price, monthly: r.monthly, hasOnce: r.hasOnce};
    const t = up(total, 1000);
    return {items, total: t, monthly: once ? up(total - once, 1000) : t, hasOnce: once > 0};
  });
}
