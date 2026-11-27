import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {sample,calculate,generate,powderLimit,mbSteps,TYPES} from '../source/dist/water-sand-calc.js';
import {previewSheets} from '../source/dist/water-sand-template-view.js';
const root=fileURLToPath(new URL('../source/dist/',import.meta.url));

const templates=JSON.parse(fs.readFileSync(root+'water-sand-templates.json'));
let seed=4151;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

for(const type of Object.keys(TYPES)){
  const {state,targets}=sample(type);
  for(let i=0;i<90;i++){
    const s=generate(state,targets,state.selected,random);
    const o=calculate(s);
    assert.deepEqual(o.issues,[],type);
    for(const k of s.selected) assert.equal(o[k].value,targets[k],type+' '+k);
    assert(s.density.every(r=>[300,300.2,300.3].includes(r.dry)));
    for (const row of s.density) assert([637.1,626.5,645.1,682.1].some(b=>Math.abs(row.bottle-b)<=.20001));
    assert(Math.abs(s.density[0].bottle-s.density[1].bottle)>1);
    for(const {template,values} of previewSheets(templates,s,o,s.selected)){
      const known = new Set(template.cells.map(row=>row.ref));
      for(const ref of Object.keys(values)) assert(known.has(ref),template.id+' '+ref);
    }
    if(type==='natural'){
      assert.equal(s.chloride.mass,500);
      assert(s.chloride.blank>=1.9 && s.chloride.blank<=2.1);
      assert(s.clay.every(r=>r.before===200));
      assert(s.mud.every(r=>r.before===400));
    }else{
      const different=generate(s,{...targets,powder:5.6},['powder'],random);
      assert(different.powder.every(r=>r.before===400));
      assert.equal(calculate(different).powder.value,5.6);
      assert.deepEqual(different.mb,s.mb);
      assert.deepEqual(different.sieve,s.sieve);
    }
  }
}
for(const [value,expected] of [[.5,[15,15,15]],[1,[10,15,15]],[1.4,[5,10,15]],[1.5,[1,3,5]]]){
  assert.deepEqual(['I','II','III'].map(c=>powderLimit(value,c)),expected);
}
{
  const {state,targets}=sample('natural');
  state.meta.extraFine=true;
  const updated=generate(state,{...targets,mode:'passing'},['sieve'],random);
  assert(updated.sieve.groups.every(g=>g.mass===250));
  assert.deepEqual(calculate(updated).sieve.passing,targets.passing);
  state.meta.totalMud=3.1;
  assert.equal(calculate(state).mud.status,'总含泥量不符合');
}
{
  const {state,targets}=sample('manufactured');
  const seen=new Set();
  for(let i=0;i<100;i++){
    const updated=generate(state,{...targets,powder:6.4},['powder'],random);
    const {powder}=calculate(updated);
    assert.equal(powder.value,6.4);
    assert(powder.diff<=.5);
    seen.add(powder.values.join('/'));
  }
  assert(seen.size>=3);
  for(let dosage=5;dosage<=100;dosage++){
    const steps=mbSteps(dosage);
    if(!steps.length)continue;
    state.mb.steps=steps;
    assert.equal(calculate(state).mb.volume,dosage);
    assert(!calculate(state).issues.some(r=>r.key==='mb'));
  }
}
const dom=new JSDOM(fs.readFileSync(root+'water-sand.html','utf8'),{url:'https://lab.test/water-sand.html'});
Object.assign(globalThis,{document:dom.window.document,window:dom.window,localStorage:dom.window.localStorage,fetch:async file=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(root+file.replace('./','').split('?')[0]))})});
let prints=0;
window.print=()=>prints++;
await import(pathToFileURL(root+'water-sand-app.js').href);
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const click=s=>{assert($(s),s);$(s).click();};
const change=(s,v)=>{assert($(s),s);$(s).value=String(v);$(s).dispatchEvent(new window.Event($(s).tagName==='SELECT'?'change':'input',{bubbles:true}));};
assert.equal($('.module-switch a[aria-current=page]').textContent,'砂');
assert($('[data-generate=selected]'));
click('[data-view=record]');
assert.equal($$('[data-tab]').length,6);
click('[data-tab=chloride]');
assert.equal($('[data-calc="chloride.value"]').textContent,'0.002');
assert.equal($$('[data-path^="chloride."]').length,3);
change('#sand-type','manufactured');
assert.equal($$('[data-tab]').length,5);
click('[data-tab=powder]');
assert.deepEqual($$('[data-before=powder]').map(el=>el.textContent),['400.0','400.0']);
click('[data-edit-target=powder]');
change('[data-target=powder]',5.6);
click('[data-generate=powder]');
assert($.call(null,'.generation-log').textContent.includes('石粉含量'));
click('[data-view=record]');
assert.equal($('[data-result=powder]').textContent,'5.6');
click('[data-preview=powder]');
assert.equal($('[data-cell="powder:D18"]').textContent,'400.0');
assert.equal($('[data-cell="powder:D19"]').textContent,'400.0');
assert.equal($('[data-cell="powder:S18"]').textContent,'5.6');
click('[data-action=print]');
assert.equal(prints,1);
click('.lab-preview-toolbar [data-view=record]');
change('[data-path="powder.0.checks.1"]',390.1);
assert.equal($('[data-calc="powder.after.0"]').textContent,'390.1');
assert($('.issue').textContent.includes('未达恒重'));
click('[data-preview=powder]');
click('[data-action=print]');
assert.equal(prints,1);
change('#sand-type','mixed');
click('.lab-preview-toolbar [data-view=record]');
click('[data-tab=mb]');
assert($('[data-path="mb.steps.0.dose"]'));
click('[data-preview=mb]');
assert($('[data-cell="mb:Q31"]'));
assert($('.sheet-caption').textContent.includes('第5页'));
change('#sand-type','natural');
click('.lab-preview-toolbar [data-view=record]');
assert.equal($$('[data-tab]').length,6);
click('[data-view=generate]');
click('[data-generate=selected]');
assert(!$('.generation-error'));
const saved=JSON.parse(localStorage.getItem('waterway-sand-training-v1'));
assert.equal(saved.type,'natural');
assert.equal(saved.drafts.manufactured.state.powder[0].after,390.1);
console.log('Passed waterway sand: 270 batch generations, 180 isolated powder generations, 100 varied powder cases, MB branches, exact mass/precision checks, source template coverage, DOM navigation, live editing, autosave and print gating.');
