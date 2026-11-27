import assert from 'node:assert/strict';import fs from 'node:fs';
import {SAMPLE,clone,calculate,generate,setRules,defaultSieveTargets,sieveSizes,sieveProfile} from './dist/calc.js';
import {SIEVE_PROFILES,upgradeSieveRecord,MAX_TO_GRADE} from './dist/sieve-profiles.js';
const rules=JSON.parse(fs.readFileSync('./dist/method-rules.json'));setRules(Object.fromEntries(Object.entries(rules.minimumMassPerSpecimenG).map(([k,v])=>[k+'Min',v])));
const base=clone(SAMPLE);for(const k of ['density','mud','clay'])base[k].forEach(r=>{r.interval=3;if(k==='clay')r.prepared=r.before});
let legacy=clone(base),upgraded=upgradeSieveRecord(clone(base));assert.deepEqual(sieveSizes(upgraded),[37.5,31.5,19,9.5,4.75,2.36,'底']);assert.deepEqual(upgraded.sieve.rows,[[0,0],[0,0],[1194,1322],[2830,2856],[997,976],[424,455],[104,93]]);assert.deepEqual(calculate(upgraded).sieve.total,calculate(legacy).sieve.total);assert.equal(calculate(upgraded).densityMean,2.699);assert(upgraded.sieveBackup.sieve.rows.length===9);
let seed=123;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};let runs=0;
for(const [grade,p] of Object.entries(SIEVE_PROFILES)){
 let state=clone(base);state.meta.grade=grade;state.meta.max=p.nominalMaximumSizeMm;
 for(let i=0;i<25;i++){
  const t={density:2.7,mud:.6,clay:.2,crush:8,needle:i===0?.1:i===1?0:8.2,...defaultSieveTargets(state.meta)};
  state=generate(state,t,rng);const r=calculate(state);assert.deepEqual(sieveSizes(state),p.defaultSelectedSievesDescending);assert.equal(r.issues.length,0,JSON.stringify(r.issues));assert.equal(r.sieveJudgment,'符合');
  for(const [z,[lo,hi]] of Object.entries(p.cumulativeRetainedPercentLimits)){const v=r.sieve.meanCum[sieveSizes(state).indexOf(Number(z))];assert(v>=lo&&v<=hi,`${grade} ${z}: ${v}`)}
  for(const row of state.crush.rows){assert(row.before>=2660&&row.before<=2800);assert(Math.abs(row.before-state.crush.cal)<=5)}
  for(const row of state.needle.rows)for(const v of [row.needle,row.flake])assert(v===0||v>=14,`Tiny generated mass ${v}`);
  assert.equal(r.needleMean,t.needle);assert.equal(r.crushMean,8);runs++;
 }
}
let bad=clone(upgraded);bad.crush.rows[0].before=2659;bad.crush.cal=2660;assert(calculate(bad).issues.some(x=>x.type==='crush'&&x.msg.includes('2660')));bad.crush.rows[0].before=2801;assert(calculate(bad).issues.some(x=>x.type==='crush'&&x.msg.includes('2800')));
const m=clone(base);m.meta.grade='5～16';m.meta.max=16;const t={...defaultSieveTargets(m.meta)};t.passing[2]=20;assert.throws(()=>generate(m,t,rng,'sieve'),/目标通过率/);t.allowOutOfRange=true;const nonconform=generate(m,t,rng,'sieve');assert.equal(calculate(nonconform).sieveJudgment,'不符合');
assert(!SIEVE_PROFILES['5～40'].defaultSelectedSievesDescending.includes(2.36));assert.deepEqual(SIEVE_PROFILES['5～40'].cumulativeRetainedPercentLimits['53'],[0,0]);assert.deepEqual(SIEVE_PROFILES['16～31.5'].cumulativeRetainedPercentLimits['4.75'],[95,100]);
for(const key of ['sieve','density','mud','clay','crush','needle']){
 const t={density:2.7,mud:.6,clay:.2,crush:8,needle:8.2,...defaultSieveTargets(base.meta)};
 const out=generate(base,t,rng,key);assert.equal(calculate(out).issues.filter(x=>x.type===key).length,0);
 for(const other of ['sieve','density','mud','clay','crush','needle'])if(other!==key)assert.deepEqual(out[other],base[other]);
}
console.log(`Passed v3: ${runs} generations over all 6 grading profiles; exact sieve sets and limits; mass conservation; 2660–2800g and calibration; needle zero or ≥14g including 0.1% targets; old-record backup; independent generators.`);

const nonzeroLegacy=clone(base);nonzeroLegacy.sieve.rows[2][0]=99;const needsRedo=upgradeSieveRecord(nonzeroLegacy);assert.equal(needsRedo.sieveBackup.sieve.rows[2][0],99);assert(needsRedo.sieve.rows.every(r=>r.every(v=>v==='')));assert(needsRedo.sieveMigrationNote);
let boundaries=0;for(const [g,p] of Object.entries(SIEVE_PROFILES))for(const side of [0,1])for(let i=0;i<10;i++){
 const state=clone(base);state.meta.grade=g;state.meta.max=p.nominalMaximumSizeMm;
 const passing=p.defaultSelectedSievesDescending.slice(0,-1).map(z=>p.passingPercentLimitsEquivalent[z][side]);const out=generate(state,{passing},rng,'sieve');assert.equal(calculate(out).sieveJudgment,'符合');boundaries++;
}
console.log('Passed '+boundaries+' exact grading-boundary cases and nonzero legacy-sieve backup checks');
