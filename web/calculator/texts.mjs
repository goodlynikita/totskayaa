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
const serviceValue = {
  "strategy": "Определим направление работы на основе выбранных блоков стратегии, чтобы дальнейшие действия были связаны с задачей бизнеса.",
  "audit": "Найдём сильные стороны и точки роста текущих соцсетей, чтобы понимать, с чего начать.",
  "design": "Сделаем первое знакомство с проектом понятным: кто вы, что предлагаете и как с вами связаться.",
  "lead": "Дадим заинтересованному человеку полезный материал и повод продолжить знакомство с проектом.",
  "plan": "Распределим темы и форматы заранее, чтобы не придумывать контент в последний момент.",
  "copy": "Через тексты будем раскрывать продукт, объяснять его ценность и отвечать на вопросы аудитории.",
  "postdesign": "Сделаем публикации визуально понятными и узнаваемыми.",
  "carousel": "Разложим полезные темы по слайдам, чтобы читателю было проще разобраться в продукте.",
  "storytext": "Через истории будем раскрывать смыслы и экспертность, а не просто перечислять факты.",
  "stories": "Оформим истории так, чтобы они последовательно доносили выбранные смыслы.",
  "adapt": "Адаптируем материалы под особенности площадок вместо механического дублирования.",
  "script": "Подготовим идеи и последовательность кадров, чтобы съёмка не начиналась с чистого листа.",
  "shoot": "Создадим исходный видеоматериал для дальнейшего использования в контенте.",
  "montage": "Соберём из исходников готовые ролики с понятной мыслью и ритмом подачи.",
  "turnkey": "Возьмём на себя полный цикл создания коротких видео: от идеи до готового ролика.",
  "photo": "Подготовим собственные фотографии для визуальной коммуникации проекта.",
  "target": "Проверим, какие рекламные объявления привлекают целевую аудиторию. Бюджет на трафик согласуем отдельно.",
  "promo": "Будем знакомить с проектом новую аудиторию через выбранные способы продвижения.",
  "bot": "Выстроим следующий шаг после знакомства с проектом, чтобы не сопровождать каждое обращение вручную.",
  "moder": "Возьмём на себя работу с комментариями и заявками в рамках выбранного объёма.",
  "report": "Будем смотреть на показатели и обсуждать, какие действия продолжать, а какие менять."
};

function sentence(v){const s=clean(v);return s?s+(/[.!?…]$/.test(s)?'':'.'):'';}

function stages(lines){
 return groups.flatMap(([id,title])=>{
   const chosen=lines.filter(l=>l.s.group===id);
   if(!chosen.length)return [];
   return [title+'\n'+chosen.map(l=>{
     const text=describe(l)+(l.once?' (разово)':'');
     const parts=l.s.id==='strategy'?strategyParts.filter(([k])=>l.parts?.[k]).map(([,t])=>t):[];
     return '• '+text+(parts.length?'\n  '+parts.join('; ')+'.':'')+(serviceValue[l.s.id]?'\n  '+serviceValue[l.s.id]:'');
   }).join('\n\n')];
 }).join('\n\n');
}

function ideas(lines,inside){
 const ids=new Set(lines.map(l=>l.s.id));if(inside)ids.add('strategy');
 const has=(...xs)=>xs.some(x=>ids.has(x)), a=[];
 if(has('strategy'))a.push('определить стратегию продвижения');
 else if(has('audit'))a.push('начать с разбора текущих соцсетей');
 else if(has('design'))a.push('доработать оформление сообщества');
 if(has('plan','copy','postdesign','carousel','storytext','stories','adapt'))a.push('выстроить работу с контентом');
 if(has('script','shoot','montage','turnkey','photo'))a.push('наладить производство визуальных материалов');
 if(has('target','promo'))a.push('подключить выбранные каналы продвижения');
 if(has('lead','bot'))a.push('продумать следующий шаг для заинтересованной аудитории');
 if(has('moder'))a.push('взять на себя обработку обращений');
 if(has('report'))a.push('регулярно разбирать показатели');
 return a.length?'Предлагаю '+(a.length===1?a[0]:a.slice(0,-1).join(', ')+' и '+a.at(-1))+'.':'Предлагаю взять на себя задачи, описанные ниже.';
}

