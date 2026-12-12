const nova = ['Nova Media','https://nova-media.pro/blog/stoimost-smm-prodvizheniya/'];
const dot = ['t4ka.ru','https://t4ka.ru/smm-agentstvo-moskva'];
const pro = ['Pro-Stream','https://pro-stream.ru/reels/'];
export const catalog = [
  ['Контент-план на месяц',11000,dot,'от 11 000 ₽'],
  ['Пост с текстом',1800,dot,'от 1 800 ₽'],
  ['Дизайн поста',1700,dot,'от 1 700 ₽'],
  ['Сторис с дизайном',1100,dot,'от 1 100 ₽'],
  ['Монтаж ролика из готового видео',700,pro,'700 ₽ за простой монтаж'],
  ['Ролик со съёмкой и монтажом',5000,nova,'5 000–12 000 ₽'],
  ['Карусель на 5–7 слайдов',4000,nova,'4 000–8 000 ₽'],
  ['Модерация за месяц',5000,nova,'5 000 ₽ в примере сметы'],
  ['Аналитика и отчёт',4000,nova,'4 000 ₽ в примере сметы'],
  ['Координация проекта за месяц',5000,nova,'5 000 ₽ в примере сметы'],
  ['Аудит соцсетей',5000,nova,'от 5 000 ₽'],
  ['Оформление сообщества',15000,nova,'15 000–40 000 ₽'],
  ['Своя услуга',null,null,'Укажи свой ориентир']
];
export const line = (id, count='1', time='') => ({id,count,time,unit:String(catalog[id][1] ?? ''),name:''});
export const initial = {fee:'', costs:'', tax:'6', goal:'', fixed:'', capacity:'', overhead:'',items:[]};
export const example = {...initial, fee:'30000', costs:'2000', goal:'120000', fixed:'6000', capacity:'160', overhead:'20',
  items:[line(0,'1','6'),line(1,'8','1,5'),line(2,'8','0,5'),line(4,'6','2'),line(8,'1','6')]};
