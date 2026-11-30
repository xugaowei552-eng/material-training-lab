import assert from 'node:assert/strict';import fs from 'node:fs';
import {sample,generate,calculate,TARGETS,consistencyWater,syncSettingWater,clone} from './dist/cement-calc.js';
import {prepareTemplates} from './dist/cement-template-view.js';
let seed=342671;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const starts=new Set(),temperatures=new Set(),soundPairs=new Set();let cases=0;
for(const type of ['PO','PI','PII'])for(let i=0;i<150;i++){
 const base=sample(type),target={...TARGETS,consistency:[25,27,28.2,28.4,30][i%5],soundness:[0,.3,.5,.8,1,1.3,1.5,1.8,2][i%9],initial:135,final:138+i%80},next=generate(base,target,[...base.selected].reverse(),random),o=calculate(next);
 assert.deepEqual(o.issues.filter(x=>next.selected.includes(x.type)),[]);assert.equal(next.setting.water,consistencyWater(next));const start=next.setting.start.split('T')[1],minute=Number(start.slice(0,2))*60+Number(start.slice(3));assert(minute>=630&&minute<=660);starts.add(start);assert.equal(next.setting.start.slice(0,10),base.meta.date);
 for(const stage of ['initial','final']){const index=next.setting.rows.findIndex(r=>r.stage===stage&&!r.confirm&&(stage==='initial'?r.bottom>=3:r.ring&&r.small<=1&&r.penetration<=.5)),r=next.setting.rows[index],previous=next.setting.rows[index-1];assert(r.minute-previous.minute>=2,`${stage} has a one-minute terminal gap`);assert(next.setting.rows[index+1].confirm);assert.equal(next.setting.rows[index+1].minute,r.minute)}
 for(let j=0;j<next.setting.rows.length;j++){const r=next.setting.rows[j];if(r.stage==='final'&&!r.confirm){const prior=next.setting.rows[j-1];if(prior.stage==='initial'){if(target.final-target.initial>=40)assert.equal(r.minute-prior.minute,30);else assert(r.minute-prior.minute<=30)}else assert(r.minute-prior.minute<=15)}}
 for(const r of next.soundness.rows){assert(r.a>=10);assert(r.c>=10.5&&r.c<=12);assert(r.c>=r.a)}assert(o.soundness.diff<=1);assert.equal(o.soundnessMean,target.soundness);soundPairs.add(next.soundness.rows.map(r=>[r.a,r.c].join('/')).join('|'));
 for(const r of next.density){assert.equal(r.mass,60);assert(r.v1>=.3&&r.v1<=.9);assert.equal(r.t1,20);assert.equal(r.t2,20)}assert.equal(o.densityMean,target.density);
 if(type!=='PO')for(const r of next.blaine){assert(r.temperature>=20&&r.temperature<=20.5);temperatures.add(r.temperature)}cases++;
}
assert(starts.has('10:30')&&starts.has('11:00'));assert.equal(temperatures.size,6);assert(soundPairs.size>10);
// Only the dependent water field follows a separately regenerated consistency result.
let s=sample('PII'),before=clone(s);s=generate(s,{...TARGETS,consistency:27},'consistency',random);assert.equal(s.setting.water,135);assert.deepEqual(s.setting.rows,before.setting.rows);assert.equal(s.setting.start,before.setting.start);assert.deepEqual(s.density,before.density);
s.consistency.rows=[{mass:500,water:130,bottom:20},{mass:500,water:139.5,bottom:6},{mass:500,water:145,bottom:5}];s.setting.water=145;syncSettingWater(s);assert.equal(s.setting.water,139.5,'must use the successful trial, not the final row or target');before=clone(s);s=generate(s,{...TARGETS,consistency:35},'setting',random);assert.equal(s.setting.water,139.5);assert.deepEqual(s.consistency,before.consistency);
const noSuccess=sample();noSuccess.consistency.rows.forEach(r=>r.bottom=20);assert.throws(()=>generate(noSuccess,TARGETS,'setting',random),/成功的标准稠度/);assert.throws(()=>generate(sample(),{...TARGETS,soundness:2.3},'soundness',random),/10.5～12.0/);assert.throws(()=>generate(sample(),{...TARGETS,final:190},'setting',random),/至少比初凝晚3min/);
// Reject the reported one-minute terminal bug and a stale water amount independently.
s=generate(sample(),{...TARGETS,initial:135,final:196},'setting',random);let ix=s.setting.rows.findIndex(r=>r.stage==='final'&&!r.confirm&&r.ring&&r.small<=1);s.setting.rows[ix-1].minute=195;assert(calculate(s).issues.some(x=>/终凝首次终点/.test(x.msg)));s=sample();s.setting.water=130;assert(calculate(s).issues.some(x=>/标稠成功试配一致/.test(x.msg)));
const templates=JSON.parse(fs.readFileSync('dist/cement-templates.json')),mapping=JSON.parse(fs.readFileSync('dist/cement-mapping.json'));
s=generate(sample('PII'),TARGETS,['setting','soundness','density','blaine'],random);const o=calculate(s),items=prepareTemplates(s,o,templates,mapping,['setting','soundness','density','blaine']),b=items.find(x=>x.template.id==='cementBlaine').values;assert.equal(b.A28,consistencyWater(s).toFixed(1));for(const row of [37,38]){assert.equal(b['G'+row],'60.00');assert.equal(b['E'+row],'20.0');assert.equal(b['L'+row],'20.0')}for(const row of [15,16])assert(Number(b['I'+row])>=20&&Number(b['I'+row])<=20.5);
console.log(`Passed cement v2: ${cases} seeded cases, 31 start minutes, both first-terminal gaps, linked water, new A/C bounds and difference, exact density settings, all six Blaine temperatures, and original-template fields.`);

