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
// GOODLY marketing proposal base: 13b7a3beaeb7809e924ac311f9dcd85c, 1637a3beaeb78019bd6ffef79c4f002e.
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
const proposalProfiles = [
  [
    [
      "target",
      "bot"
    ],
    true,
    "Разовый запуск одного канала привлечения клиентов сам по себе не создаёт систему продаж. Важно не просто привести человека, а продумать, что будет происходить после первого касания.",
    "объединить каналы трафика и воронку продаж: через рекламу привлекать новую аудиторию, а внутри чат-бота знакомить её с продуктом и вести к следующему целевому действию",
    "Простота масштабирования: появится связка, которую можно тестировать и дорабатывать, а не каждый раз начинать с нуля"
  ],
  [
    [
      "lead",
      "bot"
    ],
    true,
    "Не все готовы покупать при первом знакомстве с продуктом. Если не дать человеку повод продолжить общение, часть интереса может потеряться.",
    "связать полезный материал с чат-ботом: сначала познакомить аудиторию с экспертностью, а затем через подготовленный сценарий показать продукт",
    "Больше свободы: часть общения с заинтересованными людьми можно перевести из ручной переписки в автоматический сценарий"
  ],
  [
    [
      "script",
      "shoot",
      "montage"
    ],
    true,
    "Съёмка ради съёмки часто превращается в набор красивых кадров без понятной идеи. Смысл ролика важно продумать ещё до съёмки.",
    "выстроить производство роликов от идеи и сценария до съёмки и монтажа",
    "Больше свободы: не придётся отдельно координировать сценарии, съёмку и монтаж"
  ],
  [
    [
      "strategy",
      "report"
    ],
    true,
    "Когда маркетинг строится на отдельных действиях, трудно понять, что приносит результат, а что просто расходует ресурсы.",
    "связать стратегию с регулярной аналитикой: определить приоритеты, а затем корректировать действия по фактическим показателям",
    "Простота масштабирования: можно будет выбирать направления для дальнейшего развития на основе данных"
  ],
  [
    [
      "plan",
      "copy",
      "postdesign",
      "carousel",
      "storytext",
      "stories",
      "adapt"
    ],
    false,
    "Просто регулярно выкладывать контент мало. Если он не раскрывает ценность продукта и не отвечает на вопросы аудитории, публикации могут собирать реакции, но не помогать человеку принять решение.",
    "сделать контент частью продвижения продукта, раскрывать его ценность и отвечать на вопросы аудитории через выбранные форматы",
    "Укрепление позиционирования: контент будет связан с продуктом и задачей бизнеса, а не сводиться к постингу ради количества"
  ],
  [
    [
      "strategy",
      "audit"
    ],
    false,
    "Пока не определены точки роста проекта, легко потратить время и бюджет на действия, которые не решают главную задачу бизнеса.",
    "начать с выбранных аналитических работ, определить приоритеты и понять, что стоит усилить в первую очередь",
    "Понятное направление: дальнейшие действия можно будет выбирать исходя из задач проекта, а не случайных идей"
  ],
  [
    [
      "design"
    ],
    false,
    "Первое знакомство с проектом влияет на то, продолжит ли человек изучать предложение. Если продукт и способ обращения не считываются, часть внимания может потеряться.",
    "доработать оформление сообщества, чтобы человеку было проще понять предложение и найти нужную информацию",
    "Понятное первое впечатление: упаковка поможет аудитории быстрее разобраться в продукте"
  ],
  [
    [
      "turnkey",
      "script",
      "shoot",
      "montage",
      "photo"
    ],
    false,
    "Визуальному контенту недостаточно просто выглядеть красиво. Важно, чтобы он раскрывал продукт и его особенности.",
    "усилить визуальную коммуникацию через выбранные форматы фото и видео",
    "Узнаваемость: визуальные материалы помогут последовательно показывать продукт и его особенности"
  ],
  [
    [
      "target",
      "promo"
    ],
    false,
    "Разовые активности дают ограниченный период внимания. Для системного продвижения важно регулярно знакомить новую аудиторию с продуктом и понимать, какие способы привлечения работают.",
    "подключить согласованные каналы продвижения и тестировать подходы, которые вызывают отклик у аудитории",
    "Новые точки контакта: продвижение не будет ограничиваться уже знакомой аудиторией"
  ],
  [
    [
      "lead",
      "bot"
    ],
    false,
    "Не все готовы принимать решение о покупке при первом знакомстве. Важно дать заинтересованному человеку понятный следующий шаг.",
    "доработать путь заинтересованной аудитории с помощью выбранного инструмента",
    "Дополнительная точка контакта: у человека появится возможность продолжить знакомство с продуктом"
  ],
  [
    [
      "moder"
    ],
    false,
    "Привлечь внимание мало. Важно, чтобы вопросы и обращения потенциальных клиентов не оставались без ответа.",
    "взять на себя согласованную работу с комментариями и обращениями",
    "Больше времени на бизнес: часть регулярной коммуникации с аудиторией не придётся вести самостоятельно"
  ],
  [
    [
      "report"
    ],
    false,
    "Без регулярного анализа сложно отличить работающие действия от тех, которые не дают нужного отклика.",
    "регулярно разбирать показатели и на их основе обсуждать дальнейшие действия",
    "Прозрачность: результаты можно будет обсуждать по фактическим данным"
  ]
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

function notes(v){return clean(v).split(/\n+/).map(s=>s.trim().replace(/^(?:❌|🔥|•|[-*])\s*/u,'')).filter(Boolean)}

function businessIdea(lines,inside){
 const ids=new Set(lines.map(l=>l.s.id));if(inside)ids.add('strategy');
 const used=new Set(),selected=[];
 for(const m of proposalProfiles){const a=m[0].filter(id=>ids.has(id)&&!used.has(id));if(m[1]?a.length===m[0].length:a.length>0){selected.push(m);a.forEach(id=>used.add(id))}}
 const actions=selected.map(m=>m[3]).concat([...ids].filter(id=>!used.has(id)&&servicePitch[id]).map(id=>servicePitch[id]));
 if(lines.length===1&&!inside&&servicePitch[lines[0].s.id])actions.splice(0,actions.length,servicePitch[lines[0].s.id]);
 return {problem:selected.slice(0,3).map(m=>m[2]),idea:actions.length?'Предлагаю '+actions[0]+'.'+(actions.length>1?'\n\nКроме этого, предлагаю '+actions.slice(1).join('; а также ')+'.':''):'',benefit:selected.map(m=>m[4])}
}

function paymentTerms(fields,pay,once){
 const payment=pay==='half'?(once?'50% до начала работы, 50% после выполнения':'50% до начала месяца, 50% в середине месяца'):(once?'100% предоплата':'100% предоплата за месяц');
 return 'Оплата: '+payment+'.'+(clean(fields.terms)?'\n'+clean(fields.terms):'');
}

export function renderProposal({project,goal,platforms,mode,current,price,work,packages,strategy,fields={},address='vy',pay='full',extra='',autoApproach='',autoBenefit=[],autoProblem=[],compact=false,once=false}){
 const ty=address==='ty',growth=mode==='growth',who=clean(fields.client),specialist=clean(fields.specialist),name=clean(project),out=[];
 const greeting=who?who+(ty?', привет!':', приветствую!'):(ty?'Привет!':'Приветствую!');
 if(growth)out.push(greeting+' Хочу обсудить нашу дальнейшую работу'+(name?' по проекту «'+name+'»':'')+'. За время сотрудничества уже стало понятнее, какой объём задач требуется проекту. Предлагаю сверить его с текущими условиями и определить формат работы на следующий период)');
 else out.push(greeting+' '+(specialist?'Меня зовут '+specialist+'. ':'')+(ty?'Спасибо, что нашлось время прочитать моё предложение.':'Спасибо, что согласились прочитать моё предложение.')+' Опишу всё кратко и по сути, а если зацепит, дальше уже созвонимся, познакомимся и обсудим детали сотрудничества))');
 if(clean(fields.compliment))out.push('Почему хочу поработать именно '+(ty?'с тобой':'с вами')+':\n\n'+clean(fields.compliment));
 const context=[name?'Проект: '+name:'',clean(fields.product)?'Продукт: '+clean(fields.product):'',clean(fields.audience)?'Аудитория: '+clean(fields.audience):'',clean(goal)?'Задача: '+clean(goal):''].filter(Boolean);
 if(context.length)out.push(context.join('\n'));
 if(growth){if(extra)out.push(extra);if(clean(fields.observation))out.push('Что вижу по нашей работе:\n\n'+notes(fields.observation).map(s=>'• '+sentence(s)).join('\n\n'))}
 else {
 const actual=notes(fields.observation),general=Array.isArray(autoProblem)?autoProblem:notes(autoProblem);
 const problems=actual.length?actual:general;
 if(problems.length)out.push('Итак, тезисно, '+(actual.length?'что вижу в проекте':'что важно учесть в продвижении')+':\n\n'+problems.map(s=>'❌ '+sentence(s)).join('\n\n'))
 }
 const ideas=[autoApproach,clean(fields.approach)].filter(Boolean);
 if(ideas.length)out.push((growth?'Что предлагаю изменить:':'Что я предлагаю:')+'\n\n🔥 '+ideas.join('\n\n'));
 if(clean(platforms))out.push('Площадки, с которыми будем работать: '+sentence(platforms));
 const cases=[clean(fields.proof),clean(fields.evidence)].filter(Boolean);
 if(cases.length)out.push('Вот несколько примеров моей работы:\n\n'+cases.join('\n\n'));
 const benefits=[...(Array.isArray(autoBenefit)?autoBenefit:notes(autoBenefit)),...notes(fields.benefit)];
 if(benefits.length)out.push('В чем выгода '+(growth?'дальнейшего сотрудничества':'работы со мной')+':\n\n'+bullets(benefits.map(sentence)));
 const experience=[clean(fields.experience),clean(fields.metrics)?'Если опираться на мои цифры и опыт, то они выглядят следующим образом:\n\n'+notes(fields.metrics).map(s=>'• '+s).join('\n\n'):''].filter(Boolean);
 if(experience.length)out.push((growth?'Опыт и результаты:':'Почему предлагаю '+(ty?'тебе':'вам')+' поработать вместе:')+'\n\n'+experience.join('\n\n'));
 if(clean(fields.forecast))out.push('Если опираться на исходные данные, можно прикинуть экономику проекта:\n\n'+clean(fields.forecast)+'\n\nБолее точные цифры сможем обсудить после знакомства с проектом. Это пример расчёта, а не гарантия результата.');
 if(work&&!packages)out.push((growth?'Что будет входить в обновлённый пакет:':'Что именно беру на себя:')+'\n\n'+work);
 if(packages)out.push('Варианты сотрудничества:\n\n'+packages);
 if(strategy)out.push(strategy);
 if(growth&&current>0)out.push('Сейчас стоимость нашей работы составляет '+rub(current)+' в месяц.');
 if(!packages&&price)out.push((growth?'Предлагаю согласовать новый чек: ':'Стоимость работы: ')+price+'.');
 out.push(paymentTerms(fields,pay,once));
 out.push(clean(fields.next)||(growth?(ty?'Давай созвонимся, обсудим фактический объём и согласуем дату перехода на новые условия)':'Предлагаю созвониться, обсудить фактический объём и согласовать дату перехода на новые условия)'):(ty?'Если актуально, давай созвонимся: познакомимся лично, обсудим идеи именно для твоего проекта, отвечу на вопросы и определим даты старта и условия)':'Если актуально, предлагаю созвониться: познакомимся лично, обсудим идеи именно для вашего проекта, отвечу на вопросы и определим даты старта и условия)')));
 return out.filter(Boolean).join('\n\n')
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
 const content=businessIdea(r.lines,r.inside);
 if(p.mode==='growth')content.idea='Предлагаю зафиксировать в новом пакете тот объём работ, который нужен проекту на следующий период.'+(extra?' Так дополнительные задачи будут учтены в стоимости, а не оставаться за рамками договорённостей.':'');
 const work=compact?lineScope(r.lines[0]):formatScope(r.lines);
 return renderProposal({project:p.niche,goal:p.goalText,platforms:(p.platforms||[]).join(', '),mode:p.mode,current:r.fee,price:formatPrice(selected),work,packages,strategy,fields:kp.details||{},address:kp.address,pay:kp.pay,extra,autoApproach:content.idea,autoBenefit:content.benefit,autoProblem:content.problem,compact,once:r.hasOnce&&r.monthly===0});
}

export function manualProposal(fields){return renderProposal({project:fields.project,goal:fields.goal,platforms:fields.platforms,mode:fields.mode,current:Number(fields.current)||0,price:clean(fields.price),work:clean(fields.work),fields,address:fields.address,pay:fields.pay});}
