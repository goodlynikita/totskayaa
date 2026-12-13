import {catalog,initial} from './catalog.mjs'
import {amount,quote} from './pricing.mjs'
import {rub,dialogue} from './scripts.mjs'
export const blank=mode=>({...initial,mode,id:crypto.randomUUID(),niche:'',goalText:'',platforms:[],offer:'',items:[]})
export const title=r=>catalog[r.id][1]===null?r.name.trim():catalog[r.id][0]
export function calculate(p){
 const growth=p.mode==='growth',fee=amount(p.fee,1e9), costs=amount(p.costs||0,1e9), tax=amount(p.tax||0,99,true)
 const lines=p.items.map(r=>({...r,title:title(r),count:amount(r.count,10000),unit:amount(r.unit,1e8)}))
 const market=lines.reduce((a,l)=>a+l.unit*l.count,0)
 const extra=lines.reduce((a,l)=>a+(l.extra||0)*l.unit,0)
 const q=quote({...p,fee:p.fee||'0',tax:p.tax||'0',capacity:p.capacity||'160',overhead:p.overhead||'0'})
 const hours=lines.length&&lines.every(l=>amount(l.time,744,true)>0)?q.hours:0
 const price=p.offer===''?Math.max(growth?fee:0,market):amount(p.offer,1e9)
 const net=v=>v*(1-tax/100)-costs
 let error=''
 if(growth&&!fee) error='Укажи текущий ежемесячный чек.'
 else if(!lines.length)error='Выбери хотя бы одну услугу.'
 else if(lines.some(l=>!l.count||!l.unit||!l.title||l.extra>l.count))error='Проверь названия, количество и цену каждой услуги.'
 else if(lines.some(l=>l.id===4)&&lines.some(l=>l.id===5)&&!p.separate)error='Подтверди, что монтаж относится к другим роликам.'
 else if(costs===null||tax===null||lines.some(l=>l.time&&!amount(l.time,744,true))||hours>744)error='Проверь расходы, часы и ставку налога.'
 else if(p.goal&&(!hours||q.minimum===undefined))error='Для расчёта цели нужны часы по всем услугам и достаточное рабочее время.'
 else if(!price||price>1e9)error='Укажи итоговую цену от 1 до 1 000 000 000 ₽.'
 return {market,extra,fee,price,lines,hours,actual:hours?net(fee)/hours:null,rate:hours?net(price)/hours:null,net:net(price),error,q}
}
export function proposal(p,r){
 const {lines,price,fee,extra}=r
 const scope=lines.map(l=>l.title+' × '+l.count).join(', ')
 const channels=p.platforms.length?p.platforms.join(', '):'согласованные площадки'
 const task=p.goalText.trim()||'системно вести соцсети'
 const objective='Задача — '+task+'. Площадки — '+channels+'.'
 const value=lines.some(l=>l.id===8)?'В отчёте покажу, какие публикации работают и что стоит изменить в следующем месяце.':lines.some(l=>[1,2,3,4,5,6].includes(l.id))?'У вас будет готовый контент для регулярных публикаций и единый порядок согласования.':'По каждому этапу заранее договоримся о результате, сроке и критериях приёмки.'
 const next='Давай обсудим, что осталось непонятным по объёму работы, цене или срокам, и совместно примем решение, идём ли мы вместе дальше или нет?'
 const money=rub(price)+' в месяц'
 const details=lines.map(l=>'• '+l.title+' × '+l.count).join('\n')
 const kp=['Предложение по SMM'+(p.niche?' · '+p.niche:''),objective,value,'Объём на месяц\n'+details,'Стоимость — '+money+'.','С моей стороны — работы из списка и согласование результата. С вашей — исходные материалы и обратная связь в согласованные сроки. Рекламный бюджет и задачи вне списка обсуждаем отдельно до начала работ.',next].join('\n\n')
 const add=lines.filter(l=>l.extra).map(l=>l.title+' × '+l.extra).join(', ')
 const base=lines.filter(l=>l.count>l.extra).map(l=>l.title+' × '+(l.count-(l.extra||0))).join(', ')
 const d=lines.length?dialogue(lines,fee,price):[]
 return {scope,objective,value,kp,reason:d[2]?.[2],message:'Смотри, я расскажу, как я вижу стратегию, которую можно применить, чтобы усилить результаты. '+objective+' В работу войдут '+scope+'. '+value+' Стоимость — '+money+'. '+next,
 choices:[
 ['Пересмотреть цену','Смотри, давай сверим, о чём договаривались и что по факту делаем сейчас. Мы работаем за '+rub(fee)+' в месяц. '+(extra?'Сверх договорённостей добавились '+add+'. ':'')+'Предлагаю со следующего месяца закрепить объём ('+scope+') за '+money+'. Обсудим условия на этой неделе?'],
 ['Сократить объём','Можем сохранить '+rub(fee)+' в месяц. '+(add&&base?'Тогда оставим '+base+'. Отдельно будем согласовывать '+add+'.':lines.some(l=>l.count>1)?'Например, сократим количество по позиции «'+lines.find(l=>l.count>1).title+'» до '+Math.ceil(lines.find(l=>l.count>1).count/2)+'. ':'Давайте выберем из списка ('+scope+') только то, что важнее для ближайшей цели.')+' Что точно оставляем?'],
 ['Новый пакет','Предлагаю со следующего месяца перейти на новый пакет. '+objective+' За '+money+' беру на себя '+scope+'. '+value+' Через месяц сверим результат с задачей. Подойдёт такой формат?']
 ]}
}
