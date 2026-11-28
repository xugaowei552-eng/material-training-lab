import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sample,calculate,generate,TARGETS,TRAINING_DIFF_LIMITS,defaults,available,BOTTLES,ranges,q,clone} from './dist/fine-calc.js';
import {templateValues,renderTemplate} from './dist/fine-template-view.js';
let seed=873453;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const clean=(s,keys)=>{const o=calculate(s);assert.deepEqual(o.issues.filter(x=>keys.includes(x.type)),[]);return o};
// Independent expected results transcribed from the two uploaded PDFs.
let n=calculate(sample()),m=calculate(sample('manufactured'));
assert.deepEqual(n.sieve.fm,[2.91,2.86]);assert.equal(n.sieveMean,2.9);assert.deepEqual(n.mud.map(x=>x.value),[1.25,1.58]);assert.equal(n.mudMean,1.4);assert.deepEqual(n.clay.map(x=>x.value),[.63,.43]);assert.equal(n.clayMean,.5);assert.deepEqual(n.density.map(x=>x.relative),[2.673,2.659]);assert.deepEqual(n.density.map(x=>x.value),[2.666,2.653]);assert.equal(n.densityMean,2.660);
assert.deepEqual(m.sieve.fm,[2.75,2.76]);assert.equal(m.sieveMean,2.8);assert.equal(m.densityMean,2.664);assert.deepEqual(m.bulk.map(x=>x.value),[1.493,1.507]);assert.equal(m.bulkMean,1.500);
let cases=0;
for(const type of ['natural','manufactured'])for(const zone of [1,2,3])for(const fm of zone===1?[2.8,3.1,3.4,3.7]:zone===2?[2.1,2.3,2.8,3.0]:[1.6,1.9,2.2,2.5])for(let i=0;i<20;i++){
 const s=sample(type);s.meta.zone=zone;const next=generate(s,{...TARGETS,fm},'sieve',random),o=clean(next,['sieve']);assert.equal(o.sieveMean,fm);assert.equal(o.sieveJudgment,'符合');assert(o.sieveDiff<=.2);assert.deepEqual(next.density,s.density);cases++;
}
const pairSets={mud:new Set(),clay:new Set(),density:new Set(),bulk:new Set()};
for(const type of ['natural','manufactured'])for(let i=0;i<160;i++){
 const s=sample(type),t={...TARGETS,density:[2.500,2.600,2.660,2.700,2.850][i%5],bulk:[1.300,1.400,1.500,1.600][i%4],mud:[0,.3,1.4,3.0,5.0][i%5],clay:[0,.1,.5,1.0,2.0][i%5]},keys=defaults(type),next=generate(s,t,keys,random),o=clean(next,keys);
 for(const k of keys){assert.equal(o[k+'Mean'],k==='sieve'?t.fm:t[k]);if(k!=='sieve')assert(o[k+'Diff']<=o[k+'Limit']+1e-8);if(TRAINING_DIFF_LIMITS[k])assert(o[k+'Diff']<=TRAINING_DIFF_LIMITS[k]+1e-8,`${k} diff ${o[k+'Diff']} > ${TRAINING_DIFF_LIMITS[k]}`)}
 for(const r of next.density){assert(r.dry>=322&&r.dry<=325);assert(BOTTLES.includes(r.baseline));assert(Math.abs(r.bottle-r.baseline)<=.200001);assert.equal(q(r.bottle),r.bottle);assert.equal(q(r.full),r.full)}assert.notEqual(next.density[0].baseline,next.density[1].baseline);
 if(type==='manufactured')for(const r of next.bulk){assert.equal(r.cup,.384);assert.equal(r.volume,1.013);assert.equal(q(r.full,3),r.full)}
 if(t.density===2.660)pairSets.density.add(o.density.map(x=>x.value).join('/'));if(t.mud===1.4)pairSets.mud.add(o.mud.map(x=>x.value).join('/'));if(t.clay===.5)pairSets.clay.add(o.clay.map(x=>x.value).join('/'));if(t.bulk===1.5&&type==='manufactured')pairSets.bulk.add(o.bulk.map(x=>x.value).join('/'));cases++;
}
for(const [k,pairs]of Object.entries(pairSets))assert(pairs.size>3,k+' lacks varied parallel pairs');
for(const type of ['natural','manufactured'])for(const k of available(type)){
 const s=sample(type),bad=clone(s);bad.sieve.m[0]='';const before=clone(bad),next=generate(bad,TARGETS,k,random);clean(next,[k]);for(const other of Object.keys(TARGETS).filter(k=>['sieve','density','mud','clay','bulk'].includes(k)))if(other!==k)assert.deepEqual(next[other],before[other]);assert.deepEqual(bad,before,'generation mutated input');cases++;
}
// Grading is independent of FM; the table permits a total of 5 points on four sieves.
function curve(a,type='natural'){const s=sample(type);s.sieve={m:[1000,1000],rows:[]};let prev=0;for(const v of [...a,100]){const mass=(v-prev)*10;s.sieve.rows.push([mass,mass]);prev=v}return s}
assert.equal(calculate(curve([5,28,30,55,80,95])).sieveJudgment,'符合');assert.equal(calculate(curve([5,28,53,55,80,95])).sieveJudgment,'不符合');assert.equal(calculate(curve([11,15,30,55,80,95])).sieveJudgment,'不符合');assert.equal(calculate(curve([5,15,30,71,80,95])).sieveJudgment,'不符合');
let s=sample();s.meta.category='I';s.meta.zone=1;assert.throws(()=>generate(s,TARGETS,'sieve',random),/2区/);s=sample();s.sieve.m[0]=499.9;assert(calculate(s).issues.some(x=>x.type==='sieve'&&x.msg.includes('500')));s=sample();s.density[0].checks[2]=300;assert(calculate(s).issues.some(x=>x.type==='density'));s=sample();s.mud[0].before=399; s.mud[0].after=394;s.mud[0].checks=[394,394,394];assert(!calculate(s).issues.some(x=>x.type==='mud'&&x.msg.includes('最小')));
assert.throws(()=>generate(sample(),{...TARGETS,fm:1.234},'sieve',random),/1位/);assert.throws(()=>generate(sample(),{...TARGETS,passing:[95,99,60,40,20,5],sieveMode:'passing'},'sieve',random),/通过率/);
for(const type of ['natural','manufactured']){const passing=ranges(type,2).map(([a,b])=>q(100-(a+b)/2,1));const o=clean(generate(sample(type),{...TARGETS,sieveMode:'passing',passing},'sieve',random),['sieve']);assert(o.sieve.meanPass.every((v,i)=>Math.abs(v-passing[i])<=.100001))}
const templates=JSON.parse(fs.readFileSync('dist/fine-templates.json')),st=sample(),out=calculate(st),vals=templateValues(st,out,templates,st.selected);
assert.equal(vals[0].I26,'2.9');assert.equal(vals[0].H30,'1.25');assert.equal(vals[0].I30,'1.4');assert.equal(vals[1].H18,'324.8');assert.equal(vals[1].O21,'2.660');assert.equal(vals[1].H21,'2.666');assert.equal(vals[2].N12,'/');
const single=templateValues(st,out,templates,['mud']);assert.equal(single[0].B12,'/');assert.equal(single[0].C26,'/');assert.equal(single[0].I30,'1.4');assert.equal(single[0].I35,'/');assert.equal(single[1].O21,'/');
const ms=sample('manufactured'),mv=templateValues(ms,calculate(ms),templates,ms.selected);assert.equal(mv[2].B12,'1.013');assert.equal(mv[2].E13,'0.384');assert.equal(mv[2].N12,'1.500');assert.equal(mv[0].I30,'/');
for(let i=0;i<3;i++){const html=renderTemplate(templates[i],mv[i],i,3);assert(!html.includes('undefined'));assert(!html.includes('NaN'));assert(html.includes('模拟培训用'));assert(!html.includes('嘉兴市世纪交通'))}
console.log(`Passed fine calculations: ${cases} generated cases, PDF regressions, bottle constraints, variation, grading exceptions, parameter isolation, and original-template mapping.`);
