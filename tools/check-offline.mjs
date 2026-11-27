import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {JSDOM,VirtualConsole} from 'jsdom';
const filename=process.argv[2]??new URL('../source/dist/training-offline.html',import.meta.url);
const html=await readFile(filename,'utf8');
for(const page of ['index','fine','cement','water','water-sand','water-cement']){
 const errors=[],vc=new VirtualConsole();let prints=0;let endpointClock;const saved=new Map();
 vc.on('jsdomError',e=>errors.push(e.message)).on('error',e=>errors.push(String(e)));
 const dom=new JSDOM(html,{url:pathToFileURL(path.resolve(typeof filename==='string'?filename:fileURLToPath(filename))).href+'#'+page,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
  Object.defineProperty(w,'localStorage',{value:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)}});
  w.structuredClone=structuredClone;w.HTMLElement.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.print=()=>prints++;w.fetch=()=>{throw Error('Unexpected network request');};
 }});
 const w=dom.window,d=w.document,q=s=>d.querySelector(s);
 await new Promise(resolve=>w.addEventListener('load',resolve));
 for(let i=0;i<100&&!q("#content").children.length;i++)await new Promise(r=>setTimeout(r,10));
 assert.deepEqual(errors,[],page);
 assert.deepEqual([...d.querySelectorAll('.module-switch a')].map(a=>a.hash),['#index','#fine','#cement','#water','#water-sand','#water-cement'],page);
 q('button[data-view="generate"]').click();
 const action=q('.lab-generation-actions .primary,[data-action="generate"]');if(!action)console.log(d.body.textContent.slice(0,1100),errors);assert(action,page);action.click();
 assert(saved.size>0,page+' generated draft');
 if(page.endsWith('cement')){
  const state=JSON.parse([...saved.values()][0]).drafts.PO.state;
  const finals=state.setting.rows.filter(r=>r.stage==='final');
  assert.equal(finals[0].minute-state.setting.rows.filter(r=>r.stage==='initial').at(-1).minute,30,page);
  assert(finals.length>(page==='water-cement'?3:2));
  const endpoint=finals.find(r=>r.ring&&r.small<=1&&!r.confirm);
  const endpointConfirms=finals.filter(r=>r.confirm&&r.small<=1);
  assert.equal(endpointConfirms.length,page==='water-cement'?2:1);
  assert(endpointConfirms.every(r=>r.minute===endpoint.minute));
  if(page==='water-cement'){
   const time=new Date(Date.parse(state.setting.start)+endpoint.minute*60000);
   endpointClock=[time.getHours(),time.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':');
  }
  q('[data-view=record]').click();q('[data-tab=setting]').click();assert(!q('[data-action=add-final]').disabled);
  const gap=endpoint.minute-finals.filter(r=>r.minute<endpoint.minute).at(-1).minute;
  assert(gap>=5&&gap<=10,page);
  q('[data-tab=flow]').click();
  assert.deepEqual([...d.querySelectorAll('input[data-path^="flow."]')].map(el=>el.dataset.path),['flow.diameters.0','flow.diameters.1','flow.duration']);
  assert.equal(q('[data-path="flow.duration"]').value,state.flow.duration);
  assert(q('output[data-result="flow"]').value);
  assert(!q('[data-path="projectFlowMin"]'));
  const duration=q('[data-path="flow.duration"]');
  duration.value='5:50.83';
  duration.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.equal(JSON.parse([...saved.values()][0]).drafts.PO.state.flow.duration,'5:50.83');
 }
 q('[data-view="preview"]').click();
 assert(q('.sheet-cell'),page+' missing record');
 if(page.endsWith('cement'))assert([...d.querySelectorAll('.sheet-cell')].some(el=>el.textContent==='5:50.83'));
 if(endpointClock)assert.equal([...d.querySelectorAll('.sheet-cell')].filter(el=>el.textContent===endpointClock).length,3,page+' endpoint time in template');
 const print=q('[data-action=print],[data-print]');assert(print&&!print.disabled,page+' print');print.click();
 assert.equal(prints,1,page);assert.deepEqual(errors,[],page);
 w.close();console.log(page+' local file generation, preview and print command passed');
}
