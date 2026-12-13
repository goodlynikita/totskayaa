import '@fontsource-variable/manrope'
import './theme.css'
import './desk.css'
import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowUpRight,ArrowLeft,ArrowRight,Plus,Minus,Layers,TrendingUp,MessagesSquare,History,Copy,Check,X} from 'lucide-react'
import {catalog,line,example} from './catalog.mjs'
import {rub,number} from './scripts.mjs'
import {blank,title,calculate,proposal} from './project.mjs'
import {Talk,CopyBox} from './talk.jsx'
const key='smm:projects:2'
function restore(){
 try{
 const saved=JSON.parse(localStorage.getItem(key))
 if(saved?.projects?.length)return saved
 const old=JSON.parse(localStorage.getItem('smm:package:1'))
 if(old?.items?.length){const imported={...blank('growth'),...old};return {projects:[imported],active:imported.id}}
 }catch{}
 return {projects:[]}
}
const modes=[['new','У меня новый клиент','Собери пакет и отправь предложение',Layers],['growth','Хочу зарабатывать больше','Сравни чек с объёмом работы',TrendingUp],['talk','Шпаргалка по продажам','От первого сообщения до сделки',MessagesSquare]]
function Money({n}){
 const ref=useRef(null),prev=useRef(0)
 useEffect(()=>{let id;const t=performance.now(),from=prev.current
 function tick(now){const x=matchMedia('(prefers-reduced-motion:reduce)').matches?1:Math.min(1,(now-t)/360)
 prev.current=from+(n-from)*(1-(1-x)**3);ref.current.textContent=rub(prev.current);if(x<1)id=requestAnimationFrame(tick)}
 id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id)},[n])
 return <strong ref={ref}/>
}
function App(){
 const [state,set]=useState(restore),[screen,go]=useState('home'),[demo,tryout]=useState(null),[tab,select]=useState(0),[offline,warn]=useState(false),[origin,back]=useState('home')
 const {projects,active}=state
 const p=demo||projects.find(x=>x.id===active)||blank('new')
 const growth=p.mode==='growth',r=calculate(p),doc=!r.error&&proposal(p,r)
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{warn(true)}},[state])
 function move(s){go(s);select(0);window.scrollTo(0,0);if(s==='home'||s==='history')tryout(null)}
 function start(d){tryout(null);set({projects:[d,...projects.filter(x=>x.id!==d.id)],active:d.id});move('brief')}
 function patch(v){const d={...p,...v};if(demo)tryout(d);else set({active:d.id,projects:projects.map(x=>x.id===d.id?d:x)})}
 function items(next){patch({items:next,offer:'',separate:next.some(l=>l.id===4)&&next.some(l=>l.id===5)&&p.separate})}
 function edit(i,v){items(p.items.map((l,j)=>j===i?{...l,...v}:l))}
 function remove(i){items(p.items.filter((_,j)=>i!==j))}
 function field(k,t,h='',numeric=true){return <label>{t}<input value={p[k]} placeholder={h} maxLength={numeric?12:150} inputMode={numeric?'decimal':'text'} onChange={e=>patch({[k]:e.target.value})}/></label>}
 const menu=(to)=>{back(screen);move(to)}
 const next=(s,t,disabled=false)=><button className="primary" disabled={disabled} onClick={()=>move(s)}>{t}<ArrowRight/></button>
 const prev={brief:'home',services:'brief',result:'services',talk:origin,history:'home'}
 const name=d=>d.niche||d.goalText||modes.find(m=>m[0]===d.mode)[1]
 const summary=<div className="sum"><div><small>Пакет на месяц</small><Money n={r.market}/></div>{next('result','К расчёту',!!r.error)}</div>
 const choices=growth?(doc?.choices||[]):[['Сообщение',doc?.message],['Краткое КП',doc?.kp],['Обосновать цену',doc?.reason]]
 return <div className="desk"><header><button onClick={()=>move('home')}>ДОРОГОЙ СММ <i>/</i> <span>Калькулятор</span></button><button className="chip" onClick={()=>move('history')}><History/>Мои проекты · {projects.length}</button></header>
 {offline&&<p role="alert">Браузер не сохраняет историю. Скачай КП перед выходом.</p>}
 <main key={screen} className="enter">
 {screen!=='home'&&<div className="row head"><button onClick={()=>move(prev[screen])}><ArrowLeft/>Назад</button><small>{demo?'Пример · не сохраняется':({brief:'01 / 03',services:'02 / 03',result:'03 / 03',history:'Только в этом браузере',talk:doc?name(p):'Переговоры'})[screen]}</small></div>}
 {screen==='home'&&<><div className="welcome"><small>Рабочее пространство · SMM</small><h1>Что сегодня<br/>обсудим с клиентом?</h1></div>
 <div className="modes">{modes.map(([id,t,desc,Icon],i)=><button key={id} onClick={()=>id==='talk'?menu(id):start(blank(id))}><div className="row"><Icon/><small>0{i+1}</small></div><h2>{t}</h2><span>{desc}</span><ArrowUpRight/></button>)}</div>
 <div className="row foot"><button onClick={()=>{tryout({...blank('growth'),...example,niche:'Студия йоги',goalText:'увеличить запись на пробные занятия',platforms:['ВКонтакте']});move('services')}}>Посмотреть пример <ArrowUpRight/></button>{projects.some(x=>x.id===active)&&<button onClick={()=>start(p)}>Продолжить расчёт <ArrowRight/></button>}</div></>}
 {screen==='history'&&<><h1>Мои проекты</h1>{!projects.length&&<p>Здесь появятся твои расчёты. Они хранятся только на этом устройстве в текущем браузере.</p>}
 {projects.map(d=>{const c=calculate(d);return <div className="paper row" key={d.id}><div><h3>{name(d)}</h3>Позиций в пакете · {d.items.length} / {c.error?'Черновик':rub(c.price)}</div><button className="chip" onClick={()=>start(d)}>Изменить</button>{!c.error&&<button className="chip" onClick={()=>{start(d);move('result')}}>Открыть</button>}<button className="chip" onClick={()=>start({...d,id:crypto.randomUUID(),niche:name(d)+' · копия'})}><Copy/>Дублировать</button><button aria-label="Удалить проект" onClick={()=>{if(confirm('Удалить этот расчёт из истории?'))set({...state,projects:projects.filter(x=>x.id!==d.id)})}}><X/></button></div>})}{next('home','К разделам')}</>}
 {screen==='brief'&&<><h1>{growth?'Какой чек сейчас?':'Расскажи о проекте'}</h1><section className="paper">
 {growth&&field('fee','Оплата за месяц, ₽','30 000')}
 <div className="grid">{field('niche','Ниша или название проекта','Например, студия йоги',false)}{field('goalText','Задача клиента','Увеличить запись на занятия',false)}</div>
 <h3>Площадки</h3><div className="row">{['Instagram','ВКонтакте','Telegram','YouTube','TikTok','Дзен'].map(t=><button key={t} className="chip" aria-pressed={p.platforms.includes(t)} onClick={()=>patch({platforms:p.platforms.includes(t)?p.platforms.filter(v=>v!==t):[...p.platforms,t]})}>{t}</button>)}</div></section>
 {next('services','Выбрать услуги',growth&&r.error.startsWith('Укажи текущий'))}</>}
 {screen==='services'&&<><h1>{growth?'Что ты делаешь за месяц?':'Собери пакет услуг'}</h1>
 <p>Цены за единицу можно менять. В ролик со съёмкой уже входит монтаж. Отдельно считай только другие ролики.{growth?' Отметь, сколько из них делаешь сверх договора.':''}</p>
 <div className="services">{catalog.map(([t,base,source,note],id)=>{
 const matches=p.items.map((l,i)=>l.id===id?i:-1).filter(i=>i>=0)
 return <div className={'service '+(matches.length?'picked':'')} key={id}><button className="pick" aria-pressed={!!matches.length} onClick={()=>matches.length&&base?remove(matches[0]):items([...p.items,line(id)])}><b>{t}</b>{base&&<span>{rub(base)}</span>}{matches.length&&base?<Check/>:<Plus/>}</button>
 {matches.map(i=>{const l=p.items[i];return <div key={i} className="unit">
 {base===null&&<div className="row"><input aria-label="Название услуги" placeholder="Название услуги" value={l.name} onChange={e=>edit(i,{name:e.target.value})}/><button onClick={()=>remove(i)} aria-label="Убрать"><X/></button></div>}
 <div className="row"><div className="counter"><button aria-label={'Уменьшить '+t} onClick={()=>+l.count>1?edit(i,{count:String(+l.count-1),extra:Math.min(+l.count-1,l.extra||0)}):remove(i)}><Minus/></button><input aria-label={'Количество '+t} inputMode="numeric" value={l.count} onChange={e=>edit(i,{count:e.target.value,extra:Math.min(+e.target.value||0,l.extra||0)})}/><button aria-label={'Добавить '+t} onClick={()=>edit(i,{count:String((+l.count||0)+1)})}><Plus/></button></div><label>₽ / шт.<input aria-label={'Цена '+t} inputMode="numeric" value={l.unit} onChange={e=>edit(i,{unit:e.target.value})}/></label></div>
 {growth&&<div className="row"><label className="toggle"><input type="checkbox" checked={!!l.extra} onChange={e=>edit(i,{extra:e.target.checked?+l.count:0})}/>Сверх договора</label>{!!l.extra&&<input type="number" min="0" max={l.count} aria-label="Количество сверх договора" value={l.extra} onChange={e=>edit(i,{extra:Math.max(0,Math.min(+l.count,Math.floor(+e.target.value)))})}/>}</div>}
 {source&&<small><a href={source[1]} target="_blank" rel="noreferrer">{source[0]} ↗</a> · {note}</small>}</div>})}</div>})}</div>
 <details className="paper"><summary>Расходы, часы и цель по доходу · по желанию</summary><div className="grid">{field('costs','Подрядчики и расходы проекта, ₽','0')}{field('tax','Налог с оплаты, %','0')}{p.items.map((l,i)=><label key={i}>{title(l)} · ч на единицу<input inputMode="decimal" placeholder="0,5" value={l.time} onChange={e=>edit(i,{time:e.target.value})}/></label>)}{field('goal','Хочу получать за месяц, ₽')}{field('fixed','Общие расходы в месяц, ₽','0')}{field('capacity','Всего рабочих часов','160')}{field('overhead','Часов на себя и блог','0')}</div></details>
 {p.items.some(l=>l.id===4)&&p.items.some(l=>l.id===5)&&<label className="toggle"><input type="checkbox" checked={!!p.separate} onChange={e=>patch({separate:e.target.checked})}/>Отдельный монтаж посчитан только для других роликов</label>}
 {r.error&&<p role="alert">{r.error}</p>}{summary}</>}
 {screen==='result'&&<><h1>{growth?'Сколько стоит твоя работа?':'Предложение для клиента'}</h1>
 <div className="figures">{[[growth?'Сейчас':'Услуг',growth?rub(r.fee):r.lines.length],['Ориентир',rub(r.market)],[growth?'Возможная прибавка':'После расходов и налога',growth?rub(Math.max(0,r.market-r.fee)):r.error?'—':rub(r.net)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
 {growth&&<div className="bars">{[['Чек',r.fee],['Ориентир',r.market]].map(([t,v])=><div key={t}>{t}<div style={{width:v/Math.max(r.fee,r.market)*100+'%'}}/></div>)}</div>}
 <p>Ориентир по выбранным расценкам, без гарантии дохода.{r.extra>0?' Включая дополнительные задачи на '+rub(r.extra)+'.':''}</p>
 <div className="paper"><div className="row">{field('offer',growth?'Новый чек, ₽':'Цена для клиента, ₽',rub(Math.max(r.market,growth?r.fee:0)))}{!r.error&&<Money n={r.price}/>}</div>
 {r.error?<p role="alert">{r.error}</p>:<>{!!r.hours&&<p>{number(r.hours)} ч · {growth?'Сейчас '+rub(r.actual)+'/ч · ':''}По предложению {rub(r.rate)}/ч</p>}{r.q.minimum!==undefined&&<p>Для цели нужно {rub(r.q.target)}/ч. Минимальный чек {rub(r.q.minimum)}. <button onClick={()=>patch({offer:String(r.q.minimum)})}>Подставить ↗</button></p>}{r.price<r.fee&&<p>Предложение ниже текущей оплаты.</p>}</>}
 <details><summary>Состав пакета</summary>{r.lines.map((l,i)=><p key={i}>{l.title} × {l.count} · {rub(l.count*l.unit)}</p>)}</details></div>
 {doc&&<><h2>{growth?'Как обсудить изменения':'Что отправить клиенту'}</h2><div className="row">{choices.map(([t],i)=><button key={t} className="chip" aria-pressed={i===tab} onClick={()=>select(i)}>{t}</button>)}</div><CopyBox key={choices[tab][1]} text={choices[tab][1]} download={!growth&&tab===1}/><button className="primary" onClick={()=>menu('talk')}>Шпаргалка по продажам <ArrowRight/></button></>}</>}
 {screen==='talk'&&<><h1>Шпаргалка по продажам</h1><p>{doc?'Реплики для проекта «'+name(p)+'» · '+rub(r.price):'Выбери этап разговора. После расчёта в ответах появятся твои услуги и цена.'}</p><Talk data={doc||null} calc={r} open={doc?p:null}/></>}
 </main></div>
}
createRoot(document.getElementById('root')).render(<App/>)
