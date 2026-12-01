import {mountWorkbench, activateWorkbenchView, recordLayout, methodActions, generationActions, previewActions, complementSievePercent, cumulativeSieveField} from './workbench.js?v=4';
import {dryingAdoptedPath, restoreDryingRecords} from './calc.js?v=8';
import {TYPES, LABELS, SIEVES, DECIMALS, UNITS, ENGINEERING, CUP, VOLUME, WASH_MASS, CLAY_MASS, MB_MASS, CHLORIDE_MASS, BOTTLES,
  DENSITY_TEMPERATURE, MB_MAX_ADDITIONS, available, basis, calculate, generate, mbAdditions, powderLimit,
  ranges, sample, sandClass, sieveMass, starterTargets, defaultTiming} from './water-sand-calc.js?v=3';
import {esc, fmt} from './fine-template-view.js?v=2';
import {previewHtml} from './water-sand-template-view.js?v=4';

const $ = selector => document.querySelector(selector);
const key = 'waterway-sand-training-v1';
const types = Object.keys(TYPES);
const TYPE_CHOICES = Object.entries(TYPES);
const BASIS_CHOICES = [['jts','JTS 202—2011'],['gb','GB/T 14684—2022']];
const CATEGORY_CHOICES = [['I','Ⅰ类'],['II','Ⅱ类'],['III','Ⅲ类']];
const NOTES = {
  sieve:['JTS/T 236—2019 · 6.2','干筛两组。模拟生成每组损耗 0～2 g。分计和单次累计筛余保留一位，平均累计筛余取整数。前后质量差不超过 1%，细度模数差不超过 0.20。'],
  density:['JTS/T 236—2019 · 6.3.2',`容量瓶法。模拟生成的静置前后水温均为 ${DENSITY_TEMPERATURE} ℃。烘干质量通常 300.0 g，偶尔 300.2～300.3 g。瓶加水从 ${BOTTLES.join('、')} g 中取两个不同基准，各浮动 ±0.2 g。结果修约至 10 kg/m³。`],
  bulk:['JTS/T 236—2019 · 6.5','制备不少于 3 L，松散堆积试验两组。容量筒质量 0.384 kg，容积 1.013 L。单值与平均值均修约至 10 kg/m³。'],
  mud:['JTS/T 236—2019 · 6.7.2','每份 400.0 g，用公称 1.25 mm 和 80 μm 套筛水洗。浸泡 2 h，两次单值差不超过 0.5 个百分点。'],
  clay:['JTS/T 236—2019 · 6.8','公称 1.25 mm 筛上料每份 200.0 g，浸泡 24 h，在公称 630 μm 筛上淘洗后称恒重。'],
  chloride:['JTS/T 236—2019 · 6.13.1','硝酸银滴定法，样品一次滴定，试样固定 500 g。生成的空白消耗体积为 1.9～2.1 mL，结果保留三位小数。模拟时从能修约到目标结果的滴定读数中随机取值。'],
  mb:['JTS/T 236—2019 · 6.15.3.1',`试样 200 g，模拟生成最多加液 ${MB_MAX_ADDITIONS} 次。每次加液占一行，逐分钟复查结果记在本行。色晕持续 5 min 确认终点。`],
  powder:['按含泥量水洗法执行','每份固定 400.0 g，浸泡 2 h，水洗后烘干至恒重。按质量损失计算，结果保留一位小数，两次单值差不超过 0.5 个百分点。']
};
const manuals = {
  jts236:'https://jtst.mot.gov.cn/hb/search/stdHBView?id=cd006312e2eeb2f7782cfe474f683249',
  jts202:'https://jtst.mot.gov.cn/hb/search/stdHBView?id=efd47292dab404fcbf0eae2e702ee117',
  gb:'https://openstd.samr.gov.cn/bzgk/std/newGbInfo?hcno=BFD788F1742125DC8E9922E38F6167BD'
};

mountWorkbench('water-sand');
const templates = await fetch('./water-sand-templates.json?v=3').then(response=>{
  if (!response.ok) throw Error('原始记录表样加载失败。');
  return response.json();
}).catch(error=>{
  $('#content').textContent=error.message;
  throw error;
});

