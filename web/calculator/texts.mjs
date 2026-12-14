import {strategyParts, pl, groups} from './data.mjs';
import {rub, tierPrices} from './calc.mjs';

const clean = v => String(v ?? '').trim();
const lower = s => /^[A-ZА-ЯЁ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
const bullets = lines => lines.filter(Boolean).map(x => '• ' + x).join('\n');

export function describe(l) {
  if (l.s.id === 'strategy') return 'маркетинговая стратегия';
  return l.s.say(l.count, l);
}
export const scope = items => items.map(describe).join(', ');
export const priceText = t => t.hasOnce ? rub(t.total) + ' за первый месяц, дальше ' + rub(t.monthly) + ' в месяц' : rub(t.total) + ' в месяц';
const names = ['Базовый', 'Оптимальный', 'Максимум'];
const pays = {full: '100% предоплата за месяц', half: '50% до начала месяца, 50% в середине месяца'};
const months = n => n + ' ' + pl(n, ['месяца', 'месяцев', 'месяцев']);
const groupResults = {
  plan: 'Согласованная основа продвижения и материалы для старта по выбранным задачам.',
  content: 'Готовый объём контента для согласования и публикации по выбранным форматам.',
  video: 'Подготовленные видеоматериалы и фотоматериалы в пределах согласованного объёма.',
  promo: 'Согласованный объём работ по продвижению на выбранных площадках.',
  manage: 'Выполненные регулярные задачи в согласованном объёме.'
};
function stages(lines) {
  return groups.flatMap(([id, title]) => {
    const chosen = lines.filter(l => l.s.group === id);
    if (!chosen.length) return [];
    const strat = chosen.find(l => l.s.id === 'strategy');
    const details = strat ? strategyParts.filter(([k]) => strat.parts?.[k]).map(([, label]) => '  ◦ ' + lower(label)) : [];
    // Do not promise a particular marketing result or unselected deliverable.
    return [title + '\n' + bullets(chosen.map(l => describe(l) + (l.once ? ' (разовая работа)' : ''))) + (details.length ? '\nСостав стратегии:\n' + details.join('\n') : '') + '\nИтог этапа: ' + groupResults[id]];
  }).map((s, i) => (i + 1) + '. ' + s);
}
function defaultTerms(kp, ty) {
  return bullets([
    'оплата: ' + (pays[kp.pay] || pays.full),
    'до 2 кругов правок на каждую единицу контента, дальше по согласованному прайсу',
    'рекламный бюджет и подписки на сервисы оплачиваются отдельно',
    'задачи вне согласованного объёма обсуждаются отдельно до начала работы',
    'работа по договору',
    'предложение действует 7 дней',
    (ty ? 'от тебя' : 'от вас') + ': доступы к аккаунтам, исходники и согласование в течение 48 часов'
  ]);
}
// Shared client-facing structure adapted from the supplied GOODLY proposal examples.
// No personal case figures, guarantees or invented observations are prefilled.
export function renderProposal({project, goal, platforms, mode, current, price, work, packages, strategy, fields = {}, address = 'vy', pay = 'full'}) {
  const ty = address === 'ty';
  const who = clean(fields.client);
  const greeting = who ? who + ', добрый день!' : (ty ? 'Привет!' : 'Добрый день!');
  const out = ['Коммерческое предложение' + (clean(project) ? ' · ' + clean(project) : ''), greeting];
  if (clean(fields.specialist)) out.push('Меня зовут ' + clean(fields.specialist) + '.');
  out.push(mode === 'growth' ? 'Предлагаю обсудить формат нашей работы на следующий период и согласовать актуальный объём услуг.' : 'Хочу предложить формат сотрудничества по продвижению проекта. Ниже опишу, что предлагаю делать, какой результат работы будем получать и на каких условиях.');
  const context = [clean(goal) ? 'Задача: ' + clean(goal).replace(/\.$/, '') + '.' : '', clean(fields.observation), clean(platforms) ? 'Площадки: ' + clean(platforms) + '.' : ''].filter(Boolean);
  if (context.length) out.push('01. Задача проекта\n' + context.join('\n'));
  if (clean(fields.approach)) out.push('02. Что я предлагаю\n' + clean(fields.approach));
  if (work) out.push((packages ? '03. Этапы оптимального пакета\n' : '03. Как будем работать\n') + work);
  if (strategy) out.push(strategy);
  if (clean(fields.benefit)) out.push('04. В чём выгода сотрудничества\n' + clean(fields.benefit));
  if (clean(fields.proof)) out.push('05. Опыт и примеры результатов\n' + clean(fields.proof));
  const cost = [mode === 'growth' && current ? 'Текущая оплата: ' + rub(current) + ' в месяц.' : '', packages || (price ? 'Стоимость: ' + price + '.' : '')].filter(Boolean).join('\n\n');
  if (cost) out.push('06. Стоимость и формат работы\n' + cost);
  const terms = clean(fields.terms) || defaultTerms({pay}, ty);
  out.push('07. Условия сотрудничества\n' + terms);
  out.push('08. Следующий шаг\n' + (clean(fields.next) || (ty ? 'Если всё подходит, пришли реквизиты, подготовлю договор.' : 'Если всё подходит, пришлите реквизиты, подготовлю договор.')));
  // Number only the actually included sections, not optional empty placeholders.
  let index = 0;
  return out.map(s => /^\d{2}\. /.test(s) ? s.replace(/^\d{2}\./, String(++index).padStart(2, '0') + '.') : s).join('\n\n');
}
export function proposal(p, r, kp) {
  const tiers = tierPrices(r, kp.tiers);
  const selected = tiers[1];
  let strategy = '';
  if (r.inside) {
    const d = r.inside.days;
    strategy = 'Стратегия входит в первый месяц при работе от ' + months(r.inside.minMonths) + '. Срок подготовки: ' + d + ' ' + pl(d, ['день', 'дня', 'дней']) + '. Если сотрудничество завершится раньше, стратегия оплачивается отдельно: ' + rub(r.inside.price) + '.';
    const parts = strategyParts.filter(([k]) => r.inside.line.parts?.[k]).map(([,t]) => lower(t));
    if (parts.length) strategy += '\nВ стратегию входит:\n' + bullets(parts);
  }
  const packages = kp.three ? tiers.flatMap((t,i) => t.items.length ? [names[i] + (i === 1 ? ' (советую)' : '') + ' · ' + priceText(t) + '\n' + bullets(t.items.map(l => describe(l) + (l.once ? ' (разово)' : '')))] : []).join('\n\n') : '';
  const groupsIncluded = new Set(r.lines.map(l => l.s.group));
  if (r.inside) groupsIncluded.add('plan');
  const benefits = [
    'Прозрачный объём работ и понятная стоимость без неожиданных дополнительных задач.',
    groupsIncluded.has('plan') && 'Структурированный старт: подготовительные работы согласуем до реализации.',
    (groupsIncluded.has('content') || groupsIncluded.has('video')) && 'Понятный объём контента и заранее согласованные форматы.',
    groupsIncluded.has('promo') && 'Работы по продвижению выделены отдельно, рекламный бюджет согласуем дополнительно.',
    groupsIncluded.has('manage') && 'Понятная зона ответственности за регулярные задачи.'
  ].filter(Boolean);
  const autoApproach = 'Предлагаю ' + (p.mode === 'growth' ? 'согласовать актуальный пакет работ на следующий период' : 'выстроить работу по согласованному пакету услуг') + (clean(p.goalText) ? ' с фокусом на задачу проекта.' : '.') + ' Ниже зафиксировала объём и стоимость.';
  const details = {...kp.details, approach: clean(kp.details?.approach) || autoApproach, benefit: clean(kp.details?.benefit) || bullets(benefits)};
  return renderProposal({project: p.niche, goal: p.goalText, platforms: p.platforms.join(', '), mode: p.mode, current: r.fee, price: priceText(selected), work: stages(r.lines).join('\n\n'), packages, strategy, fields: details, address: kp.address, pay: kp.pay});
}

export function manualProposal(fields) {
  return renderProposal({project: fields.project, goal: fields.goal, platforms: fields.platforms, mode: fields.mode, current: Number(fields.current) || 0, price: clean(fields.price), work: clean(fields.work), fields, address: fields.address, pay: fields.pay});
}
