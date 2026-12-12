import '@fontsource-variable/manrope';
import './theme.css';
import './layout.css';
import React,{useState,useRef,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {quote,amount} from './pricing.mjs';
import {line,initial,example,catalog} from './catalog.mjs';
import {rub,number,dialogue} from './scripts.mjs';

const key='smm:package:1';
const steps=['Проект','Пакет и цель','Разговор'];
const label = row => catalog[row.id][1]===null?row.name.trim():catalog[row.id][0];
function restore(){
  try {
    const d=JSON.parse(localStorage.getItem(key));
    if (d && Array.isArray(d.items) && d.items.every(i=>catalog[i.id] && typeof i.name==='string') &&
        Object.keys(initial).every(k=>k==='items'||typeof d[k]==='string')) return d;
  } catch {}
  return initial;
}

function Conversation({lines,fee,price}){
  const [tab,select]=useState(0);
  const [status,set]=useState('');
  const field=useRef(null);
  const options=dialogue(lines,fee,price);
  const [,question,text]=options[tab];
  useEffect(()=>set(''),[text]);
  async function copy(){
    try{await navigator.clipboard.writeText(text);set('Скопировано')}
    catch{
      const range=document.createRange();
      range.selectNodeContents(field.current);
      const selection=window.getSelection();
      selection.removeAllRanges();selection.addRange(range);
      try {if(document.execCommand('copy')){set('Скопировано');return}} catch{}
      set('Текст выделен. Выбери «Копировать»')
    }
  }
  return <section className="hour-script">
    <div className="hour-script-options" role="group" aria-label="Ситуация">{options.map(([title],i)=>
      <button key={title} aria-pressed={tab===i} onClick={()=>select(i)}>{title}</button>)}</div>
    <div className="hour-dialogue" aria-live="polite">
      <div className="hour-client-message"><span>Клиент</span><p>{question}</p></div>
      <div className="hour-reply"><span>Твой ответ</span><p className="hour-script-text" ref={field}>{text}</p></div>
    </div>
    <div className="hour-script-actions"><button className="hour-primary" onClick={copy}>Скопировать текст</button><span role="status">{status}</span></div>
  </section>;
}
function App(){
  const [own,save]=useState(restore);
  const [demo,setDemo]=useState(null);
  const [step,go]=useState(0);
  const [show,warn]=useState(false);
  const [offer,setOffer]=useState('');
  const [stored,storage]=useState(true);
  const d=demo??own, rows=d.items;
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(own))}catch{storage(false)}},[own]);
  const r=quote(d);
  const price=offer===''?r.suggested:amount(offer,1e9);
  const change=patch=>{(demo?setDemo:save)({...d,...patch});setOffer('')};
  function patch(i,v){change({items:rows.map((row,j)=>i===j?{...row,...v}:row)})}
  function navigate(next){go(next);warn(false);window.scrollTo(0,0);requestAnimationFrame(()=>document.querySelector('h1')?.focus())}
  const complete=r.actual!==null && rows.every(label);
  const valid=step===0 ? complete : !!r.suggested && !!price;
  function advance(){
    if(valid)navigate(step+1);
    else {warn(true);requestAnimationFrame(()=>document.querySelector('[aria-invalid=true], .picker select')?.focus())}
  }
  function field(k,title,unit='₽',hint='',i=-1){
    const id=i<0?k:k+i;
    const value=i<0?d[k]:rows[i][k];
    const err=r.errors[id];
    const bad=!!err && (show || !!value.trim());
    return <div className="hour-input">
      <label htmlFor={id}>{title}</label>
      <div className="hour-field"><input id={id} aria-invalid={bad} aria-describedby={bad?id+'-message':undefined} inputMode={unit==='ч'?'decimal':'numeric'} value={value} placeholder={hint} maxLength={14}
       onChange={e=>i<0?change({[k]:e.target.value}):patch(i,{[k]:e.target.value})} /><span>{unit}</span></div>
      {bad&&<p className="hour-error" id={id+'-message'}>{err==='load'?'Для пакета нужно '+number(r.hours)+' ч. Проверь нагрузку.':err==='capacity'?'Оставь время для клиентов':'Введи от '+number(err[0])+' до '+number(err[1])}</p>}
    </div>
  }
  const addable=catalog.map((c,id)=>({id,title:c[0]})).filter(o=>!rows.some(row=>row.id===o.id)||catalog[o.id][1]===null);
  const total=(title,value,detail)=><div className="stat"><span>{title}</span><strong>{value}</strong><small>{detail}</small></div>;
  return <>
    <header className="hour-header"><div className="hour-shell bar">
      <span className="hour-brand">ДОРОГОЙ СММ <b> / </b> {demo?'Пример':'Калькулятор'}</span>
      <button className="link" onClick={()=>{setDemo(demo?null:example);navigate(0);setOffer('')}}>{demo?'К своим цифрам':'Показать пример'}</button>
    </div></header>
    <main className="hour-shell hour-main">
      <nav>{steps.map((s,i)=><button key={s} aria-current={step===i?'step':undefined} disabled={i>step && (i===1?!complete:!r.suggested||!price||!complete)} onClick={()=>navigate(i)}>0{i+1} <span>{s}</span></button>)}</nav>
      <div key={step} className="stage">
      <div className="hour-heading"><h1 tabIndex="-1">{['Сколько стоит твой час?','Какой чек покрывает цель?','Как озвучить цену?'][step]}</h1>
        <p>{['Возьми один проект за месяц. Добавь услуги и укажи время на каждую единицу, включая правки и общение.','Сверь расценки за единицу и задай цель по всем проектам на месяц.','Выбери ситуацию. В текст попадут только услуги, объём и цена для клиента.'][step]}</p></div>
      {step===0&&<>
        <div className="panel">
          <div className="trio">{field('fee','Текущий чек','₽','30 000')}{field('costs','Расходы на проект','₽','0')}
            <div><label htmlFor="tax">Налог с чека</label><select id="tax" value={d.tax} onChange={e=>change({tax:e.target.value})}>{['0','4','6'].map(t=><option key={t} value={t}>{t}%</option>)}</select></div>
          </div>
          <p className="hint">В расходы включи подрядчиков и другие траты только на этот проект. Общие расходы учтём на следующем шаге.</p>
          <div className="picker"><h2>Услуги за месяц</h2>
            <select aria-label="Добавить услугу" value="" onChange={e=>{if(e.target.value!=='')change({items:[...rows,line(Number(e.target.value))]})}}>
              <option value="" disabled>+ Добавить услугу</option>{addable.map(o=><option key={o.id} value={o.id}>{o.title}</option>)}
            </select></div>
          {!rows.length&&<p className="hint">Например, для восьми постов по полтора часа укажи 8 и 1,5. Для разовой работы поставь 1.</p>}
          {rows.map((row,i)=><fieldset className="task" key={i}>
            <legend className="sr">{label(row)||'Своя услуга'}</legend>
            <div className="task-name">{catalog[row.id][1]===null?<input placeholder="Название услуги" aria-label="Название услуги" aria-invalid={show&&!label(row)} maxLength={60} value={row.name} onChange={e=>patch(i,{name:e.target.value})}/>:label(row)}</div>
            {field('count','Количество','шт.','1',i)}{field('time','Часов на 1 ед.','ч','1,5',i)}
            <b>{number(r.lines[i].hours)} ч</b>
            <button className="remove" aria-label={'Убрать '+label(row)} onClick={()=>change({items:rows.filter((_,j)=>j!==i)})}>×</button>
          </fieldset>)}
          {rows.length>0&&<p className="hint">Не учитывай одну задачу дважды. Для работы по часам добавь свою услугу и укажи общее время.</p>}
        </div>
        <div className="summary" aria-live="polite">{total('Время на проект',number(r.hours)+' ч',rows.length+' поз. в пакете')}{total('Твой час сейчас',r.actual===null?'—':rub(r.actual),'После налога и расходов проекта')}</div>
      </>}
      {step===1&&<>
        <div className="panel">
          <h2>Состав пакета</h2><p className="hint">Цены за единицу можно менять. Это ориентиры из открытых прайсов и примеров смет на 13.12.2026. Для диапазона взята нижняя граница. Условия у исполнителей различаются.</p>
          {rows.map((row,i)=>{
            const [,base,source,note]=catalog[row.id];
            return <fieldset className="rate" key={i}><legend className="sr">{label(row)}</legend>
              <div><strong>{label(row)} × {row.count}</strong><small>{source&&<a target="_blank" rel="noreferrer" href={source[1]}>{source[0]} ↗ </a>}{note}</small>
              {source&&amount(row.unit,1e8)!==base&&<button className="link" onClick={()=>patch(i,{unit:String(base)})}>Вернуть цену источника</button>}</div>
              {field('unit','Цена за единицу','₽','Цена',i)}
              <b>{r.errors['unit'+i]?'—':rub(r.lines[i].sum)}</b></fieldset>
          })}
          <div className="subtotal">Ориентир за пакет <b>{r.reference===null?'—':rub(r.market)}</b></div>
        </div>
        <div className="panel"><h2>Цель на месяц</h2>
          <div className="pairs">{field('goal','Хочу получать на руки','₽','120 000')}{field('fixed','Общие расходы за месяц','₽','0')}{field('capacity','Рабочих часов за месяц','ч','160')}{field('overhead','Из них на себя','ч','0')}</div>
          <p className="hint">Время на себя — блог, обучение, поиск клиентов. Общие расходы — подписки и другие постоянные траты без уже учтённых расходов проекта.</p>
        </div>
        <section className="compare" aria-live="polite"><h2>За одинаковый объём · {number(r.hours)} ч</h2>
          <div className="summary">
            {total('Сейчас',rub(amount(d.fee,1e9)),rub(r.actual)+'/ч')}
            {total('По твоей цели',r.minimum?rub(r.minimum):'—',r.target?rub(r.target)+'/ч':'Заполни цель')}
            {total('Ориентир по услугам',r.reference===null?'—':rub(r.market),r.reference===null?'Заполни цены':rub(r.reference)+'/ч')}
          </div>
          {r.minimum&&<>
            <div className="feature"><span>Предлагаемый чек за месяц</span><strong>{rub(r.suggested)}</strong>
              <b>{rub(r.newRate)}/ч</b>
              <p>{r.gap?'До цели не хватает '+rub(r.gap)+' в чеке. После налога дополнительно '+rub(r.netGap)+' останется тебе за тот же объём.':'Текущий чек уже покрывает цель. Снижать цену не нужно.'}</p>
              <p>{r.market===amount(d.fee,1e9)?'Чек совпадает с ориентиром.':'Текущий чек '+(r.market>amount(d.fee,1e9)?'ниже':'выше')+' ориентира на '+rub(Math.abs(r.market-amount(d.fee,1e9)))+'.'} Это сравнение, а не гарантия заработка.</p>
            </div>
            <details><summary>Как получились эти суммы?</summary><p>Ставка для цели = (желаемый доход + общие расходы) ÷ {number(r.billable)} клиентских часов. Умножаем её на {number(r.hours)} ч, прибавляем расходы проекта и делим на {number(1-Number(d.tax)/100)}. Чек округляем вверх до рубля.</p><p>Для сравнения ставок вычитаем из каждой цены налог и затраты проекта и делим на его часы. В предложении сохраняем большую из двух сумм — текущий чек или чек по цели. Рыночный ориентир считаем отдельно.</p></details>
            <div className="panel offer"><div className="hour-input"><label htmlFor="price">Цена для разговора</label><div className="hour-field"><input id="price" inputMode="numeric" value={offer} placeholder={number(r.suggested)} aria-invalid={!price} onChange={e=>setOffer(e.target.value)}/><span>₽</span></div></div>
              <p className="hint">{!price?'Введи сумму больше нуля':price<r.minimum?'Ниже цели на '+rub(r.minimum-price):'Можно округлить цену или оставить расчётную.'} {offer&&<button className="link" onClick={()=>setOffer('')}>Вернуть расчёт</button>}</p></div>
          </>}
        </section>
      </>}
      {step===2&&<Conversation lines={rows.map(row=>({id:row.id,title:label(row),count:amount(row.count,10000)}))} price={price} fee={amount(d.fee,1e9)}/>}
      {show&&!valid&&<p role="alert">{!rows.length?'Добавь хотя бы одну услугу':r.hours>744?'В месяце не больше 744 часов':'Проверь выделенные поля'}</p>}
      <div className="actions">{step>0&&<button className="link" onClick={()=>navigate(step-1)}>← {step===1?'Изменить услуги':'Изменить цену'}</button>}
        {step<2&&<button className="hour-primary" onClick={advance}>{step===0?'Сравнить с рынком':'Что сказать клиенту'} →</button>}</div>
      </div>
      <footer>{demo?'Учебный пример. Твои данные сохранены отдельно.':stored?'Расчёт хранится только в этом браузере.':'Расчёт доступен до закрытия файла.'} {!demo&&<button className="link" onClick={()=>{if(confirm('Очистить расчёт и начать заново?')){save(initial);setOffer('');navigate(0)}}}>Очистить</button>}</footer>
    </main>
  </>
}
createRoot(document.getElementById('root')).render(<App/>);
