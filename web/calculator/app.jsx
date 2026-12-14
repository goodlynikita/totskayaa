import '@fontsource-variable/manrope'
import './theme.css'
import './desk.css'
import './v2.css'
import React, {useState, useEffect, useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowUpRight, ArrowLeft, ArrowRight, Plus, Minus, Layers, TrendingUp, MessagesSquare, History, Copy, Check, X, Printer} from 'lucide-react'
import {catalog, byId, groups, platforms, sources, strategyParts, pl, cities, cityOf, mid, hire} from './data.mjs'
import {calculate, rateOf, rub, hrs, num, up, defaultTiers, tierPrices, marketOf} from './calc.mjs'
import {proposal, describe, scope} from './texts.mjs'
import {ProposalEditor, ManualProposal} from './proposal.jsx'
import {Talk} from './talk.jsx'

const KEY = 'smm:calc:3'
const framed = (() => { try { return window.self !== window.top } catch { return true } })()
const uid = () => (globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random().toString(36).slice(2))
const emptyRate = {known: false, income: '', hours: '', costs: '', tax: '6', buffer: '15', rate: '', city: 'ru'}
const blank = mode => ({id: uid(), mode, niche: '', goalText: '', platforms: [], fee: '', items: [], offer: '',
  growthRate: {city: 'ru', buffer: '15'}, clientOffer: '', kp: {address: 'vy', three: false, pay: 'full', tiers: null}})
export const dur = h => { const m = Math.round(h * 60), a = Math.floor(m / 60), b = m % 60; return (a ? a + ' ч' : '') + (a && b ? ' ' : '') + (b ? b + ' мин' : '') || '0 мин' }
const timeFields = h => h === '' || h === undefined ? {time: '', timeUnit: 'h'} : h < 1 ? {time: String(Math.round(h * 60)), timeUnit: 'min'} : {time: dec(h), timeUnit: 'h'}
const dec = v => v === '' || v === undefined ? '' : String(v).replace('.', ',')
function newLine(sid) {
  const s = byId[sid]
  return {key: uid(), sid, count: '1', name: '', price: '', extra: 0,
    ...timeFields(s.variants ? s.variants.simple.time : s.time),
    variant: s.variants ? 'simple' : undefined,
    parts: sid === 'strategy' ? Object.fromEntries(strategyParts.map(([k]) => [k, true])) : undefined,
    days: sid === 'strategy' ? '7' : undefined, perDay: sid === 'strategy' ? '3' : undefined, mode: sid === 'strategy' ? 'separate' : undefined, minMonths: sid === 'strategy' ? '3' : undefined}
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (s && Array.isArray(s.projects)) return {rate: {...emptyRate, ...s.rate}, projects: s.projects, active: s.active}
  } catch {}
  return {rate: emptyRate, projects: [], active: null}
}

const example = () => {
  const p = {...blank('growth'), niche: 'Студия йоги', goalText: 'увеличить запись на пробные занятия',
    platforms: ['ВКонтакте', 'Telegram'], fee: '30000'}
  const add = (sid, patch) => ({...newLine(sid), ...patch})
  p.items = [add('plan'), add('copy', {count: '12'}), add('carousel', {count: '4'}), add('stories', {count: '8'}),
    add('montage', {count: '4', contract: '2'}), add('report', {extra: 1})]
  return {project: p, rate: {...emptyRate, income: '100000', hours: '30', costs: '5000'}}
}

const modes = [
  ['new', 'Новый проект', 'Рассчитай ставку и стоимость услуг', Layers],
  ['growth', 'Повышение чека', 'Сверь текущую оплату с реальной работой', TrendingUp],
  ['kpHome', 'Коммерческое предложение', 'Собери КП из расчёта или с нуля', Printer],
  ['talk', 'Шпаргалка по продажам', 'От первого сообщения до сделки', MessagesSquare],
]

