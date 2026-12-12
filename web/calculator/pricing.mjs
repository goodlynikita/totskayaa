// One period, one currency. Rows describe a single package within that period.
export function amount(value, max, decimals = false) {
  const s = String(value).trim().replace(/[ \u00a0\u202f]/g, '').replace(',', '.');
  if (!(decimals ? /^\d+(\.\d{1,2})?$/ : /^\d+$/).test(s)) return null;
  return Number(s) <= max ? Number(s) : null;
}

export function quote(input) {
  const {items, fee, costs, tax, goal, capacity, overhead, fixed} = input;
  const errors = {};
  function read(key, value, max, min = 0, decimal = false) {
    const n = amount(value, max, decimal);
    if (n === null || n < min) errors[key] = [min, max];
    return n ?? 0;
  }
  const gross = read('fee', fee, 1e9);
  const direct = read('costs', costs || 0, 1e9);
  const keep = (100 - read('tax', tax, 99, 0, true)) / 100;
  const desired = read('goal', goal, 1e9, 1);
  const monthly = read('fixed', fixed || 0, 1e9);
  const available = read('capacity', capacity, 744, .01, true);
  const admin = read('overhead', overhead || 0, 744, 0, true);
  const billable = Math.round((available - admin) * 100) / 100;
  if (billable <= 0) errors.overhead = 'capacity';
  let ticks = 0, market = 0;
  const lines = items.map(({count, time, unit}, i) => {
    const qty = read('count'+i, count, 10000, 1);
    const hours = Math.round(read('time'+i, time, 744, .01, true) * 100) * qty;
    const sum = read('unit'+i, unit, 1e8) * qty;
    ticks += hours;
    market += sum;
    return {hours: hours / 100, sum};
  });
  const hours = ticks / 100;
  if (!items.length || hours <= 0 || hours > 744) errors.items = 'hours';
  if (hours > billable) errors.capacity = 'load';
  const currentOK = !Object.keys(errors).some(k => /^(fee|costs|tax|items|count|time)/.test(k));
  const marketOK = currentOK && !Object.keys(errors).some(k => k.startsWith('unit'));
  const actual = currentOK ? (gross * keep - direct) / hours : null;
  const reference = marketOK ? (market * keep - direct) / hours : null;
  const base = {errors, lines, hours, actual, reference, market, billable};
  if (Object.keys(errors).length) return base;
  const target = (desired + monthly) / billable;
  const exact = (target * hours + direct) / keep;
  const minimum = Math.ceil(Number(exact.toFixed(6)));
  const suggested = Math.max(gross, minimum);
  return {...base, target, minimum, suggested, gap: suggested - gross,
    newRate: (suggested * keep - direct) / hours, netGap: Math.round((suggested - gross) * (100 - Number(tax))) / 100};
}
