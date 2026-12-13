import {lines} from './original.mjs'
import React,{useState} from 'react'
import {Copy,Check,Download} from 'lucide-react'
import {rub} from './scripts.mjs'
export function CopyBox({text,download=false}){
 const [status,set]=useState('')
 async function copy(e){
 const target=e.currentTarget.closest('article').querySelector('p')
 try{await navigator.clipboard.writeText(text);set('Скопировано')}
 catch{const range=document.createRange();range.selectNodeContents(target);const s=window.getSelection();s.removeAllRanges();s.addRange(range);set(document.execCommand('copy')?'Скопировано':'Текст выделен для копирования')}
 setTimeout(()=>set(''),2300)
 }
 return <article className="reply"><p>{text}</p><div className="row"><button className="chip" onClick={copy}>{status?<Check/>:<Copy/>}{status||'Скопировать'}</button>{download&&<a className="chip" download="Предложение SMM.txt" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(text)}><Download/>Сохранить КП</a>}</div></article>
}
export function Talk({data,calc,open}){
 const [section,pick]=useState(0),[ob,obj]=useState(0),[branch,choose]=useState(null)
 const offer=data?.message||'Предлагаю согласовать главную задачу на месяц, объём и порядок приёмки. Какие материалы у вас уже есть?'
 const price=data?rub(calc.price):'согласованный бюджет'
 const list=[
 ['Первое общение',[lines[3],lines[4]]],
 ['Созвон',[lines[0],lines[1],lines[2]]],
 ['Цена и КП',[offer,data?.kp||'В КП зафиксирую цель, результат каждого этапа, объём за месяц, стоимость и то, что понадобится от вашей команды. Кто ещё будет согласовывать предложение?']],
 ['Возражения',[]],
 ['После созвона',[lines[5],lines[10],lines[11],lines[12]]],
 ['Повышение чека',open?.mode==='growth'?data.choices.map(x=>x[1]):['Давайте сверим первоначальный объём с тем, что делаем сейчас. Я соберу дополнительные задачи за последний месяц, и мы выберем, что включить в постоянный пакет.']]]
 const tree=[
 ['Дорого',lines[9],[
 ['Есть предел','Какой бюджет комфортен? Выберем одну приоритетную задачу и пересчитаем объём. '+(data?'Полный пакет за '+price+' оставим вторым вариантом.':'')],
 ['Нашли дешевле','Сравним количество публикаций, съёмку, правки и аналитику. Какие из этих задач включены в другое предложение?']]],
 ['Надо подумать',lines[6],[
 ['Нужно согласовать','Пришлю короткое КП с объёмом и ответственностью сторон. Кто его посмотрит и на какой день назначим обсуждение?'],
 ['Не уверен в результате','Какую гипотезу важнее проверить первой? Зафиксируем исходные показатели и дату, когда сверим изменения.']]],
 ['А гарантии?',lines[7],[
 ['Важны продажи','На продажи влияют ещё продукт и обработка заявок. Давайте отдельно измерим обращения из контента и переход из обращения в оплату.'],
 ['Нужен контроль','Предлагаю согласовать календарь, сроки сдачи и короткую еженедельную сверку. Кто будет принимать работу?']]],
 ['Сейчас не время',lines[8],[
 ['Нет ресурсов','Сколько времени вы готовы уделять согласованию? Подберём формат, в котором материалы можно утверждать одной подборкой.'],
 ['Другие приоритеты','Какое событие будет сигналом вернуться к продвижению? Договоримся о дате и не будем торопить решение.']]]
 ]
 const [,q,answers]=tree[ob]
 return <div className="talk"><aside>{list.map(([t],i)=><button className="chip" key={t} aria-pressed={section===i} onClick={()=>{pick(i);choose(null)}}>{t}</button>)}</aside><section><h2>{list[section][0]}</h2>
 {section===3?<><div className="row">{tree.map(([t],i)=><button key={t} className="chip" aria-pressed={i===ob} onClick={()=>{obj(i);choose(null)}}>{t}</button>)}</div><h3>Уточни</h3><CopyBox key={q} text={q}/><h3>Что ответил клиент?</h3><div className="row">{answers.map(([a],i)=><button className="chip" key={a} aria-pressed={branch===i} onClick={()=>choose(i)}>{a}</button>)}</div>{branch!==null&&<><h3>Твоя реплика</h3><CopyBox key={answers[branch][1]} text={answers[branch][1]}/></>}</>:list[section][1].map((s,i)=><CopyBox key={s} text={s} download={s===data?.kp}/>)}</section></div>
}