function Money({n}) {
  const ref = useRef(null), prev = useRef(0)
  useEffect(() => {
    let id; const t = performance.now(), from = prev.current
    function tick(now) {
      const x = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : Math.min(1, (now - t) / 360)
      prev.current = from + (n - from) * (1 - (1 - x) ** 3)
      if (ref.current) ref.current.textContent = rub(prev.current)
      if (x < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id)
  }, [n])
  return <strong ref={ref} />
}

export function CopyBox({text, title, hint, print}) {
  const [status, set] = useState('')
  async function copy(e) {
    const target = e.currentTarget.closest('article').querySelector('p')
    try { await navigator.clipboard.writeText(text); set('Скопировано') }
    catch {
      const range = document.createRange(); range.selectNodeContents(target)
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(range)
      set(document.execCommand('copy') ? 'Скопировано' : 'Текст выделен, скопируй вручную')
    }
    setTimeout(() => set(''), 2300)
  }
  return <article className="reply">
    {title && <h3>{title}</h3>}{hint && <small className="tip">{hint}</small>}
    <p>{text}</p>
    <div className="row"><button className="chip" onClick={copy}>{status ? <Check /> : <Copy />}{status || 'Скопировать'}</button>
      {print && <button className="chip" onClick={print}><Printer />Сохранить PDF</button>}</div>
  </article>
}

function Chips({value, options, onChange}) {
  return <div className="row">{options.map(([v, t]) =>
    <button key={String(v)} className="chip" aria-pressed={value === v} onClick={() => onChange(v)}>{t}</button>)}</div>
}

function evaluateProject(p, rateInput) {
  const growth = p.mode === 'growth'
  const city = cityOf(rateInput.city), cityMid = mid(city)
  const own = growth ? rateOf({known: true, rate: rateInput.comparisonRate || ''}) : rateOf(rateInput)
  // «Поднять чек» считает объём по средней ставке фрилансеров в городе, своя ставка только для сравнения
  const rateFor = growth ? {known: true, rate: String(cityMid), buffer: rateInput.buffer ?? '15'} : rateInput
  const R = rateOf(rateFor)
  const r0 = calculate(p, rateFor)
  const g = growth && !r0.error && r0.lines.length ? (() => {
    const H = r0.hours, A = r0.fee / H
    const level = A < hire.rate ? 'hire' : A < city.min ? 'low' : A < cityMid ? 'lowmid' : A <= city.max ? 'ok' : 'high'
    const xh = r0.lines.reduce((a, l) => a + Math.min(l.extra || 0, l.count) * l.time * (1 + R.buffer / 100), 0)
    const atMin = up(H * city.min, 1000), atMid = up(H * cityMid, 1000)
    let to = r0.fee
    if (level === 'hire' || level === 'low') to = Math.max(atMin, r0.fee)
    else if (level === 'lowmid') to = Math.max(atMid, r0.fee)
    else if (level === 'ok' && xh > 0) to = up(r0.fee + xh * A, 1000)
    const offer = num(p.offer)
    if (offer > 0) to = offer
    return {H, A, level, xh, atMin, atMid, to, second: (level === 'hire' || level === 'low') && atMid > to ? atMid : 0,
      ownAt: own.error ? null : up(H * own.rate, 1000)}
  })() : null
  const r = g ? calculate({...p, offer: String(g.to)}, rateFor) : r0
  return {city, cityMid, own, R, r, g, ready: !r.error && !!r.lines?.length}
}
const projectRate = (p, rate) => p.mode === 'growth' ? {...emptyRate, ...p.growthRate} : rate

function App() {
  const [store, setStore] = useState(load)
  const [screen, go] = useState('home')
  const [demo, setDemo] = useState(null)
  const [origin, setOrigin] = useState('home')
  const [talkContext, setTalkContext] = useState(false)
  const [kpOrigin, setKpOrigin] = useState('result')
  const [section, pick] = useState(0)
  const [offline, warn] = useState(false)
  const [del, setDel] = useState(null)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(store)) } catch { warn(true) } }, [store])

  const p = demo?.project || store.projects.find(x => x.id === store.active) || blank('new')
  const growth = p.mode === 'growth'
  const rateInput = demo ? demo.rate : projectRate(p, store.rate)
  const {city, cityMid, own, R, r, g, ready} = evaluateProject(p, rateInput)
  const tiers = ready ? (p.kp?.tiers && r.lines.every(l => p.kp.tiers[l.key]) ? p.kp.tiers : defaultTiers(r.lines)) : null
  const kp = {address: 'vy', three: false, pay: 'full', ...p.kp, tiers}
  const tp = ready ? tierPrices(r, tiers) : null
  const extraLines = ready ? r.lines.filter(l => l.extra > 0).map(l => ({...l, count: Math.min(l.extra, l.count)})) : []
  const contractLines = ready ? r.lines.map(l => ({...l, count: l.count - Math.min(l.extra || 0, l.count)})).filter(l => l.count > 0) : []
  const extraHours = extraLines.reduce((a, l) => a + l.time * (1 + R.buffer / 100) * l.count, 0)

  function move(s) { go(s); window.scrollTo(0, 0); if (s === 'home' || s === 'history') setDemo(null) }
  function menu(s, context = false) { setOrigin(screen); setTalkContext(context); pick(0); move(s) }
  function openKp() { setKpOrigin(screen); move('kp') }
  function start(d, to = 'rate') { setDemo(null); setStore(st => ({...st, projects: [d, ...st.projects.filter(x => x.id !== d.id)], active: d.id})); move(to) }
  function patch(v) {
    const d = {...p, ...v}
    if (demo) setDemo({...demo, project: d})
    else setStore(st => ({...st, active: d.id, projects: st.projects.map(x => x.id === d.id ? d : x)}))
  }
  function setRate(v) { if (demo) setDemo({...demo, rate: {...demo.rate, ...v}}); else if (growth) patch({growthRate: {...p.growthRate, ...v}}); else setStore(st => ({...st, rate: {...st.rate, ...v}})) }
  const setItems = items => patch({items, offer: '', kp: {...p.kp, tiers: null}})
  const edit = (key, v) => setItems(p.items.map(l => l.key === key ? {...l, ...v} : l))
  const remove = key => setItems(p.items.filter(l => l.key !== key))
  const setKp = v => patch({kp: {...p.kp, tiers, ...v}})

  function input(get, set, k, label, ph = '', opts = {}) {
    return <label>{label}<input value={get[k] ?? ''} placeholder={ph} inputMode={opts.text ? 'text' : 'decimal'} maxLength={opts.text ? 150 : 12}
      onChange={e => set({[k]: e.target.value})} />{opts.hint && <small className="tip">{opts.hint}</small>}</label>
  }
  const next = (s, t, disabled = false) => <button className="primary" disabled={disabled} onClick={() => move(s)}>{t}<ArrowRight /></button>
  const back = {rate: 'home', brief: growth ? 'home' : 'rate', services: 'brief', result: 'services', kp: kpOrigin, kpHome: 'home', kpManual: 'kpHome', talk: origin, history: 'home'}
  const step = growth ? {brief: '01 / 03', services: '02 / 03', result: '03 / 03', kp: 'Предложение', history: 'Хранится только в этом браузере', talk: 'Переговоры', rate: 'Твоя ставка'} : {rate: '01 / 04', brief: '02 / 04', services: '03 / 04', result: '04 / 04', kp: 'Предложение', history: 'Хранится только в этом браузере', talk: 'Переговоры'}
  const name = d => d.niche || d.goalText || modes.find(m => m[0] === d.mode)[1]

  function print(text) {
    const el = document.getElementById('print-area')
    el.textContent = text
    window.print()
  }

  return <div className="desk">
    <header><button onClick={() => move('home')}>ДОРОГОЙ СММ <i>/</i> <span>Калькулятор</span></button>
      <button className="chip" onClick={() => move('history')}><History />Мои проекты · {store.projects.length}</button></header>
    {offline && <p role="alert">Браузер не сохраняет данные. Скопируй КП перед выходом.</p>}
    <main key={screen} className="enter">
      {screen !== 'home' && <div className="row head"><button onClick={() => move(back[screen])}><ArrowLeft />Назад</button>
        <small>{demo ? 'Пример · не сохраняется' : step[screen]}</small></div>}

      {screen === 'home' && <>
        <div className="welcome"><small>Рабочее пространство · SMM</small><h1>Работай с ценой<br />уверенно</h1><p>Четыре самостоятельных инструмента. Выбирай то, что нужно сейчас.</p></div>
        <div className="modes modes-four">{modes.map(([id, t, desc, Icon], i) =>
          <button key={id} onClick={() => id === 'talk' ? menu('talk') : id === 'kpHome' ? move('kpHome') : start(blank(id), id === 'growth' ? 'brief' : 'rate')}>
            <div className="row"><Icon /><small>0{i + 1}</small></div><h2>{t}</h2><span>{desc}</span><ArrowUpRight /></button>)}</div>
        <div className="row foot">
          <button onClick={() => { setDemo(example()); move('services') }}>Посмотреть пример <ArrowUpRight /></button>
          {store.projects.some(x => x.id === store.active) && <button onClick={() => start(p, 'services')}>Продолжить расчёт <ArrowRight /></button>}
        </div>
      </>}

      {screen === 'history' && <>
        <h1>Мои проекты</h1>
        {!store.projects.length && <p>Здесь появятся твои расчёты. Они хранятся только на этом устройстве, в этом браузере.</p>}
        {store.projects.map(d => {
          const {r: c} = evaluateProject(d, projectRate(d, store.rate))
          return <div className="paper row" key={d.id}>
            <div><h3>{name(d)}</h3>Услуг · {d.items.length} / {c.error ? 'Черновик' : rub(c.price)}</div>
            <button className="chip" onClick={() => start(d, 'services')}>Изменить</button>
            {!c.error && <button className="chip" onClick={() => start(d, 'result')}>Открыть</button>}
            <button className="chip" onClick={() => start({...d, id: uid(), niche: name(d) + ' · копия'}, 'services')}><Copy />Дублировать</button>
            {del === d.id ? <button className="chip" onClick={() => { setDel(null); setStore(st => ({...st, projects: st.projects.filter(x => x.id !== d.id)})) }}>Точно удалить</button>
              : <button aria-label="Удалить проект" onClick={() => setDel(d.id)}><X /></button>}
          </div>
        })}
        {next('home', 'К разделам')}
      </>}

      {screen === 'rate' && <>
        <h1>Сколько стоит твой час?</h1>
        <p>Это общая ставка для всех проектов: считаем один раз, дальше она подставится в каждый расчёт. Цена проекта = часы на этот проект × ставка.</p>
        <section className="paper">
          <Chips value={rateInput.known} onChange={v => setRate({known: v})} options={[[false, 'Посчитать ставку'], [true, 'Я уже знаю свою ставку']]} />
          <div className="grid">
            {rateInput.known ? input(rateInput, setRate, 'rate', 'Моя ставка, ₽ в час', '1 000')
              : input(rateInput, setRate, 'income', 'Хочу получать чистыми, ₽ в месяц', '100 000', {hint: 'Общий доход за месяц со всех проектов, не с одного клиента. Сколько остаётся лично тебе после расходов и налогов'})}
            {!rateInput.known && input(rateInput, setRate, 'costs', 'Расходы в месяц, ₽', '5 000', {hint: 'Команда, подрядчики, сервисы, нейросети, связь, обучение. Калькулятор сам прибавит их к твоему доходу'})}
          </div>
          <div className="whoworks"><small>Кто делает работу</small>
            <Chips value={!!rateInput.team} onChange={v => setRate({team: v})} options={[[false, 'Работаю одна'], [true, 'С командой']]} /></div>
          <div className="grid">
            {rateInput.team && input(rateInput, setRate, 'people', 'Сколько человек работает на клиентов, включая тебя', '3')}
            {input(rateInput, setRate, 'hours', rateInput.team ? 'Сколько часов в неделю в среднем у одного' : 'Сколько часов в неделю работаешь на всех клиентов', '30',
              {hint: rateInput.team && R.hoursWeek ? 'Всего команда: ' + R.hoursWeek + ' ч в неделю' : 'Например, 6 ч в день × 5 дней = 30'})}
            {!rateInput.known && input(rateInput, setRate, 'tax', 'Налог, %', '6', {hint: 'Самозанятая: 4% с физлиц, 6% с юрлиц. ИП на УСН: 6%'})}
          </div>
          <div className="whoworks"><small>Твой город</small><Chips value={rateInput.city || 'ru'} onChange={v => setRate({city: v})} options={cities.map(c => [c.id, c.name])} />
            <small className="tip">Ставки для сравнения взяты из открытых данных Профи.ру: сколько фрилансеры (контент-менеджеры и SMM) берут за час. В списке только города, по которым мы нашли эти данные. Если твоего города нет, выбери «Другой город»: это средние границы по городам из списка.</small></div>
          <div className="buffer"><h3>Добавить время на переписку и правки?</h3>
            <small className="tip">Переписка, созвоны и правки съедают время, которое легко забыть. Его удобнее добавлять долей к каждой задаче: чем больше работы, тем больше правок.</small>
            <Chips value={String(rateInput.buffer)} onChange={v => setRate({buffer: v})} options={[['0', 'Не добавлять'], ['10', '+10%'], ['15', '+15%'], ['25', '+25%']]} />
            {+rateInput.buffer > 0 && <small className="tip">Это плюс {Math.round(60 * rateInput.buffer / 100)} минут к каждому часу работы. Если на пост уходит 1 ч, калькулятор посчитает {dur(1 + rateInput.buffer / 100)}.</small>}
          </div>
        </section>
        {R.error ? <p role="alert">{R.error}</p> : <div className="figures solo"><div>
          <small>{rateInput.team ? 'Ставка часа работы команды' : 'Твоя ставка'}</small><strong>{rub(R.rate)} / час</strong>
          <p>{rateInput.team ? 'По ней считаются все услуги, кто бы их ни делал. Ниже этой суммы ты не покроешь команду и свой доход.' : 'Ниже этой суммы ты работаешь в минус.'}</p>
          <p className="how">Для сравнения: фрилансеры {city.where} берут {rub(city.min).replace(' ₽', '')}–{rub(city.max)} в час, SMM-менеджер в найме получает около {rub(hire.rate)} в час.</p>
          {!rateInput.known && <p className="how">Как посчитано: ({rub(R.income)} чистыми + {rub(R.costs)} расходов) ÷ {Math.round(R.monthHours)} рабочих часов в месяц ({R.team ? R.people + ' чел. × ' + R.per + ' ч в неделю × 4,3 недели' : R.per + ' ч в неделю × 4,3 недели'}){R.tax ? ', плюс налог ' + R.tax + '%' : ''} = {rub(R.rate)} в час.</p>}</div></div>}
        {next('brief', 'Дальше', !!R.error)}
      </>}

      {screen === 'brief' && <>
        <h1>{growth ? 'Сколько клиент платит сейчас?' : 'Расскажи о проекте'}</h1>
        <section className="paper">
          {growth && input(p, patch, 'fee', 'Сколько клиент платит в месяц сейчас, ₽', '30 000')}
          {!growth && input(p, patch, 'clientOffer', 'Сколько предлагает клиент, ₽ в месяц (если известно)', '30 000')}
          {growth && <div className="whoworks"><small>Твой город</small><Chips value={rateInput.city || 'ru'} onChange={v => setRate({city: v})} options={cities.map(c => [c.id, c.name])} />
            <small className="tip">Ставки для сравнения взяты из открытых данных Профи.ру: сколько фрилансеры (контент-менеджеры и SMM) берут за час. В списке только города, по которым мы нашли эти данные. Если твоего города нет, выбери «Другой город»: это средние границы по городам из списка.</small></div>}
          <div className="grid">{input(p, patch, 'niche', 'Ниша или название проекта', 'Например, студия йоги', {text: true})}
            {input(p, patch, 'goalText', 'Задача клиента', 'Увеличить запись на занятия', {text: true})}</div>
          {growth && <div className="grid">{input(rateInput, setRate, 'buffer', 'Запас времени на переписку и правки, %', '15')}{input(rateInput, setRate, 'comparisonRate', 'Твоя ставка для сравнения, ₽/ч (необязательно)', '1 000')}</div>}
          <h3>Площадки</h3>
          <div className="row">{platforms.map(t => <button key={t} className="chip" aria-pressed={p.platforms.includes(t)}
            onClick={() => patch({platforms: p.platforms.includes(t) ? p.platforms.filter(v => v !== t) : [...p.platforms, t]})}>{t}</button>)}</div>
          <small className="tip">От площадок зависит список услуг: например, таргет ВК появится, если выбран ВКонтакте.</small>
        </section>
        {next('services', 'Выбрать услуги', growth && !(num(p.fee) > 0))}
      </>}

      {screen === 'services' && <>
        <h1>{growth ? 'Что ты делаешь за месяц?' : 'Собери пакет услуг'}</h1>
        {growth ? <p>Отметь, что ты делаешь для этого клиента, и проверь время на каждую задачу. В каждой услуге укажи, сколько делаешь по факту и сколько из этого было в договоре. Время нужно, чтобы посчитать, сколько ты получаешь за час.</p> :
        <p>Отметь, что делаешь, и проверь, сколько времени уходит на каждую задачу. Цена = время × твоя ставка {R.rate ? rub(R.rate) + '/ч' : ''}{R.buffer ? ' + ' + R.buffer + '% на переписку и правки' : ''}. Если рынок платит больше, поставь свою цену.</p>}
        <div className="paper note"><small>Цены рынка собраны по открытым прайсам и опыту практиков. В твоём городе они могут быть выше или ниже. {growth ? 'В этой ветке сравниваем фактическую почасовую оплату с рыночным ориентиром.' : 'Главная цифра здесь твоя ставка, любую цену можно поменять.'}</small></div>
        {groups.map(([g, title, desc]) => {
          const list = catalog.filter(s => s.group === g && (!s.show || s.show(p) || p.items.some(l => l.sid === s.id)))
          if (!list.length) return null
          return <section key={g} className="group"><h2>{title}</h2>{desc && <small className="tip">{desc}</small>}
            <div className="services">{list.map(s => {
              const lines = p.items.filter(l => l.sid === s.id)
              const picked = lines.length > 0
              const sample = R.rate && s.time ? rub(Math.ceil(s.time * (1 + R.buffer / 100) * R.rate / 50) * 50) : ''
              return <div className={'service ' + (picked ? 'picked' : '')} key={s.id}>
                <button className="pick" aria-pressed={picked} onClick={() => picked && s.id !== 'custom' ? remove(lines[0].key) : setItems([...p.items, newLine(s.id)])}>
                  <b>{s.title}</b>{!picked && sample && <span>{sample}</span>}{picked && s.id !== 'custom' ? <Check /> : <Plus />}</button>
                {lines.map(l => <Unit key={l.key} l={l} s={s} R={R} growth={growth} edit={v => edit(l.key, v)} remove={() => remove(l.key)} />)}
              </div>
            })}</div></section>
        })}
        {r.error && p.items.length > 0 && <p role="alert">{r.error}</p>}
        <div className="sum"><div><small>{ready ? (growth ? 'Новый чек · ' : 'Пакет · ') + dur(r.hours) + ' работы' : 'Пакет'}</small><Money n={ready ? (g ? g.to : r.recommended) : 0} /></div>
          {next('result', 'К итогу', !ready)}</div>
      </>}

      {screen === 'result' && ready && <>
        <h1>{growth ? 'Сколько стоит твоя работа на самом деле' : 'Какую цену называть'}</h1>
        {growth && g && <>
          <div className="figures">
            <div><small>Ты получаешь</small><strong>{rub(g.A)} / ч</strong><small className="sub">{rub(r.fee)} за {dur(g.H)} работы в месяц</small></div>
            <div><small>Рынок {city.where}</small><strong>{rub(city.min).replace(' ₽', '')}–{rub(city.max)} / ч</strong><small className="sub">фрилансеры на Профи.ру</small></div>
            <div><small>Новый чек</small><Money n={g.to} /><small className="sub">{g.to > r.fee ? 'плюс ' + rub(g.to - r.fee) + ' в месяц' : 'поднимать не обязательно'}</small></div>
          </div>
          <section className="paper verdict">
            <h3>{{hire: 'Ты зарабатываешь меньше, чем в найме', low: 'Ниже рынка фрилансеров', lowmid: 'В нижней половине рынка', ok: 'Цена в рынке', high: 'Выше рынка'}[g.level]}</h3>
            <div className="bars hourly">{[['Найм', hire.rate], ['Ты сейчас', g.A], ['Середина рынка', cityMid], ...(own.error ? [] : [['Твоя ставка', own.rate]])].map(([t, v]) =>
              <div key={t}><span>{t}</span><div style={{width: v / Math.max(hire.rate, g.A, cityMid, own.error ? 0 : own.rate) * 100 + '%'}} /><b>{rub(v)}</b></div>)}</div>
            <p>{{hire: 'За час работы на этого клиента ты получаешь ' + rub(g.A) + '. SMM-менеджер в найме получает в среднем около ' + rub(hire.rate) + ' в час. Поднимать чек нужно обязательно.',
              low: 'Ты получаешь ' + rub(g.A) + ' в час, а фрилансеры ' + city.where + ' берут от ' + rub(city.min) + ' до ' + rub(city.max) + '. Чек можно и нужно поднимать.',
              lowmid: 'Ты получаешь ' + rub(g.A) + ' в час. Это в рынке, но ниже середины (' + rub(cityMid) + '). Есть куда расти.',
              ok: 'Ты получаешь ' + rub(g.A) + ' в час, это выше середины рынка ' + city.where + '. ' + (g.xh > 0 ? 'Поднять чек можно за счёт задач сверх договора.' : 'Поднимать стоит, когда добавятся задачи или появятся результаты в цифрах.'),
              high: 'Ты получаешь ' + rub(g.A) + ' в час, это выше рынка ' + city.where + '. Поднимать стоит только через результат: рост заявок, продаж, охватов.'}[g.level]}</p>
            {r.extra > 0 && <p>Сверх договора ты делаешь: {scope(extraLines)}. Это ещё {dur(g.xh)} в месяц, которые сейчас не оплачиваются.</p>}
            {g.to > r.fee && <p><b>Предлагай {rub(g.to)}: это плюс {rub(g.to - r.fee)} в месяц.</b>{(g.level === 'hire' || g.level === 'low') && ' Это нижняя граница рынка за твой объём работы.'}
              {g.second > 0 && ' Следующий шаг через 2–3 месяца: ' + rub(g.second) + ', середина рынка.'}</p>}
            {g.ownAt && <p>По твоей желаемой ставке {rub(own.rate)}/ч этот объём стоил бы {rub(g.ownAt)}.</p>}
            <small className="tip">Рынок: почасовые ставки фрилансеров (контент-менеджеры и SMM) на Профи.ру{city.url ? <> · <a href={city.url} target="_blank" rel="noreferrer">{city.name} ↗</a></> : ', медиана по городам'}. Найм: медиана зарплаты SMM-менеджера по вакансиям hh.ru, {rub(hire.salary)} ÷ 168 ч.</small>
          </section>
          
          <details className="paper"><summary>Из чего сложилось время</summary>
            <div className="calc-table">
              <div className="tr th"><span>Услуга</span><span>По договору</span><span>По факту</span><span>Время</span></div>
              {r.lines.map(l => <div className="tr" key={l.key}><span>{l.title}</span><span>{l.s.unit === 'мес' ? (l.extra ? 'нет' : 'да') : l.count - Math.min(l.extra || 0, l.count)}</span><span>{l.s.unit === 'мес' ? 'да' : l.count}</span><span>{dur(l.hours)}</span></div>)}
              <div className="tr total"><span>Итого</span><span></span><span></span><span>{dur(g.H)}</span></div>
            </div>
          </details>
          <section className="paper">
            {input(p, patch, 'offer', 'Свой новый чек, ₽', rub(g.to), {hint: 'Оставь пустым, чтобы взять рассчитанный'})}
          </section>
        </>}
        {!growth && <div className="figures">
          <div><small>Твой минимум</small><strong>{rub(r.minimum)}</strong><small className="sub">ниже этой суммы работаешь в минус</small></div>
          <div><small>Рынок</small><strong>{r.covered ? (r.marketMax > r.marketMin ? rub(r.marketMin).replace(' ₽', '') + '–' + rub(r.marketMax) : 'от ' + rub(r.marketMin)) : 'нет данных'}</strong><small className="sub">по выбранным услугам</small></div>
          <div><small>Называй</small><Money n={r.recommended} /><small className="sub">округлено до тысячи</small></div>
        </div>}
        {!growth && <section className="paper how-calc">
          <h3>Как посчитано</h3>
          <ol>
            <li>Твоя ставка {rub(R.rate)} в час{R.buffer ? ', к каждому часу добавлено ' + R.buffer + '% на переписку и правки' : ''}.</li>
            <li>Все выбранные услуги занимают {dur(r.hours)} в месяц. Время × ставка = <b>{rub(r.minimum)}</b>. Это твой минимум.</li>
            {r.covered > 0 && <li>Те же услуги на рынке стоят {r.marketMax > r.marketMin ? 'от ' + rub(r.marketMin) + ' до ' + rub(r.marketMax) : 'от ' + rub(r.marketMin)}. Где открытых цен нет, взята твоя цена.</li>}
            <li>{{below: 'Советуем называть твою цену по ставке, округлив вверх: ', inside: 'Твой минимум в пределах рынка, поэтому советуем его, округлив вверх: ', above: 'Твой минимум выше рынка, поэтому советуем его, округлив вверх: ', own: 'Открытых цен мало, поэтому советуем твой минимум, округлив вверх: '}[r.verdict]}<b>{rub(r.recommended)}</b>.</li>
          </ol>
          <div className="calc-table">
            <div className="tr th"><span>Услуга</span><span>Время</span><span>По ставке</span><span>Рынок</span></div>
            {r.lines.map(l => <div className="tr" key={l.key}><span>{l.title}{l.s.unit !== 'мес' && l.count > 1 ? ' × ' + l.count : ''}</span><span>{dur(l.hours)}</span>
              <span>{rub(l.minimum)}{l.own ? ' · своя ' + rub(l.unit * l.count) : ''}</span><span>{l.market && !l.market.info ? 'от ' + rub(l.market.min * l.count) : 'нет данных'}</span></div>)}
            <div className="tr total"><span>Итого</span><span>{dur(r.hours)}</span><span>{rub(r.minimum)}</span><span>{r.covered ? 'от ' + rub(r.marketMin) : ''}</span></div>
          </div>
        </section>}
        {r.inside && <section className="paper">
          <h3>Стратегия внутри первого месяца</h3>
          <p>Стратегия занимает {r.inside.days} {pl(r.inside.days, ['день', 'дня', 'дней'])} первого месяца, чистой работы {dur(r.inside.hours)}. По твоей ставке это {rub(r.inside.price)}, в месячную цену она не добавляется.</p>
          <p>Из оплаты первого месяца на эти дни приходится примерно {rub(r.inside.covered)}.{r.inside.gap > 0 ? ' Разницу ' + rub(r.inside.gap) + ' ты вкладываешь сама и окупаешь в следующие месяцы, поэтому минимальный срок работы важен.' : ' Этого хватает, чтобы покрыть стратегию.'}</p>
          <p>Минимальный срок работы: {r.inside.minMonths} мес. Если клиент уйдёт раньше, стратегия оплачивается отдельно: {rub(r.inside.price)}.</p>
        </section>}
        {!growth && <section className="paper verdict">
          <h3>{{below: 'Ты можешь брать больше', inside: 'Цена в рынке', above: 'Дороже рынка', own: 'Считаем от твоей ставки'}[r.verdict]}</h3>
          <p>{{below: 'Твоя цена покрывает ставку. Рынок за такой объём платит больше, от ' + rub(r.marketMin) + ', так что, если клиент готов, цену можно поднять. Ниже своей цены не опускайся.',
            inside: 'Цена покрывает твою ставку и укладывается в рынок. Называй смело.',
            above: 'Можно убрать часть объёма, ускорить работу шаблонами и нейросетями или показать кейсы, которые объясняют цену.',
            own: 'По выбранным услугам открытых цен мало, поэтому опираемся только на твою ставку.'}[r.verdict]}</p>
          {r.hasOnce && <p>В сумму входят разовые работы. Со второго месяца пакет стоит {rub(r.monthly)}.</p>}
          <p>Работы примерно на {dur(r.hours)} в месяц{r.load ? ', это ' + Math.round(r.load * 100) + '% твоего рабочего времени' : ''}.</p>
          {r.load > 1 && <p role="alert">Этот клиент не помещается в твоё время. Убери часть объёма или подними цену.</p>}
        </section>}
        {!growth && <section className="paper">
          {input(p, patch, 'offer', 'Своя цена для клиента, ₽', rub(r.recommended), {hint: 'Оставь пустым, чтобы взять рекомендованную'})}
        </section>}
        {!growth && num(p.clientOffer) > 0 && <section className="paper"><h3>Предложение клиента</h3><p>Клиент предлагает {rub(num(p.clientOffer))} в месяц. {num(p.clientOffer) < r.minimum ? 'Это ниже твоего расчётного минимума на ' + rub(r.minimum - num(p.clientOffer)) + '. Обсуди объём или цену.' : 'Это не ниже расчётного минимума. Сравни с выбранной ценой и согласуй условия.'}</p></section>}
        <div className="row"><button className="primary" onClick={openKp}>{growth ? 'Собрать обновлённое КП' : 'Собрать КП'}<ArrowRight /></button><button className="chip" onClick={() => menu('talk', true)}>Открыть скрипты с данными проекта <ArrowRight /></button></div>
      </>}
      {screen === 'result' && !ready && <><p role="alert">{r.error}</p>{next('services', 'К услугам')}</>}

      {screen === 'kpHome' && <>
        <h1>Коммерческое предложение</h1>
        <p>Выбери готовый расчёт, чтобы автоматически подставить услуги и стоимость, или создай предложение самостоятельно.</p>
        <button className="primary" onClick={() => move('kpManual')}>Создать с нуля<ArrowRight /></button>
        {store.projects.filter(d => evaluateProject(d, projectRate(d, store.rate)).ready).map(d => {
          const c = evaluateProject(d, projectRate(d, store.rate)).r
          return <div className="paper row" key={d.id}><div><h3>{name(d)}</h3><p>{d.mode === 'growth' ? 'Повышение чека' : 'Новый проект'} · {rub(c.price)}</p></div><button className="chip" onClick={() => { setKpOrigin('kpHome'); start(d, 'kp') }}>Собрать КП<ArrowRight /></button></div>
        })}
        {!store.projects.some(d => evaluateProject(d, projectRate(d, store.rate)).ready) && <p>Готовых расчётов пока нет. Можно составить КП с нуля.</p>}
      </>}
      {screen === 'kpManual' && <ManualProposal print={framed ? null : print} />}
      {screen === 'kp' && ready && <>
        <h1>Коммерческое предложение</h1>
        <section className="paper settings">
          <div><small>Обращение</small><Chips value={kp.address} onChange={v => setKp({address: v})} options={[['vy', 'На «вы»'], ['ty', 'На «ты»']]} /></div>
          <div><small>Формат</small><Chips value={kp.three} onChange={v => setKp({three: v})} options={[[true, 'Три тарифа'], [false, 'Один пакет']]} /></div>
          <div><small>Оплата</small><Chips value={kp.pay} onChange={v => setKp({pay: v})} options={[['full', '100% предоплата'], ['half', '50 / 50']]} /></div>
        </section>
        {kp.three && <section className="paper">
          <h3>Состав тарифов</h3><small className="tip">Сколько единиц каждой услуги входит в тариф. Если стоит 0, услуги в тарифе нет.</small>
          <div className="tiers">
            <div className="tr th"><span>Услуга</span><span>Базовый</span><span>Оптимальный</span><span>Максимум</span></div>
            {r.lines.map(l => <div className="tr" key={l.key}><span>{l.title}</span>{[0, 1, 2].map(i =>
              i === 1 ? <span key={i} className="fixed">{l.count}</span> :
                <input key={i} inputMode="numeric" aria-label={l.title + ', тариф ' + (i ? 'Максимум' : 'Базовый')} value={tiers[l.key][i]}
                  onChange={e => setKp({tiers: {...tiers, [l.key]: tiers[l.key].map((x, j) => j === i ? Math.max(0, Math.min(10000, parseInt(e.target.value) || 0)) : x)}})} />)}</div>)}
            <div className="tr total"><span>Цена</span>{tp.map((t, i) => <span key={i}>{rub(t.total)}</span>)}</div>
          </div>
          <small className="tip">Оптимальный тариф повторяет твой пакет и цену из расчёта. Его состав можно поменять на шаге с услугами.</small>
        </section>}
        <ProposalEditor key={p.id} fields={kp.details || {}} onChange={details => setKp({details})} generate={details => proposal(p, r, {...kp, details})} print={framed ? null : print} />
      </>}
      {screen === 'kp' && !ready && <><p role="alert">{r.error}</p>{next('services', 'К услугам')}</>}

      {screen === 'talk' && <>
        <h1>Шпаргалка по продажам</h1>
        <p>{talkContext && ready ? 'Реплики для проекта «' + name(p) + '» · ' + rub(g ? g.to : r.price) : 'Выбери этап разговора и подставь свои данные. Расчёт проекта не требуется.'}</p>
        {talkContext && <button className="chip" onClick={() => setTalkContext(false)}>Без данных проекта</button>}
        <Talk key={talkContext ? p.id : 'standalone'} data={talkContext && ready ? {scope: scope(r.lines)} : null} calc={talkContext && ready ? {q: {minimum: r.minimum}, price: g ? g.to : r.price, fee: r.fee} : null} open={talkContext && ready ? p : null} />
      </>}
    </main>
  </div>
}

