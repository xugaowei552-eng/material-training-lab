import assert from 'node:assert/strict';import fs from 'node:fs';import {SAMPLE,clone,calculate,generate,setRules,roundEven,mean,defaultSieveTargets} from './dist/calc.js';
import {SIEVE_PROFILES} from './dist/sieve-profiles.js';const rules=JSON.parse(fs.readFileSync('./dist/method-rules.json'));setRules(Object.fromEntries(Object.entries(rules.minimumMassPerSpecimenG).map(([k,v])=>[k+'Min',v])));
const base=clone(SAMPLE);for(const k of ['density','mud','clay'])base[k].forEach(r=>{r.interval=3;if(k==='clay')r.prepared=r.before});let seed=54321;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
let n=0;const distributions={};for(const [key,target] of [['mud',.6],['clay',.6],['crush',8],['density',2.7]]){
 const seen=new Set(),differences=new Set();for(let i=0;i<250;i++){const out=generate(base,{[key]:target},rnd,key),r=calculate(out);assert.equal(r[key+'Mean'],target);assert(!r.issues.some(x=>x.type===key));assert(r[key+'ParallelDiff']<=(key==='clay'?.1:r[key+'ParallelLimit'])+1e-9);
 if(key==='density')assert(Math.abs(r.density[0].relative-r.density[1].relative)<=.020000001);else{const rawDiff=Math.abs(r[key][0].value-r[key][1].value),rawLimit=key==='mud'?.2:key==='clay'?.1:mean(r.crush.map(x=>x.value))*.1;assert(rawDiff<=rawLimit+1e-8)}
 const digits=key==='density'?3:1;seen.add(r[key].map(x=>roundEven(x.value,digits)).join('/'));differences.add(r[key+'ParallelDiff']);for(const k of ['sieve','density','mud','clay','crush','needle'])if(k!==key)assert.deepEqual(out[k],base[k]);n++}
 assert(seen.size>=3,key+' pair distribution does not vary');assert(differences.size>=2,key+' difference does not vary');distributions[key]={pairs:seen.size,differences:[...differences].sort((a,b)=>a-b)};
}
for(const [grade,p] of Object.entries(SIEVE_PROFILES))for(const boundary of [0,.1,99.9,100]){
 const state=clone(base);state.meta.grade=grade;state.meta.max=p.nominalMaximumSizeMm;
 const targets={mud:boundary,clay:boundary,crush:Math.round(boundary),density:2.7,needle:8.2,...defaultSieveTargets(state.meta)};
 const out=generate(state,targets,rnd),r=calculate(out);assert.equal(r.issues.length,0,JSON.stringify(r.issues));for(const k of ['mud','clay','crush','density','needle'])assert.equal(r[k+'Mean'],targets[k]);n++;
}
const passingTargets=defaultSieveTargets(base.meta),sievePairs=new Set();for(let i=0;i<50;i++){const out=generate(base,passingTargets,rnd,'sieve'),r=calculate(out);assert.equal(r.sieveJudgment,'符合');out.sieve.sizes.slice(0,-1).forEach((z,j)=>{const a=r.sieve.rows[0][j].pass,b=r.sieve.rows[1][j].pass;assert(Math.abs(r.sieve.meanPass[j]-passingTargets.passing[j])<=.100001);sievePairs.add(z+':'+roundEven(a,1)+'/'+roundEven(b,1))});n++}
assert(sievePairs.size>10);console.log('Passed '+n+' variation cases: fixed target means, multiple single-value pairs and differences, raw/displayed repeatability limits, single-parameter isolation, zero/high boundaries, all sizes and varying valid sieve pairs.');console.log(JSON.stringify(distributions));
