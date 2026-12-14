import React, {useState, useEffect} from 'react';
import {Copy, Check, Printer} from 'lucide-react';
import {manualProposal} from './texts.mjs';

const optionalFields = [
  ["client","Имя клиента","Например, Анна"],
  ["specialist","Твоё имя","Как представиться в КП"],
  ["product","Что продаёт клиент","Например, индивидуальные занятия и абонементы"],
  ["audience","Кому продаёт","Например, женщины, которые хотят начать заниматься с нуля"],
  ["compliment","Почему заинтересовал проект","Например: Мне нравится, как вы показываете работу команды и результаты клиентов."],
  ["observation","Проблемы и точки роста","Каждая мысль с новой строки. Если пусто, тезисы сформируются из услуг."],
  ["approach","Дополнительные идеи для клиента","Конкретная идея к автоматически сформированному предложению."],
  ["benefit","Дополнительные выгоды","Каждая выгода с новой строки. Базовые выгоды уже формируются из услуг."],
  ["experience","Почему стоит работать с тобой","Опыт, специализация, подход. Только реальные сведения."],
  ["metrics","Твои цифры и результаты","Например: 24 заявки за месяц. Каждый показатель с новой строки."],
  ["proof","Кейсы и примеры работ","Проект, задача, решение, результат"],
  ["evidence","Ссылки на кейсы и подтверждения","Портфолио, отчёты, отзывы или скриншоты"],
  ["forecast","Экономика проекта (если есть расчёт)","Бюджет, стоимость заявки, конверсия, средний чек и пример выручки. Только свои исходные данные"],
  ["terms","Особые условия","Дополнительные договорённости, если есть"],
  ["next","Следующий шаг","Оставь пустым для приглашения на созвон"]
];
const clean = v => String(v ?? '').trim();
const fieldsList = (fields, onChange, defs) => defs.map(([key, title, placeholder]) => <label className="kp-field" key={key}>{title}{['client','specialist','project','price','platforms','goal'].includes(key) ? <input value={fields[key] || ''} placeholder={placeholder} onChange={e => onChange({...fields,[key]:e.target.value})} /> : <textarea rows={2} value={fields[key] || ''} placeholder={placeholder} onChange={e => onChange({...fields,[key]:e.target.value})} />}</label>);

export function ProposalEditor({fields, onChange, generate, print, manual=false}) {
  const [status, setStatus] = useState('');
  const generated = generate(fields);
  const custom = typeof fields.customDraft === 'string';
  const draft = custom ? fields.customDraft : generated;
  async function copy() {
    try { await navigator.clipboard.writeText(draft); setStatus('Скопировано'); }
    catch { const el=document.getElementById('kp-preview'); el.focus(); el.select(); try {setStatus(document.execCommand('copy') ? 'Скопировано' : 'Текст выделен');} catch {setStatus('Текст выделен');} }
  }
  return <>
    <section className="paper kp-settings">
      <h3>Персонализация КП</h3>
      <p>{manual ? "Дополни основные данные, чтобы сформировать клиентское предложение." : "КП уже собрано по выбранным услугам: тезисы, идея, выгоды и стоимость. Добавь конкретику о клиенте, свои кейсы и цифры. Пиши готовыми фразами: они войдут в текст без выдуманных фактов."}</p>
      <div className="grid kp-fields">{fieldsList(fields,onChange,optionalFields)}</div>
    </section>
    <section className="paper kp-output">
      <div className="row kp-output-head"><div><small>{manual ? 'Самостоятельное КП' : 'Данные из расчёта'}</small><h3>Готовое предложение</h3></div><span className="kp-status">{custom ? 'Ручная редакция' : 'Автоматически'}</span></div>
      {custom && <p className="tip">Ты редактируешь готовый текст. При изменении исходных данных нажми «Обновить из данных», чтобы пересобрать его; ручная редакция будет заменена.</p>}
      <textarea id="kp-preview" aria-label="Текст коммерческого предложения" rows={18} value={draft} onChange={e => {setStatus('');onChange({...fields,customDraft:e.target.value})}} />
      <div className="row"><button className="primary" disabled={!clean(draft)} onClick={copy}>{status ? <Check/> : <Copy/>}{status || 'Скопировать КП'}</button>{print && <button className="chip" disabled={!clean(draft)} onClick={()=>print(draft)}><Printer/>Сохранить PDF</button>}{custom && <button className="chip" onClick={()=>{if(window.confirm('Заменить ручную редакцию предложением из текущих данных?')){const {customDraft,...rest}=fields;onChange(rest);setStatus('')}}}>Обновить из данных</button>}</div>
    </section>
  </>
}
const MANUAL_KEY = 'smm:proposal:1';
export function ManualProposal({print}) {
  const [fields, setFields] = useState(()=>{try{return {...{address:'vy',pay:'full'},...JSON.parse(localStorage.getItem(MANUAL_KEY)||'{}')}}catch{return {address:'vy',pay:'full'}}});
  useEffect(()=>{try{localStorage.setItem(MANUAL_KEY,JSON.stringify(fields))}catch{}},[fields]);
  return <>
    <h1>Создать КП с нуля</h1><p>Если цена и услуги уже согласованы, не нужно проходить калькулятор повторно.</p>
    <section className="paper kp-settings"><h3>Основные данные</h3>
      <div className="grid kp-fields">{fieldsList(fields,setFields,[['project','Название проекта','Например, студия йоги'],['goal','Задача клиента','Увеличить число обращений'],['platforms','Площадки','ВКонтакте, Telegram'],['price','Стоимость и период','45 000 ₽ в месяц'],['work','Этапы, услуги и объём','Что делаем, сколько единиц, что клиент получит']])}</div>
      <div className="row"><span>Обращение:</span>{[['vy','На «вы»'],['ty','На «ты»']].map(([v,t])=><button key={v} className="chip" aria-pressed={fields.address===v} onClick={()=>setFields({...fields,address:v})}>{t}</button>)}</div>
    </section>
    <ProposalEditor fields={fields} onChange={setFields} generate={manualProposal} print={print} manual />
  </>
}