function Unit({l, s, R, growth, edit, remove}) {
  const count = +l.count || 0
  const m = marketOf(l)
  const v = s.variants?.[l.variant || 'simple']
  const time = s.id === 'strategy' ? (num(l.days) || 0) * (num(l.perDay) > 0 ? num(l.perDay) : (R.day || 6)) : (l.timeUnit === 'min' ? num(l.time) / 60 : num(l.time))
  const auto = R.rate && time > 0 ? Math.ceil(time * (1 + R.buffer / 100) * R.rate / 50) * 50 : null
  const monthly = s.unit === 'мес'
  const week = l.countUnit === 'week' && !s.once && !s.noWeek
  const toMonth = n => week ? Math.round(n * 4.3) : n
  const perMonth = toMonth(count)
  const src = m && sources[m.src]
  const marketLabel = m ? (m.label || rub(m.min).replace(' ₽', '') + '–' + rub(m.max)) : 'открытых цен мало, считаем по ставке'
  const unitPrice = num(l.price) > 0 ? num(l.price) : auto
  const cheap = m && !m.info && unitPrice && unitPrice < m.min
  return <div className="unit">
    {s.id === 'custom' && <div className="row"><input aria-label="Название услуги" placeholder="Название услуги" value={l.name} onChange={e => edit({name: e.target.value})} /><button onClick={remove} aria-label="Убрать"><X /></button></div>}
    {s.variants && <Chips value={l.variant} onChange={k => edit({variant: k, ...timeFields(s.variants[k].time)})} options={Object.entries(s.variants).map(([k, x]) => [k, x.label])} />}
    {s.id === 'strategy' && <div className="parts">
      <div className="stratmode"><small>Как берёшь за стратегию</small>
        <Chips value={l.mode || 'separate'} onChange={m => edit({mode: m})} options={[['separate', 'Отдельной оплатой'], ['inside', 'Внутри первого месяца']]} />
        <small className="tip">{(l.mode || 'separate') === 'separate' ? 'Первый месяц выйдет дороже: стратегия + контент. Со второго месяца только ведение.'
          : 'Месячная цена одна с первого дня. В первый месяц часть времени уходит на стратегию, остальное на контент.'}</small>
        {l.mode === 'inside' && <label className="inline">Минимальный срок работы, мес<input inputMode="numeric" value={l.minMonths ?? '3'} onChange={e => edit({minMonths: e.target.value})} /></label>}
        {l.mode === 'inside' && <small className="tip">Если клиент уйдёт раньше, стратегию он оплачивает отдельно. Это попадёт в КП.</small>}
      </div>
      <small className="tip">Отметь, что входит. Это тоже попадёт в КП.</small>
      {strategyParts.map(([k, t]) => <label key={k} className="toggle"><input type="checkbox" checked={!!l.parts?.[k]} onChange={e => edit({parts: {...l.parts, [k]: e.target.checked}})} /><span>{t}</span></label>)}
    </div>}
    <div className="row">
      {!monthly && s.id !== 'strategy' && <div className="count"><span className="lbl">{s.once ? (s.countLabel || 'Сколько штук') : (growth ? 'Делаю по факту' : (s.countLabel || 'Сколько')) + (week ? ' в неделю' : ' в месяц')}</span>
        <div className="tin"><div className="counter"><button aria-label={'Меньше: ' + s.title} onClick={() => count > 1 ? edit({count: String(count - 1), extra: Math.min(toMonth(count - 1), l.extra || 0)}) : remove()}><Minus /></button>
          <input aria-label={'Количество: ' + s.title} inputMode="numeric" value={l.count} onChange={e => edit({count: e.target.value, extra: Math.min(toMonth(+e.target.value || 0), l.extra || 0)})} />
          <button aria-label={'Больше: ' + s.title} onClick={() => edit({count: String(count + 1)})}><Plus /></button></div>
          {!s.once && !s.noWeek && <div className="seg" role="group" aria-label="Период">{[['month', 'в месяц'], ['week', 'в неделю']].map(([u, t]) => <button key={u} aria-pressed={(l.countUnit || 'month') === u}
            onClick={() => { if ((l.countUnit || 'month') !== u) { const n = u === 'week' ? Math.max(1, Math.round(count / 4.3)) : Math.round(count * 4.3); edit({countUnit: u, count: String(n), extra: Math.min(u === 'week' ? Math.round(n * 4.3) : n, l.extra || 0)}) } }}>{t}</button>)}</div>}</div>
        {week && <small className="tip">≈ {perMonth} в месяц</small>}</div>}
      {s.id === 'strategy'
        ? <><label>За сколько дней делаешь<input inputMode="numeric" value={l.days} onChange={e => edit({days: e.target.value})} /><small className="tip">срок для клиента, обычно 3–10 дней</small></label>
          <label>Сколько часов в день уделяешь<input inputMode="decimal" value={l.perDay ?? ''} placeholder={dec(R.day || 6)} onChange={e => edit({perDay: e.target.value})} /><small className="tip">не весь день, а реальное время на стратегию</small></label></>
        : <div className="timefield"><span className="lbl">{s.timeLabel || (monthly ? 'Сколько времени в месяц' : 'Сколько времени уходит на 1 ' + s.noun)}</span>
          <div className="tin"><input aria-label={'Время: ' + s.title} inputMode="decimal" value={l.time} placeholder={l.timeUnit === 'min' ? '30' : '1'} onChange={e => edit({time: e.target.value})} />
            <div className="seg" role="group" aria-label="Единица времени">{[['h', 'ч'], ['min', 'мин']].map(([u, t]) => <button key={u} aria-pressed={(l.timeUnit || 'h') === u}
              onClick={() => { const h = l.timeUnit === 'min' ? num(l.time) / 60 : num(l.time); if ((l.timeUnit || 'h') !== u) edit({timeUnit: u, time: Number.isFinite(h) && h > 0 ? (u === 'min' ? String(Math.round(h * 60)) : dec(Math.round(h * 100) / 100)) : l.time}) }}>{t}</button>)}</div></div>
          <small className="tip">обычно {v ? v.hint : s.hint}</small></div>}
      <label>{monthly ? 'Цена за месяц, ₽' : 'Цена за 1 ' + s.noun + ', ₽'}<input inputMode="numeric" value={l.price} placeholder={auto ? String(auto) : ''} onChange={e => edit({price: e.target.value})} /><small className="tip">{l.price ? 'своя цена' : 'по ставке, можно поменять'}</small></label>
    </div>
    {time > 0 && R.rate && <small className="calcline">{growth ? 'По средней ставке рынка' : 'По ставке'}: {dur(time)}{R.buffer ? ' + ' + dur(time * R.buffer / 100) + ' на правки' : ''} × {rub(R.rate)} = {rub(auto)}</small>}
    {growth && monthly && <label className="toggle"><input type="checkbox" checked={!!l.extra} onChange={e => edit({extra: e.target.checked ? 1 : 0})} />Этого нет в договоре, делаю сверх</label>}
    {growth && !monthly && s.id !== 'strategy' && <div className="contract"><label className="inline">{'Из них по договору' + (week ? ' в неделю' : '')}<input inputMode="numeric" value={l.contract ?? ''} placeholder={String(count)} onChange={e => edit({contract: e.target.value})} /></label>
      <small className="tip">{num(l.contract) >= 0 && String(l.contract ?? '').trim() !== '' && count > +l.contract ? 'Сверх договора: ' + (count - +l.contract) + (week ? ' в неделю' : ' в месяц') : 'Если делаешь больше, чем прописано в договоре, укажи, сколько было по договору'}</small></div>}
    <small>Рынок: {marketLabel}{src && (src[1] ? <> · <a href={src[1]} target="_blank" rel="noreferrer">{src[0]} ↗</a></> : ' · ' + src[0])}</small>
    {cheap && <small className="warn">Рынок платит больше, чем выходит по твоей ставке. Можно поставить свою цену, например {rub(m.min)}.</small>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