function advantages(lines,inside,ty){
 const ids=new Set(lines.map(l=>l.s.id));if(inside)ids.add('strategy');
 const has=(...xs)=>xs.some(x=>ids.has(x));const you=ty?'тебе':'вам';
 return bullets([
  has('strategy','audit')&&(has('strategy')?'Понимание приоритетов. Будет ясно, куда направлять усилия и почему.':'Понятные точки роста. Будет проще выбрать, что в соцсетях доработать первым.'),
  has('design','postdesign','carousel','stories','photo')&&'Узнаваемость. Визуальные материалы помогают последовательно показывать продукт и его ценность.',
  has('plan','copy','storytext','adapt','script','shoot','montage','turnkey')&&('Больше времени на бизнес. '+you[0].toUpperCase()+you.slice(1)+' не придётся самостоятельно закрывать перечисленные задачи по контенту.'),
  has('target','promo')&&'Новые точки контакта. Продвижение не ограничивается людьми, которые уже знают проект.',
  has('bot','lead')&&'Понятный путь клиента. После первого знакомства с проектом у человека будет следующий шаг.',
  has('moder')&&'Внимание к обращениям. За обработку заявок в рамках пакета будет отвечать конкретный человек.',
  has('report')&&'Прозрачность. Дальнейшие решения можно обсуждать на основе показателей, а не впечатлений.',
  'Предсказуемый объём и стоимость: понятно, за что именно идёт оплата.'
 ]);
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

export function renderProposal({project,goal,platforms,mode,current,price,work,packages,strategy,fields={},address='vy',pay='full',extra='',autoApproach='',autoBenefit=''}){
 const ty=address==='ty',growth=mode==='growth',who=clean(fields.client),specialist=clean(fields.specialist);
 const out=[who?who+(ty?', привет!':', добрый день!'):(ty?'Привет!':'Добрый день!')];
 if(growth){
  out.push('Хочу обсудить нашу дальнейшую работу'+(clean(project)?' над проектом «'+clean(project)+'»':'')+'. Предлагаю зафиксировать фактический объём задач и согласовать условия на следующий период.');
 }else{
  out.push((specialist?'Меня зовут '+specialist+'. ':'')+'Хочу поделиться своим видением продвижения'+(clean(project)?' проекта «'+clean(project)+'»':'')+' и предложить конкретный формат сотрудничества.');
 }
 if(clean(fields.compliment))out.push(clean(fields.compliment));
 const ctx=[clean(fields.observation),clean(goal)?'Главная задача, на которую предлагаю ориентироваться: '+sentence(goal):'',extra].filter(Boolean);
 if(ctx.length)out.push(ctx.join('\n\n'));
 const idea=[clean(fields.approach)||autoApproach,clean(platforms)?'Площадки: '+sentence(platforms):''].filter(Boolean);
 if(idea.length)out.push((growth?'Что предлагаю изменить':'Что я предлагаю')+'\n\n'+idea.join('\n\n'));
 if(work)out.push((growth?'Что будет входить в обновлённый пакет':packages?'Как будет строиться работа (оптимальный пакет)':'Как будет строиться работа')+'\n\n'+work);
 if(strategy)out.push(strategy);
 const benefit=clean(fields.benefit)||autoBenefit;
 if(benefit)out.push('В чём выгода сотрудничества\n\n'+benefit);
 const proof=[clean(fields.experience),clean(fields.metrics)?'Результаты в цифрах:\n'+clean(fields.metrics):'',clean(fields.proof)?'Примеры работ и кейсы:\n'+clean(fields.proof):'',clean(fields.evidence)?'Подтверждения и ссылки:\n'+clean(fields.evidence):''].filter(Boolean);
 if(proof.length)out.push((growth?'Опыт и результаты':'Почему со мной можно работать')+'\n\n'+proof.join('\n\n'));
 const cost=[growth&&current>0?'Текущая оплата: '+rub(current)+' в месяц.':'',packages||(price?(growth?'Предлагаю согласовать новый чек: ':'Стоимость моей работы: ')+price+'.':'')].filter(Boolean);
 if(cost.length)out.push('Стоимость и условия сотрудничества\n\n'+cost.join('\n\n'));
 out.push(clean(fields.terms)||defaultTerms({pay},ty));
 out.push(clean(fields.next)||(growth?(ty?'Давай обсудим этот формат, согласуем объём и дату перехода на новые условия.':'Предлагаю обсудить этот формат, согласовать объём и дату перехода на новые условия.'):(ty?'Если тебе откликается такой подход, давай созвонимся, обсудим детали и согласуем дату старта.':'Если вам откликается такой подход, предлагаю созвониться, обсудить детали и согласовать дату старта.')));
 return out.filter(Boolean).join('\n\n');
}

export function proposal(p,r,kp){
 const tiers=tierPrices(r,kp.tiers||{}),selected=tiers[1],ty=kp.address==='ty';
 let strategy='';
 if(r.inside){
  const d=r.inside.days;
  strategy='Стратегия входит в первый месяц при работе от '+months(r.inside.minMonths)+'. Срок подготовки: '+d+' '+pl(d,['день','дня','дней'])+'. Если сотрудничество завершится раньше, стратегия оплачивается отдельно: '+rub(r.inside.price)+'.';
  const parts=strategyParts.filter(([k])=>r.inside.line.parts?.[k]).map(([,t])=>lower(t));
  if(parts.length)strategy+='\nВ стратегию входит:\n'+bullets(parts);
 }
 const packages=kp.three?tiers.flatMap((t,i)=>t.items.length?[names[i]+(i===1?' (советую)':'')+' · '+priceText(t)+'\n'+bullets(t.items.map(l=>describe(l)+(l.once?' (разово)':'')))]:[]).join('\n\n'):'';
 const extraLines=p.mode==='growth'?r.lines.filter(l=>l.extra>0):[];
 const extra=extraLines.length?'Сейчас часть работы выходит за первоначальный объём. Например:\n'+bullets(extraLines.map(l=>describe({...l,count:Math.min(l.extra,l.count)})+' сверх согласованного объёма')):'';
 return renderProposal({project:p.niche,goal:p.goalText,platforms:(p.platforms||[]).join(', '),mode:p.mode,current:r.fee,price:priceText(selected),work:stages(r.lines),packages,strategy,fields:kp.details||{},address:kp.address,pay:kp.pay,extra,autoApproach:ideas(r.lines,r.inside),autoBenefit:advantages(r.lines,r.inside,ty)});
}

export function manualProposal(fields){
 return renderProposal({project:fields.project,goal:fields.goal,platforms:fields.platforms,mode:fields.mode,current:Number(fields.current)||0,price:clean(fields.price),work:clean(fields.work),fields,address:fields.address,pay:fields.pay});
}
