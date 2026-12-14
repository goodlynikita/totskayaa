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
// Adapted from GOODLY's marketing and online/offline school proposals.
// Only user-provided facts, cases and forecasts are included.
const servicePitch = {
  "strategy": "разобрать проект и определить, на чём строить продвижение, чтобы не тратить время и бюджет на случайные действия",
  "audit": "разобрать текущие соцсети и выделить то, что стоит усилить в первую очередь",
  "design": "доработать оформление сообщества, чтобы при первом знакомстве человек понимал, чем занимается проект и куда обратиться",
  "lead": "создать полезный материал, через который аудитория сможет познакомиться с продуктом",
  "plan": "собрать темы и форматы контента вокруг задач проекта",
  "copy": "подготовить текст, который понятно раскрывает ценность продукта и отвечает на вопросы потенциальных клиентов",
  "postdesign": "оформить публикации так, чтобы главная мысль считывалась с первого взгляда",
  "carousel": "раскрыть тему через последовательность слайдов, от первого экрана до вывода",
  "storytext": "подготовить истории, которые через конкретные ситуации раскрывают экспертность и ценность продукта",
  "stories": "оформить серии сторис с последовательной подачей выбранных смыслов",
  "adapt": "адаптировать материалы под форматы каждой площадки",
  "script": "подготовить сценарии с идеей, первым кадром и последовательностью сцен",
  "shoot": "отснять материал по согласованным идеям",
  "montage": "собрать готовые ролики из исходников, сохранив основной смысл и динамику",
  "turnkey": "взять на себя производство роликов от сценария до монтажа",
  "photo": "создать собственный фотоконтент, который показывает особенности продукта",
  "target": "настроить и вести рекламу, тестировать объявления и корректировать их на основе данных",
  "promo": "подключить согласованные способы знакомства с новой аудиторией через блогеров и коллаборации",
  "bot": "собрать маршрут в боте, чтобы заинтересованный человек мог получить информацию и перейти к следующему действию без ручной переписки на каждом шаге",
  "moder": "взять на себя комментарии и обработку обращений",
  "report": "регулярно разбирать показатели и обсуждать, какие действия стоит продолжать, а какие менять"
};
const offerLinks = [
  {
    "ids": [
      "target",
      "bot"
    ],
    "problem": "Сам по себе рекламный трафик ещё не решает задачу продаж: важно, куда приходит человек после первого касания и что происходит дальше.",
    "offer": "Предлагаю объединить рекламу и чат-бота в одну связку. С рекламы будем привлекать аудиторию, а внутри бота знакомить её с предложением и вести к согласованному целевому действию.",
    "benefit": "Работа с аудиторией не будет заканчиваться на рекламном объявлении: появится следующий шаг после первого касания."
  },
  {
    "ids": [
      "lead",
      "bot"
    ],
    "problem": "Не каждый человек готов купить сразу после знакомства с продуктом. Если не дать ему повод продолжить общение, часть интереса может потеряться.",
    "offer": "Предлагаю сделать связку из полезного материала и бота: сначала дать человеку ценность, затем познакомить его с продуктом через заранее подготовленный сценарий.",
    "benefit": "Часть общения с заинтересованными людьми можно перенести из ручной переписки в автоматический сценарий."
  },
  {
    "ids": [
      "plan",
      "copy"
    ],
    "problem": "Регулярные публикации сами по себе не объясняют, почему человеку стоит выбрать именно этот продукт. Важна связь между темами контента, потребностями аудитории и предложением.",
    "offer": "Предлагаю выстроить контент вокруг задач бизнеса: заранее определить темы, которые раскрывают продукт, помогают разобраться в его ценности и отвечают на вопросы потенциальных клиентов, затем подготовить сами публикации.",
    "benefit": "Контент будет связан с продуктом и задачей бизнеса, а не сводиться к постингу ради количества."
  },
  {
    "ids": [
      "script",
      "montage"
    ],
    "problem": "У красивого ролика может не быть ясной идеи. Поэтому важно продумывать смысл ещё до монтажа.",
    "offer": "Предлагаю связать сценарии и монтаж: сначала определить идею и последовательность кадров, затем собрать ролики, в которых эта мысль будет понятна зрителю.",
    "benefit": "Видео будут строиться вокруг конкретных смыслов, а не только визуального оформления."
  },
  {
    "ids": [
      "strategy",
      "report"
    ],
    "problem": "Без понимания, зачем выполняется каждое действие, сложно оценивать продвижение и выбирать, что масштабировать.",
    "offer": "Предлагаю связать стратегию с регулярной аналитикой. Сначала определим приоритеты, а затем будем возвращаться к ним на основе фактических показателей.",
    "benefit": "Решения о дальнейшем продвижении можно будет обсуждать на основе данных, а не впечатлений."
  }
];

