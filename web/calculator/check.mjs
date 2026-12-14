import {strict as assert} from 'node:assert';
import {rateOf, calculate, defaultTiers, tierPrices, num} from './calc.mjs';
import {proposal} from './texts.mjs';

const rate = {known: false, income: '100000', hours: '30', costs: '5000', tax: '6', buffer: '15'};
const R = rateOf(rate);
assert.equal(Math.round(R.rate), 866); // (100000+5000)/129/0.94
assert.equal(rateOf({...rate, income: ''}).error.length > 0, true);
assert.equal(rateOf({known: true, rate: '1200', buffer: '0'}).rate, 1200);
assert.equal(num('1 500,5'), 1500.5);
assert(Number.isNaN(num('-3')));

const line = (sid, patch = {}) => ({key: sid + Math.random(), sid, count: '1', time: '', price: '', ...patch});
const p = {mode: 'new', niche: 'Студия', goalText: 'заявки', platforms: ['ВКонтакте'], fee: '', offer: '',
  items: [line('plan', {time: '2'}), line('copy', {count: '12', time: '0,75'}), line('report', {time: '5'})]};
const r = calculate(p, rate);
assert.equal(r.error, '');
// часы: (2 + 9 + 5) * 1.15 = 18.4
assert.equal(Math.round(r.hours * 10) / 10, 18.4);

assert.equal(r.marketMin, 17000); // рынок есть только у контент-плана, остальное по ставке
assert.equal(r.verdict, 'below');
assert.equal(r.recommended, 16000); // от ставки, рынок только для сравнения

// дороже рынка
const big = calculate({...p, items: [line('carousel', {count: '2', time: '10'})]}, rate);
assert.equal(big.verdict, 'above');

// своя цена
const own = calculate({...p, offer: '50000'}, rate);
assert.equal(own.price, 50000);

// разовые работы
const once = calculate({...p, items: [...p.items, line('audit', {time: '2,5'})]}, rate);
assert(once.hasOnce && once.monthly < once.price);

// стратегия
const st = calculate({...p, items: [{key: 's', sid: 'strategy', count: '1', parts: {pest: true, swot: true}, days: '7', perDay: '3', price: ''}]}, rate);
assert.equal(Math.round(st.hours * 100) / 100, Math.round(21 * 1.15 * 100) / 100);
assert.equal(st.verdict, 'own');

// рост
const g = calculate({...p, mode: 'growth', fee: '20000', items: p.items.map(l => l.sid === 'copy' ? {...l, extra: 4} : l)}, rate);
assert.equal(g.fee, 20000);
assert(g.extra > 0);
assert.equal(calculate({...p, mode: 'growth'}, rate).error.length > 0, true);

// тарифы и тексты
const tiers = defaultTiers(r.lines);
const tp = tierPrices(r, tiers);
assert.equal(tp[1].total, r.price);
assert(tp[0].total < tp[1].total && tp[2].total > tp[1].total);
const kp = proposal(p, r, {address: 'vy', three: true, pay: 'full', tiers});
assert(kp.includes('12 текстов') && kp.includes('Оптимальный') && kp.includes('предлагаю созвониться'));
const kpTy = proposal(p, r, {address: 'ty', three: false, pay: 'half', tiers});
assert(kpTy.includes('давай созвонимся') && kpTy.includes('50%') && !kpTy.includes('Базовый'));
assert(!/—/.test(kp + kpTy));
console.log('ok');
// минуты
const mins = calculate({...p, items: [line('copy', {count: '2', time: '45', timeUnit: 'min'})]}, rate);
assert.equal(Math.round(mins.hours * 1000) / 1000, Math.round(2 * 0.75 * 1.15 * 1000) / 1000);
console.log('ok minutes');
// стратегия внутри первого месяца
const strat = {key: 'st', sid: 'strategy', count: '1', parts: {swot: true}, days: '5', price: '', mode: 'inside', minMonths: '3'};
const ins = calculate({...p, items: [...p.items, strat]}, rate);
const sep = calculate({...p, items: [...p.items, {...strat, mode: 'separate'}]}, rate);
assert.equal(ins.error, '');
assert.equal(ins.price, r.price);               // месячная цена не выросла
assert(sep.price > ins.price && sep.hasOnce);   // отдельно: первый месяц дороже
assert(ins.inside.price > 0 && ins.inside.minMonths === 3);
const kpIns = proposal(p, ins, {address: 'vy', three: false, pay: 'full', tiers: defaultTiers(ins.lines)});
assert(kpIns.includes('при работе от 3 месяцев') && kpIns.includes('SWOT'));
assert(calculate({...p, items: [strat]}, rate).error.length > 0);
console.log('ok inside');
// команда
const team = rateOf({known: false, team: true, people: '3', hours: '20', income: '300000', costs: '100000', tax: '6', buffer: '0'});
assert.equal(team.hoursWeek, 60); assert.equal(Math.round(team.rate), Math.round(400000 / (60 * 4.3) / 0.94));
assert.equal(team.day, 4);
assert(rateOf({known: false, team: true, people: '', hours: '20', income: '1', tax: '0'}).error);
console.log('ok team');
// в неделю
const wk = calculate({...p, items: [line('copy', {count: '4', countUnit: 'week', time: '1'})]}, rate);
assert.equal(wk.lines[0].count, 17);
console.log('ok week');
// по договору / по факту
const gc = calculate({...p, mode: 'growth', fee: '20000', items: [line('copy', {count: '12', contract: '8', time: '1'})]}, rate);
assert.equal(gc.lines[0].extra, 4);
assert.equal(gc.contractValue, 8 * gc.lines[0].unit);
console.log('ok contract');

// Настраиваемые поля КП и разные сценарии.
const customKp = proposal(p, r, {address:'vy',three:false,pay:'full',tiers,details:{client:'Анна',compliment:'Понравилась ваша подача',experience:'3 года опыта',metrics:'24 заявки',proof:'Кейс А',evidence:'https://example.com/case'}});
for (const t of ['Анна, приветствую!','Понравилась ваша подача','3 года опыта','24 заявки','Кейс А','https://example.com/case']) assert(customKp.includes(t));
assert(!proposal(p,r,{address:'vy',three:false,pay:'full',tiers}).includes('Почему предлагаю вам поработать вместе:'));
console.log('ok proposal fields');

const singlePost={...p,niche:'',goalText:'',platforms:[],items:[line('copy',{time:'1'})]};
const singleR=calculate(singlePost,{known:true,rate:'1000',buffer:'0'});
const shortKp=proposal(singlePost,singleR,{address:'vy',three:false,pay:'full',tiers:defaultTiers(singleR.lines)});
assert(shortKp.includes('❌') && shortKp.includes('🔥') && shortKp.includes('1 текст для поста') && !shortKp.includes('рекламный бюджет'));
console.log('ok short proposal');

assert(shortKp.includes('Приветствую!') && shortKp.includes('Что я предлагаю:'));
assert(!shortKp.includes('Вот несколько примеров моей работы:'));
assert(customKp.includes('Почему хочу поработать именно с вами:') && customKp.includes('В чем выгода работы со мной:'));
console.log('ok GOODLY proposal base');