for(const waterway of [false,true])for(const type of ['PO','PI','PII']){
 const base=sample(type,waterway);
 for(const span of [3,29,30,31,32,45,46,60,61,600]){
  const s=generate(base,{...TARGETS,initial:135,final:135+span},'setting',random);
  const out=calculate(s),rows=s.setting.rows,finals=rows.filter(r=>r.stage==='final');
  assert.equal(out.final,135+span);
  assert.deepEqual(out.issues.filter(x=>x.type==='setting'),[]);
  const firstGap=finals[0].minute-rows.filter(r=>r.stage==='initial').at(-1).minute;
  if(span>=40)assert.equal(firstGap,30);
  const endpoint=finals.findIndex(r=>r.ring&&r.small<=1&&!r.confirm);
  assert(endpoint>0);
  assert.equal(finals[endpoint].minute,135+span);
  const terminalGap=finals[endpoint].minute-finals[endpoint-1].minute;
  assert(terminalGap>=Math.min(5,span-1)&&terminalGap<=10);
  assert(finals.slice(0,endpoint).every(r=>waterway?!r.ring&&!r.confirm:(!r.ring||r.small>1)));
  const checks=finals.slice(endpoint+1);
  assert.equal(checks.length,waterway?2:1);
  assert(checks.every(r=>r.confirm&&r.ring&&r.small<=1&&r.minute===finals[endpoint].minute));
  if(waterway){
   checks[1].minute++;
   assert(calculate(s).issues.some(x=>/两次复测的时刻须一致/.test(x.msg)));
   checks[1].minute--;
   checks[0].minute++;
   checks[1].minute++;
   assert(calculate(s).issues.some(x=>/两次复测的时刻须一致/.test(x.msg)));
   checks[0].minute--;
   checks[1].minute--;
   s.setting.rows.pop();
   assert(calculate(s).issues.some(x=>x.type==='setting'));
  }
 }
}


for(const waterway of [false,true]){
 const result=generate(sample('PO',waterway),TARGETS,'flow',random);
 assert.deepEqual(Object.keys(result.flow).sort(),['cement','diameters','duration','sand','specimen','startTime','water']);
 assert.equal(result.flow.specimen,'1');
 assert.equal(result.flow.startTime,'0:00.00');
 assert(result.flow.cement>=449.7&&result.flow.cement<=450.3);
 assert(result.flow.sand>=1348.2&&result.flow.sand<=1350.3);
 assert.equal(result.flow.water,225);
 assert.match(result.flow.duration,/^5:(?:4[89]|5[0-9])\.\d{2}$/);
 assert.equal(calculate(result).flowMean,TARGETS.flow);
 for(const duration of ['5:48.00','5:59.00',5.8]){
  result.flow.duration=duration;
  assert(!calculate(result).issues.some(x=>x.type==='flow'));
 }
 for(const duration of ['5:47.99','5:59.01','5:50.831','5:50','']){
  result.flow.duration=duration;
  assert(calculate(result).issues.some(x=>x.type==='flow'));
 }
}