function ensureTiming(s) {
  const defs = defaultTiming();
  s.timing ??= {};
  for (const k of ['density','mud','clay','powder']) {
    s.timing[k] = { soak: s.timing[k]?.soak || defs[k].soak, dry: s.timing[k]?.dry || defs[k].dry };
  }
  return s;
}

function newDraft(type) {
  const draft = sample(type);
  draft.targets.mode = 'passing';
  return draft;
}

let drafts={}, type='natural', view='generate', tab='sieve', preview='selected', previous=null, notice='', failed=false;
try {
  const saved=JSON.parse(localStorage.getItem(key));
  for (const candidate of types) {
    const draft=saved?.drafts?.[candidate];
    if (draft?.state?.meta?.type!==candidate || !Array.isArray(draft.state.selected) ||
        !draft.state.selected.every(k=>available(candidate).includes(k)) || !Array.isArray(draft.targets?.passing)) continue;
    try { ensureTiming(restoreDryingRecords(draft.state, ['density','mud','clay','powder'])); calculate(draft.state); draft.targets.mode='passing'; drafts[candidate]=draft; } catch {}
  }
  if (types.includes(saved?.type)) type=saved.type;
} catch {}
drafts[type] ??= newDraft(type);
let {state,targets}=drafts[type];

function save() {
  drafts[type]={state,targets};
  try {
    localStorage.setItem(key,JSON.stringify({type,drafts}));
    $('#save-status').textContent='草稿已自动保存';
  } catch {
    $('#save-status').textContent='当前浏览器无法保存草稿';
  }
}

function toast(message) {
  const el=$('#toast');
  el.textContent=message;
  el.style.display='block';
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>el.style.display='none',3200);
}

function set(object,path,value) {
  const fields=path.split('.');
  const field=fields.pop();
  for (const segment of fields) object=object[segment];
  object[field]=value;
}

