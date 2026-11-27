import fs from 'node:fs';import assert from 'node:assert/strict';
import {SAMPLE,clone,calculate,generate,setRules,PARAMETERS,defaultSieveTargets} from './dist/calc.js';
import {formatInput,formatNumber} from './dist/precision.js';
const rules=JSON.parse(fs.readFileSync('dist/method-rules.json'));
setRules(Object.fromEntries(Object.entries(rules.minimumMassPerSpecimenG).map(([k,v])=>[k+'Min',v])));
const base=clone(SAMPLE);for(const k of ['density','mud','clay'])base[k].forEach(r=>{r.interval=3;if(k==='clay')r.prepared=r.before});
let seed=42;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};const t={density:2.7,mud:.6,clay:.2,crush:8,needle:8.2,passing:[100,98,90,70,55,20,6,2]};
// Reuse the output directly for the next operation, switching size and each target each time.
let current=clone(base),last;
for(let i=0;i<20;i++)for(const max of [31.5,16,19,26.5,37.5]){
 current.meta.max=max;const targets={...t,...defaultSieveTargets(current.meta),density:2.65+(i%6)*.01,mud:.2+(i%7)*.1,clay:(i%4)*.1,crush:5+i%20,needle:2+i%10};
 for(const k of ['mud','clay','needle','density'])targets[k]=Number(targets[k].toFixed(k==='density'?3:1));
 current=generate(current,targets,rng);const c=calculate(current);assert.equal(c.issues.length,0);for(const k of ['density','mud','clay','crush','needle'])assert.equal(c[k+'Mean'],targets[k]);
 const snapshot=JSON.stringify(current);assert.notEqual(snapshot,last);last=snapshot;
}
for(const key of PARAMETERS){let input=clone(base);input.mud[0].after=999999;input.sieve.m[0]=100;
 const targets=key==='sieve'?defaultSieveTargets(input.meta):{[key]:t[key]};let out=generate(input,targets,rng,key),c=calculate(out);assert.equal(c.issues.filter(x=>x.type===key).length,0);
 for(const other of PARAMETERS)if(other!==key)assert.deepEqual(out[other],input[other],key+' modified '+other);
 assert.deepEqual(out.meta,input.meta);
}
let invalid=clone(t);invalid.density='';let out=generate(base,invalid,rng,'mud');assert.equal(calculate(out).mudMean,.6);
assert.throws(()=>generate(base,{mud:.65},rng,'mud'));assert.throws(()=>generate(base,{passing:[20,40,50,60,70,80,90,100]},rng,'sieve'));
assert.equal(formatInput(10,'density.0.dry'),'10.0');assert.equal(formatInput(10,'mud.0.before'),'10');assert.equal(formatInput(0,'needle.rows.0.needle'),'0.0');assert.equal(formatNumber(2.7,3),'2.700');assert.equal(formatNumber(0,5),'0.00000');
console.log('Passed v2 calculation regression: 100 sequential all-parameter generations after size/target changes; all 6 isolated generators; unrelated invalid fields preserved; target precision and numeric formatting.');