function sentence(v){const s=clean(v);return s?s+(/[.!?…]$/.test(s)?'':'.'):'';}

function lineScope(l){
 const s=describe(l);
 return s+(l.once?' (разово)':l.s.unit==='мес'||/на месяц|в месяц/.test(s)?'':' в месяц');
}

function formatPrice(t){return t.hasOnce&&t.monthly===0?rub(t.total)+' за весь объём работ':priceText(t);}

function formatScope(lines){
 return groups.flatMap(([id,title])=>{
  const ls=lines.filter(l=>l.s.group===id);if(!ls.length)return [];
  return [title+':\n'+bullets(ls.map(l=>{
   const parts=l.s.id==='strategy'?strategyParts.filter(([k])=>l.parts?.[k]).map(([,t])=>t):[];
   return lineScope(l)+(parts.length?' ('+parts.join('; ')+')':'');
  }))];
 }).join('\n\n');
}

function matchLinks(lines,inside){
 const ids=new Set(lines.map(l=>l.s.id));if(inside)ids.add('strategy');
 const matches=[],used=new Set();
 for(const c of offerLinks)if(c.ids.every(id=>ids.has(id))&&c.ids.every(id=>!used.has(id))){matches.push(c);c.ids.forEach(id=>used.add(id));}
 return {matches,used,ids};
}

function businessIdea(lines,inside,compact,ty){
 const {matches,used,ids}=matchLinks(lines,inside);
 const remaining=[...ids].filter(id=>!used.has(id)&&servicePitch[id]).map(id=>servicePitch[id]);
 const idea=matches.map(c=>c.offer);
 if(remaining.length)idea.push((idea.length?'Также предлагаю ':'Предлагаю ')+remaining.join('; ')+'.');
 let benefit=matches.map(c=>c.benefit);
 if(!compact){
  if(ids.has('turnkey'))benefit.push('Не нужно отдельно координировать сценарии, съёмку и монтаж: весь цикл производства роликов будет в одних руках.');
  if(ids.has('target')&&!used.has('target'))benefit.push('Можно проверять рекламные гипотезы на данных и направлять бюджет туда, где есть отклик аудитории.');
  if(ids.has('moder'))benefit.push('Обращения не придётся полностью обрабатывать самостоятельно: эту часть работы беру на себя.');
  if(ids.has('report')&&!used.has('report'))benefit.push('По отчёту будет видно, какие действия выполнены и как меняются показатели.');
 }
 return {problem:compact?'':matches.map(c=>c.problem).join('\n\n'),idea:idea.join('\n\n'),benefit:bullets(benefit)};
}

function paymentTerms(fields,pay,once){
 const payment=pay==='half'?(once?'50% до начала работы, 50% после выполнения':'50% до начала месяца, 50% в середине месяца'):(once?'100% предоплата':'100% предоплата за месяц');
 return 'Оплата: '+payment+'.'+(clean(fields.terms)?'\n'+clean(fields.terms):'');
}