const options=(values,current)=>values.map(([value,label])=>`<option value="${value}" ${String(value)===String(current)?'selected':''}>${esc(label)}</option>`).join('');
const select=(label,path,value,values)=>`<label class="field">${label}<select data-path="${path}">${options(values,value)}</select></label>`;
const numeric=(label,path,value,decimals=1)=>`<input aria-label="${esc(label)}" data-path="${path}" type="number" step="${10**-decimals}" value="${value===''?'':fmt(value,decimals)}">`;
const computed=(path,value,decimals=1)=>`<span class="numeric" data-calc="${path}" data-decimals="${decimals}">${fmt(value,decimals)}</span>`;
const cell=value=>`<td>${value}</td>`;
const result=value=>`<td class="result">${value}</td>`;
const row=values=>`<tr>${values.join('')}</tr>`;
const table=(heads,body)=>`<div class="table-wrap"><table class="data-table sand-table"><thead><tr>${heads.map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
const card=(title,body)=>`<section class="card"><div class="card-head"><h2>${title}</h2></div><div class="card-body">${body}</div></section>`;

function conditions() {
  const m=state.meta;
  return [
    ...(type==='natural'?[select('判定依据','meta.basis',m.basis,BASIS_CHOICES)]:[]),
    select('级配区','meta.zone',m.zone,[[1,'Ⅰ区'],[2,'Ⅱ区'],[3,'Ⅲ区']]),
    m.basis==='gb'?select('技术类别','meta.category',m.category,CATEGORY_CHOICES):
      select('工程条件','meta.engineering',m.engineering,Object.entries(ENGINEERING).map(([id,[label]])=>[id,label])),
    ...(type==='natural'?[select('筛分试样规格','meta.extraFine',m.extraFine,[[false,'常规砂（500 g）'],[true,'特细砂（250 g）']])]:[])
  ].join('');
}

function parameterPicks(showReset=true) {
  return `<section class="card nonprint"><div class="card-body parameter-picks">${available(type).map(k=>
    `<label><input type="checkbox" data-pick="${k}" ${state.selected.includes(k)?'checked':''}> ${LABELS[k]}</label>`).join('')}
    ${showReset?'<button class="btn small" data-action="defaults">恢复默认参数</button>':''}</div></section>`;
}

function metaCard() {
  return card('试验条件',`<div class="field-grid">${conditions()}</div>`);
}

function sieveForm(o) {
  const x=o.sieve;
  const body=SIEVES.map((label,i)=>row([
    cell(label),
    ...state.sieve.groups.flatMap((group,g)=>[
      cell(numeric(`第${g+1}组 ${label}筛余质量`,`sieve.groups.${g}.rows.${i}`,group.rows[i],0)),
      result(computed(`sieve.groups.${g}.rows.${i}.fraction`,x.groups[g].rows[i].fraction)),
      result(i===6?'/':computed(`sieve.groups.${g}.rows.${i}.cumulative`,x.groups[g].rows[i].cumulative))
    ]),
    result(i===6?'/':computed(`sieve.cumulative.${i}`,x.cumulative[i],0)),
    result(i===6?'/':computed(`sieve.passing.${i}`,x.passing[i],0)),
    cell(i===6?'/':ranges(state.meta)[i].join('～'))
  ]));
  for (const [label,prop,decimals] of [['筛余合计 / g','total',0],['前后差 / g','loss',0],['前后差 / %','lossPct',1]]) {
    body.push(row([cell(label),...x.groups.flatMap((g,i)=>[result(computed(`sieve.groups.${i}.${prop}`,g[prop],decimals)),cell('/'),cell('/')]),cell('/'),cell('/'),cell('/')]));
  }
  return `<div class="rule-note">两组试样质量均为 <strong>${sieveMass(state.meta)} g</strong>，筛孔列为方孔筛实际孔径。</div>`+table(
    ['筛孔 / mm','第1组筛余 / g','分计 / %','累计 / %','第2组筛余 / g','分计 / %','累计 / %','平均累计 / %','平均通过 / %','累计范围 / %'],body);
}

function timingFields(k) {
  const t = state.timing?.[k] ?? defaultTiming()[k];
  const soak = k==='powder' ? '' : `<label class="field">浸泡时间<input type="text" aria-label="${LABELS[k]}浸泡时间" data-path="timing.${k}.soak" value="${esc(t.soak)}"></label>`;
  const dry = `<label class="field">烘干时间<input type="text" aria-label="${LABELS[k]}烘干时间" data-path="timing.${k}.dry" value="${esc(t.dry)}"></label>`;
  return `<div class="card-body field-grid">${soak}${dry}</div>`;
}

function densityForm(o) {
  return timingFields('density') + table(['组次','第一次烘干称量 / g','第二次烘干称量 / g（恒重）','瓶＋水 / g','瓶＋水＋砂 / g','静置前 / ℃','静置后 / ℃','温度修正系数'],
    state.density.map((r,i)=>row([cell(i+1),
      ...r.checks.map((mass,j)=>cell(numeric(`第${i+1}组第${j+1}次烘干称量`,`density.${i}.checks.${j}`,mass))),
      ...Object.entries({bottle:'瓶加水',full:'瓶水砂',t1:'静置前水温',t2:'静置后水温'}).map(([field,label])=>
        cell(numeric(`第${i+1}组${label}`,`density.${i}.${field}`,r[field],field.startsWith('t')?0:1))),
      result(computed(`density.rows.${i}.alpha`,o.density.rows[i].alpha,3))])));
}

function bulkForm(o) {
  return table(['组次','空筒质量 / kg','容量筒容积 / L','容量筒＋砂 / kg'],state.bulk.map((r,i)=>row([
    cell(i+1),cell(fmt(CUP,3)),cell(fmt(VOLUME,3)),cell(numeric(`第${i+1}组容量筒加砂质量`,`bulk.${i}.full`,r.full,3))
  ])))+`<div class="rule-note">空隙率 ${computed('bulk.voids',o.bulk.voids,0)}%（按表观密度与堆积密度计算）</div>`;
}

function washForm() {
  const mass=tab==='clay'?CLAY_MASS:WASH_MASS;
  const count=tab==='mud'&&state.meta.basis==='jts' ?
    `<div class="card-body"><label class="field">用于判定的总含泥量 / %（按项目口径填写）${numeric('用于判定的总含泥量','meta.totalMud',state.meta.totalMud??'')}</label></div>` : '';
  return timingFields(tab)+count+table(['组次','试验前烘干质量 / g','第一次烘干称量 / g','第二次烘干称量 / g','恒重采用值 / g'],state[tab].map((r,i)=>row([
    cell(i+1),cell(`<span data-before="${tab}">${fmt(mass)}</span>`),...r.checks.map((v,j)=>cell(numeric(`第${i+1}组第${j+1}次称量`,`${tab}.${i}.checks.${j}`,v))),
    result(computed(`${tab}.after.${i}`,r.after))
  ])));
}

function chlorideForm() {
  const r=state.chloride;
  return table(['试验方法','试样质量 / g','硝酸银浓度 / mol/L','试样滴定 / mL','空白试验 / mL'],[row([
    cell('硝酸银滴定法'),cell(CHLORIDE_MASS),cell(numeric('硝酸银标准溶液浓度','chloride.concentration',r.concentration,4)),
    cell(numeric('试样消耗体积','chloride.solution',r.solution)),cell(numeric('空白消耗体积','chloride.blank',r.blank))
  ])]);
}

function mbForm(o) {
  const {additions}=o.mb;
  const overLimit=additions.length>MB_MAX_ADDITIONS ? '。旧草稿已超出当前模拟上限，可重新生成本项。' : '';
  return `<div class="rule-note">试样质量 ${MB_MASS} g · 加液 ${additions.length} 次 · 累计加入 ${computed('mb.volume',o.mb.volume,0)} mL${overLimit}</div>
    <div class="card-body field-grid">
      <label class="field">粉末烘干前 / g${numeric('亚甲蓝粉末烘干前质量','mb.preDry',state.mb.preDry,2)}</label>
      <label class="field">粉末烘干后 / g${numeric('亚甲蓝粉末烘干后质量','mb.dry',state.mb.dry,2)}</label>
      <label class="field">粉末含水率 / %${computed('mb.moisture',o.mb.moisture)}</label>
      <label class="field">配制 1 L 所需粉末 / g${computed('mb.required',o.mb.required,2)}</label>
    </div>`+table(['加液次数','加液 / mL','加液后搅拌 / min','色晕复查结果','操作'],additions.map(({index,dose,time,outcome,label},i)=>row([
      cell(i+1),
      cell(`<select aria-label="第${i+1}次加液量" data-path="mb.steps.${index}.dose">${options(Number(dose)===0?[[0,0],[2,2],[5,5]]:[[2,2],[5,5]],dose)}</select>`),
      cell(numeric(`第${i+1}次搅拌时间`,`mb.steps.${index}.time`,time,0)),
      cell(`<select class="mb-outcome" aria-label="第${i+1}次色晕复查结果" data-mb-observation="${i}">${options([
        [-1,'无色晕'],[0,outcome===0?label:'有色晕，待复查'],...[1,2,3,4,5].map(minute=>[minute,`第 ${minute} min 消失`]),[6,'持续 5 min']
      ],outcome)}</select>`),
      cell(`<button type="button" class="btn small" aria-label="删除第${i+1}次加液" data-remove-step="${i}">删除</button>`)
    ])))+`<div class="card-body"><button type="button" class="btn small" data-action="add-step" ${additions.length>=MB_MAX_ADDITIONS?'disabled':''}>添加加液记录</button></div>`;
}

function setMbObservation(index,outcome) {
  const {index:start,checks}=mbAdditions(state.mb.steps)[index];
  state.mb.steps[start].halo=outcome>=0;
  const minutes=outcome===6?5:Math.max(0,outcome);
  const observations=Array.from({length:minutes},(_,i)=>({dose:0,time:1,halo:outcome===6||i+1<outcome}));
  state.mb.steps.splice(start+1,checks.length,...observations);
}

function resultsTable(o) {
  const x=o[tab];
  const one=x.values.length===1, units=UNITS[tab];
  const decimals=tab==='sieve'?2:DECIMALS[tab];
  const headers=one?['试验项目','最终结果']:['试验项目','第一次单值','第二次单值','最终平均值'];
  const data=one?[result(computed(`${tab}.value`,x.value,DECIMALS[tab]))]:[
    ...x.values.map((value,i)=>result(computed(`${tab}.values.${i}`,value,decimals))),
    `<td class="result final-average" data-result="${tab}">${computed(`${tab}.value`,x.value,DECIMALS[tab])}</td>`
  ];
  return table(headers,[row([cell((tab==='sieve'?'细度模数':LABELS[tab])+(units?' / '+units:'')),...data])])+
    `<div class="parallel-note" id="sand-method-note">${methodNote(o)}</div>`;
}

function methodNote(o) {
  const x=o[tab];
  const difference=x.limit?`两次差值 ${fmt(x.diff,tab==='sieve'?2:DECIMALS[tab])}，允许差 ≤ ${x.limit}。 `:'';
  const description=tab==='sieve'?`${sandClass(x.value)}。 `:'';
  const max=tab==='powder'?powderLimit(o.mb.value,state.meta.category):undefined;
  const powder=Number.isFinite(max)&&!o.issues.some(x=>x.key==='mb')?`按当前 MB ${fmt(o.mb.value)} g/kg，石粉含量限值 ≤ ${fmt(max)}%。 `:'';
  return difference+description+powder+x.status;
}

function record(o) {
  const [code,note]=NOTES[tab];
  const form={sieve:sieveForm,density:densityForm,bulk:bulkForm,mud:washForm,clay:washForm,chloride:chlorideForm,mb:mbForm,powder:washForm}[tab];
  const method=`<section class="card"><div class="tabs" aria-label="试验项目">${available(type).map(k=>
      `<button data-tab="${k}" aria-pressed="${k===tab}" class="${k===tab?'active':''}">${LABELS[k]}</button>`).join('')}</div>
      <div class="method-head"><div><h3>${LABELS[tab]}</h3><p>${['mb','chloride'].includes(tab)?'一次试验':'两次平行试验'} · 输入即计算</p></div><span class="method-tag">${code}</span></div>
      <div class="rule-note">${note}</div>${methodActions(`data-generate="${tab}"`,`data-preview="${tab}"`,`data-edit-target="${tab}"`)}
      ${form(o)}${resultsTable(o)}</section>`;
  return recordLayout(parameterPicks()+metaCard()+method,`<div id="sand-side">${side(o)}</div>`);
}

function side(o) {
  const issues=o.issues.filter(x=>state.selected.includes(x.key)||x.key===tab);
  const resultItems=state.selected.map(k=>{
    const x=o[k];
    return `<div class="result-item"><span>${LABELS[k]}</span><div><strong>${fmt(x.value,DECIMALS[k])}</strong><span class="unit">${UNITS[k]}</span></div></div>
      <div class="lab-result-status">${x.status}</div>`;
  });
  return `<aside class="right-column"><section class="card side-card"><h3>试验结果</h3><p class="side-caption">当前所选参数</p>${resultItems.join('')||'<p>请选择试验参数。</p>'}</section>
    <section class="card side-card"><div class="check-header"><h3>记录校验</h3><span class="check-count">${issues.length} 项</span></div>
    ${issues.map(x=>`<div class="issue"><strong>${LABELS[x.key]}</strong>${esc(x.message)}</div>`).join('')||'<p class="empty-check">所选记录通过称量与计算校验。</p>'}</section></aside>`;
}

function targetInput(k,label,value,decimals,step) {
  return `<label class="field">${label}<input id="target-${k.replace('.','-')}" aria-label="${label}" data-target="${k}" type="number" step="${step??10**-decimals}" value="${value===''?'':fmt(value,decimals)}"></label>`;
}

function generation() {
  const mode=`<label class="field">筛分目标方式<select data-target="mode">${options([['fm','细度模数'],['passing','逐筛平均累计筛余率']],targets.mode)}</select></label>`;
  const sieveRanges=ranges(state.meta);
  const grading=targets.mode==='fm'?targetInput('sieve','目标细度模数',targets.sieve,1):SIEVES.slice(0,6).map((size,i)=>
    cumulativeSieveField(size,complementSievePercent(targets.passing[i]),sieveRanges[i],0,`id="target-passing-${i}" data-target="passing.${i}"`)).join('');
  const sieve=card('筛分生成条件',`<div class="field-grid">${conditions()}${mode}${grading}</div><div class="sand-target-action"><button class="btn small" data-generate="sieve">生成本项数据</button></div>`);
  return `<div class="lab-generation-panel">${parameterPicks()}
    ${generationActions('data-generate="selected"',`<button class="btn" data-action="undo" ${previous?'':'disabled'}>撤销上次操作</button>`)}
    ${notice?`<div class="generation-log ${failed?'generation-error':''}" role="status">${esc(notice)}</div>`:''}</div>`+
    sieve+card('目标结果',`<div class="target-grid">${available(type).filter(k=>k!=='sieve').map(k=>
      `<div class="target-box">${targetInput(k,`${LABELS[k]} / ${UNITS[k]}`,targets[k],DECIMALS[k],['density','bulk'].includes(k)?10:undefined)}
       <button class="btn small" data-generate="${k}">生成本项数据</button></div>`).join('')}</div>`);
}

function previewView(o) {
  const keys=preview==='selected'?state.selected:[preview];
  const choices=[['selected','当前所选项目'],...available(type).map(k=>[k,LABELS[k]])];
  return previewActions(`<label>预览范围 <select id="preview-scope">${options(choices,preview)}</select></label>`,'data-action="print"',
    '<button class="btn" data-view="record">返回原始记录</button>')+
    (keys.length?'<div class="template-stack sand-preview">'+previewHtml(templates,state,o,keys)+'</div>':card('请选择试验项目',parameterPicks(false)));
}

function rulesView() {
  return card('检测依据',`<ul class="sand-rules">${available(type).map(k=>`<li><strong>${LABELS[k]}</strong> · ${NOTES[k].join(' — ')}</li>`).join('')}</ul>
    <p><a href="${manuals.jts236}" target="_blank" rel="noopener">JTS/T 236—2019 原文</a></p>`)+card('判定依据',
    `<p>当前采用 ${basis(state.meta)}。页面结论适用于所选试验项目。</p>
    ${state.meta.basis==='jts'?`<p>${ENGINEERING[state.meta.engineering][0]}，总含泥量限值 ${fmt(ENGINEERING[state.meta.engineering][1])}%，其中泥块含量按表 4.2.1 判定。天然砂含泥量单独记录。按项目口径确认总含泥量后，可在含泥量填写页输入用于判定的数值。海砂氯离子限值按胶凝材料质量计。</p>`:''}
    ${type==='natural'?'':'<p>石粉试验采用已确认的 400.0 g 水洗法，限值按 GB/T 14684—2022 表 4，随实测 MB 和类别切换。</p>'}
    <p><a href="${manuals.jts202}" target="_blank" rel="noopener">JTS 202—2011 原文</a> · <a href="${manuals.gb}" target="_blank" rel="noopener">GB/T 14684—2022 官方信息</a></p>`);
}

function render() {
  activateWorkbenchView(view);
  $('#context-summary').textContent=`${state.meta.zone}区 · ${basis(state.meta)} · ${state.selected.length} 项试验`;
  document.body.classList.toggle('sand-print',view==='preview');
  const out=calculate(state);
  $('#content').innerHTML={record,generate:generation,preview:previewView,rules:rulesView}[view](out);
}

function refreshRecord() {
  if (view!=='record') return;
  const o=calculate(state);
  for (const element of document.querySelectorAll('[data-calc]')) {
    const path=element.dataset.calc;
    const v=path.includes('.after.')?state[tab][Number(path.split('.').at(-1))].after:path.split('.').reduce((obj,k)=>obj?.[k],o);
    element.textContent=fmt(v,Number(element.dataset.decimals));
  }
  $('#sand-method-note').textContent=methodNote(o);
  $('#sand-side').innerHTML=side(o);
}

function runGenerate(selection) {
  try {
    const selected=selection==='selected'?state.selected:[selection];
    const next=generate(state,targets,selected);
    previous=state;
    state=next;
    notice='已生成'+selected.map(k=>LABELS[k]).join('、')+'原始记录。';
    failed=false;
    save();
    toast(notice);
  } catch (error) {
    notice=error.message;
    failed=true;
    toast(notice);
  }
  render();
}

function updateValue(element) {
  const {path,target}=element.dataset;
  const value=element.type==='number'?(element.value===''?'':element.valueAsNumber):element.value;
  if (target) set(targets,target,target.startsWith('passing.')?complementSievePercent(value):value);
  if (path) {
    const boolean=path==='meta.extraFine';
    const converted=boolean? value==='true' : path.endsWith('.dose') ? Number(value) : value;
    set(state,path,converted);
    const adopted=dryingAdoptedPath(path);
    if (adopted) set(state,adopted,converted);
  }
}

document.addEventListener('input',event=>{
  const el=event.target;
  if (el.matches('select')) return;
  if (el.dataset.path||el.dataset.target) {
    updateValue(el);
    save();
    refreshRecord();
  }
});

document.addEventListener('change',event=>{
  const el=event.target;
  if (el.id==='sand-type') {
    type=el.value;
    drafts[type] ??=newDraft(type);
    ({state,targets}=drafts[type]);
    if (!available(type).includes(tab)) tab='sieve';
    if (!available(type).includes(preview)) preview='selected';
    previous=null;
    notice='';
  } else if (el.id==='preview-scope') {
    preview=el.value;
  } else if (el.dataset.mbObservation!==undefined) {
    setMbObservation(Number(el.dataset.mbObservation),Number(el.value));
  } else if (el.dataset.pick) {
    const id=el.dataset.pick;
    if (el.checked) state.selected=available(type).filter(k=>k===id || state.selected.includes(k));
    else state.selected=state.selected.filter(k=>k!==id);
  } else if ((el.dataset.path||el.dataset.target)&&el.matches('select')) {
    updateValue(el);
    if (['meta.zone','meta.basis'].includes(el.dataset.path)) targets.passing=starterTargets(state.meta).passing;
    if (el.dataset.path?.startsWith('mb.')) {
      save();
      refreshRecord();
      return;
    }
  } else return;
  save();
  render();
});

document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if (!button || button.form?.method==='dialog') return;
  const {action,generate:requested,view:next,tab:method,preview:scope,editTarget,removeStep}=button.dataset;
  if (requested) return runGenerate(requested);
  if (next) view=next;
  else if (method) tab=method;
  else if (scope||button.id==='preview-btn') { view='preview'; preview=scope||'selected'; }
  else if (editTarget) { view='generate'; }
  else if (button.id==='load-sample') { $('#sample-dialog').showModal(); return; }
  else if (action==='print') {
    const keys=preview==='selected'?state.selected:[preview];
    if (!keys.length) { toast('请勾选要打印的项目。'); return; }
    if (calculate(state).issues.some(x=>keys.includes(x.key))) { toast('请先修正所选项目的原始记录。'); return; }
    window.print();
    return;
  }
  else if (action==='defaults') state.selected=available(type);
  else if (action==='undo'&&previous) { state=previous; previous=null; notice='已恢复生成前的原始记录。'; failed=false; }
  else if (action==='add-step') {
    if (mbAdditions(state.mb.steps).length>=MB_MAX_ADDITIONS) return;
    state.mb.steps.push({dose:5,time:1,halo:false});
  } else if (removeStep!==undefined) {
    const {index,checks}=mbAdditions(state.mb.steps)[Number(removeStep)];
    state.mb.steps.splice(index,1+checks.length);
  }
  else return;
  save();
  render();
  if (editTarget) $(`#target-${editTarget==='sieve'&&targets.mode==='passing'?'passing-0':editTarget}`)?.focus();
});

$('#sample-dialog').addEventListener('close',()=>{
  if ($('#sample-dialog').returnValue!=='load') return;
  previous=state;
  ({state,targets}=newDraft(type));
  notice='已载入当前砂种的培训样板。';
  failed=false;
  save();
  render();
  toast(notice);
});

$('#sand-type').innerHTML=options(TYPE_CHOICES,type);
render();
