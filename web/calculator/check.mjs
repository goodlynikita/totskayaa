import {strict as assert} from 'node:assert';
import {quote, amount} from './pricing.mjs';
import {example,initial} from './catalog.mjs';
const calc = patch=>quote({...example,...patch});
const r=calc({});
assert.equal(r.actual,655);
assert.equal(r.hours,40);
assert.equal(r.market,47200);
assert.equal(r.target,900);
assert.equal(r.minimum,40426);
assert.equal(r.gap,10426);
assert.equal(calc({tax:'4'}).minimum,39584);
assert.equal(calc({fee:'80000'}).gap,0);
assert.equal(calc({fee:'80000'}).suggested,80000);
assert.equal(calc({fee:'0'}).actual,-50);
assert.equal(calc({overhead:'160'}).minimum,undefined);
assert.equal(calc({capacity:'50'}).minimum,undefined);
assert.equal(quote(initial).actual,null);
assert.equal(calc({items:[{time:'0',count:'1',unit:'10'}]}).actual,null);
assert.equal(calc({items:[{time:'2',count:'2',unit:''}]}).reference,null);
assert.equal(amount('1,25', 10,true),1.25);
assert.equal(amount('-5', 20),null);
assert.equal(amount('3.4', 10),null);
assert.equal(calc({items:[{time:'1',count:'3',unit:'500'}]}).market,1500);
import {dialogue} from './scripts.mjs';
const scripts=dialogue([{id:1,count:12},{id:4,count:3}],100,200);
assert.equal(scripts.length,4);
for(const [,,s] of scripts)assert(s.includes('200 ₽') && s.includes('12 текстов') && s.includes('3 ролика'));
assert(scripts[3][2].includes('6 текстов'));
import {calculate,blank,proposal} from './project.mjs'
import {line} from './catalog.mjs'
const p={...blank('new'),platforms:['Telegram'],goalText:'заявки',items:[line(0),line(1,'6')]}
assert.equal(calculate(p).price,21800)
assert.equal(calculate(p).error,'')
assert.equal(calculate({...p,items:[line(4),line(5)]}).error.includes('монтаж'),true)
assert.equal(calculate({...p,items:[line(4),line(5)],separate:true}).market,5700)
const g={...p,mode:'growth',fee:'18000',offer:'25000',items:[line(0),{...line(1,'6'),extra:2}]}
const result=calculate(g)
assert.equal(result.extra,3600)
assert.equal(result.market,21800)
assert.equal(result.price,25000)
assert.equal(result.hours,0)
const d=proposal(g,result)
assert(d.kp.includes('25 000 ₽')&&d.kp.includes('Telegram')&&d.kp.includes('заявки'))
assert(d.choices[1][1].includes('× 4'))
assert(calculate({...g,offer:'-1'}).error)