export function renderProposal({project,goal,platforms,mode,current,price,work,packages,strategy,fields={},address='vy',pay='full',extra='',autoApproach='',autoBenefit='',autoProblem='',compact=false,once=false}){
 const ty=address==='ty',growth=mode==='growth',who=clean(fields.client),specialist=clean(fields.specialist),name=clean(project);
 const out=[who?who+(ty?', привет!':', добрый день!'):(ty?'Привет!':'Добрый день!')];
 if(growth)out.push('Хочу обсудить нашу дальнейшую работу'+(name?' над проектом «'+name+'»':'')+' и актуализировать условия.');
 else{
  if(specialist)out.push('Меня зовут '+specialist+'.');
  if(!compact)out.push(ty?'Опишу, какую вижу идею для '+(name?'проекта «'+name+'»':'твоего проекта')+'. Если откликнется, обсудим детали лично)':'Опишу, какую вижу идею для '+(name?'проекта «'+name+'»':'вашего проекта')+'. Если откликнется, обсудим детали лично)');
 }
 if(clean(fields.compliment))out.push(clean(fields.compliment));
 const observation=clean(fields.observation);
 if(observation)out.push(observation);
 if(!growth&&!compact&&!observation&&autoProblem)out.push(autoProblem);
 if(clean(goal))out.push('Основная задача: '+sentence(goal));
 if(extra)out.push(extra);
 const approach=clean(fields.approach)||autoApproach;
 if(approach)out.push((compact?'':growth?'Что предлагаю изменить:\n\n':'Что я предлагаю:\n\n')+approach);
 const p=clean(platforms);if(p)out.push('Площадки: '+sentence(p));
 const cases=[clean(fields.proof),clean(fields.evidence)].filter(Boolean);
 if(cases.length)out.push('Вот несколько примеров моей работы:\n\n'+cases.join('\n\n'));
 const benefit=clean(fields.benefit)||(!compact?autoBenefit:'');
 if(benefit)out.push('В чем выгода:\n\n'+benefit);
 const experience=[clean(fields.experience),clean(fields.metrics)?'Результаты в цифрах:\n'+clean(fields.metrics):''].filter(Boolean);
 if(experience.length)out.push((growth?'Опыт и результаты:':'Почему предлагаю поработать вместе:')+'\n\n'+experience.join('\n\n'));
 if(clean(fields.forecast))out.push('Как может выглядеть экономика проекта:\n\n'+clean(fields.forecast)+'\n\nЭто пример расчёта на заданных предположениях, не гарантия результата.');
 if(work)out.push((compact?'В стоимость входит:\n':growth?'Что входит в обновлённый пакет:\n\n':packages?'Состав оптимального пакета:\n\n':'Что именно беру на себя:\n\n')+work);
 if(strategy)out.push(strategy);
 if(growth&&current>0)out.push('Сейчас стоимость нашей работы составляет '+rub(current)+' в месяц.');
 if(packages)out.push('Варианты сотрудничества:\n\n'+packages);
 else if(price)out.push((growth?'Предлагаю согласовать новый чек: ':'Стоимость: ')+price+'.');
 out.push(paymentTerms(fields,pay,once));
 out.push(clean(fields.next)||(growth?(ty?'Давай согласуем объём и дату перехода на новые условия.':'Предлагаю согласовать объём и дату перехода на новые условия.'):(compact?(ty?'Если подходит, давай согласуем задачу и сроки.':'Если подходит, предлагаю согласовать задачу и сроки.'):(ty?'Если актуально, давай созвонимся, обсудим идеи и определим дату старта.':'Если актуально, предлагаю созвониться, обсудить идеи и определить дату старта.'))));
 return out.filter(Boolean).join('\n\n');
}

export function proposal(p,r,kp){
 const tiers=tierPrices(r,kp.tiers||{}),selected=tiers[1],ty=kp.address==='ty';
 const compact=r.lines.length===1&&!r.inside&&!kp.three;
 let strategy='';
 if(r.inside){
  const d=r.inside.days;
  strategy='Стратегия входит в первый месяц при работе от '+months(r.inside.minMonths)+'. Срок подготовки: '+d+' '+pl(d,['день','дня','дней'])+'. Если сотрудничество завершится раньше, стратегия оплачивается отдельно: '+rub(r.inside.price)+'.';
  const parts=strategyParts.filter(([k])=>r.inside.line.parts?.[k]).map(([,t])=>lower(t));if(parts.length)strategy+='\nВ стратегию входит:\n'+bullets(parts);
 }
 const packages=kp.three?tiers.flatMap((t,i)=>t.items.length?[names[i]+(i===1?' (рекомендую)':'')+' · '+formatPrice(t)+'\n'+bullets(t.items.map(lineScope))]:[]).join('\n\n'):'';
 const extraLines=p.mode==='growth'?r.lines.filter(l=>l.extra>0):[];
 const extra=extraLines.length?'Фактический объём работы уже отличается от первоначальных договорённостей:\n'+bullets(extraLines.map(l=>describe({...l,count:Math.min(l.extra,l.count)})+' сверх согласованного объёма')):'';
 const content=businessIdea(r.lines,r.inside,compact,ty);
 const work=compact?lineScope(r.lines[0]):formatScope(r.lines);
 return renderProposal({project:p.niche,goal:p.goalText,platforms:(p.platforms||[]).join(', '),mode:p.mode,current:r.fee,price:formatPrice(selected),work,packages,strategy,fields:kp.details||{},address:kp.address,pay:kp.pay,extra,autoApproach:content.idea,autoBenefit:content.benefit,autoProblem:content.problem,compact,once:r.hasOnce&&r.monthly===0});
}

export function manualProposal(fields){return renderProposal({project:fields.project,goal:fields.goal,platforms:fields.platforms,mode:fields.mode,current:Number(fields.current)||0,price:clean(fields.price),work:clean(fields.work),fields,address:fields.address,pay:fields.pay});}
