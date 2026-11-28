import {mountWorkbench, activateWorkbenchView, recordLayout, methodActions, generationActions, previewActions, complementSievePercent, cumulativeSieveField} from './workbench.js?v=4';
import {GRADES,LIMITS,SAMPLE,TRAINING_CONSTRAINTS,clone,calculate,generate,roundEven,minMass,setRules,mean,finite,restoreDryingRecords,dryingAdoptedPath,formatIntervalDisplay,syncDryTime,defaultTiming} from './calc.js?v=5';
import {sieveSizes,sieveProfile,defaultSieveTargets,MAX_TO_GRADE,upgradeSieveRecord,resetSieveForProfile,SIEVE_PROFILES} from './sieve-profiles.js?v=5';
import {MASS_DECIMALS,RESULT_DECIMALS,inputDecimals,formatNumber,formatInput} from './precision.js?v=5';
mountWorkbench('coarse');
const RULES=await fetch('./method-rules.json?v=8').then(r=>r.json());const TEMPLATES=await fetch('./templates.json?v=4').then(r=>r.json());
setRules({...Object.fromEntries(Object.entries(RULES.minimumMassPerSpecimenG).map(([k,v])=>[k+'Min',v])),sieveLoss:.5,clayDiff:1,crushGroups:2});
const labels={sieve:'筛分',density:'表观密度',mud:'含泥量',clay:'泥块含量',crush:'压碎值',needle:'针片状'};const methods={sieve:'T 0302—2024',density:'T 0304—2024',mud:'T 0310—2005',clay:'T 0310—2005',crush:'T 0316—2024',needle:'T 0311—2005'};
const projectKeys=Object.keys(labels);
let selectedProjects=[...projectKeys],lastGeneratedProjects=[];
let state=initial(),view='generate',tab='sieve',result,targets={density:2.700,mud:.6,clay:.2,crush:8,needle:8.2,...defaultSieveTargets(state.meta)},genMessage='',genStatus='idle',previewScope='all',generationCount=0;const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function ensureTiming(a){const defs=defaultTiming();a.timing??={};for(const k of ['density','mud','clay']){a.timing[k]={soak:a.timing[k]?.soak||defs[k].soak,dry:a.timing[k]?.dry||defs[k].dry};a[k].forEach(r=>{if(!r.interval&&r.interval!==0)r.interval=a.timing[k].dry})}return a}
function initial(){try{let a=JSON.parse(localStorage.getItem('aggregate-lab-v1'));if(a&&validShape(a))return ensureTiming(upgradeSieveRecord(restoreDryingRecords(a)))}catch{}let a=clone(SAMPLE);for(const k of ['density','mud','clay'])a[k].forEach(r=>{if(k==='clay')r.prepared=r.before});return ensureTiming(upgradeSieveRecord(a))}
function validShape(a){return a?.meta&&['I','II','III'].includes(a.meta.category)&&GRADES[a.meta.grade]&&RULES.nominalMaximumMm.includes(Number(a.meta.max))&&a.sieve?.m?.length===2&&Array.isArray(a.sieve.rows)&&a.sieve.rows.length>=2&&a.sieve.rows.length<=14&&(!a.sieve.sizes||(a.sieve.sizes.length===a.sieve.rows.length&&a.sieve.sizes.at(-1)==='底'&&new Set(a.sieve.sizes).size===a.sieve.sizes.length&&a.sieve.sizes.slice(0,-1).every((z,i,arr)=>typeof z==='number'&&z>0&&(i===0||z<arr[i-1]))))&&a.sieve.rows.every(r=>Array.isArray(r)&&r.length===2&&r.every(x=>x===''||finite(x)&&Number(x)>=0))&&['density','mud','clay'].every(k=>Array.isArray(a[k])&&a[k].length===2&&a[k].every(r=>r&&typeof r==='object'&&[2,3].includes(r.checks?.length)))&&a.crush?.rows?.length===2&&a.crush.rows.every(r=>r&&typeof r==='object')&&a.needle?.rows?.length===6&&a.needle.rows.every(r=>r&&typeof r==='object')}
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function get(obj,path){return path.split('.').reduce((o,k)=>o?.[k],obj)}function put(obj,path,value){let a=path.split('.'),k=a.pop(),o=a.reduce((x,k)=>x[k],obj);o[k]=value}
function fmt(v,n=1){return formatNumber(v,n)}
function output(path,n=1){return `<span class="numeric" data-out="${path}" data-dec="${n}">${fmt(get(result,path),n)}</span>`}
function input(path,{step,min=0,small=false,fixed=false}={}){const n=inputDecimals(path),crushBefore=/^crush\.rows\.\d+\.before$/.test(path);return `<input aria-label="${esc(path)}" data-path="${path}" data-precision="${n}" type="number" min="${crushBefore?2660:min}" ${crushBefore?'max="2800"':''} step="${step??10**(-n)}" inputmode="${n?'decimal':'numeric'}" value="${esc(formatInput(get(state,path),path))}" ${small?'class="small-input"':''} ${fixed?'readonly':''}>`}
function durationInput(path){return `<input aria-label="${esc(path)}" data-path="${path}" type="text" class="duration-input" placeholder="9h25min" value="${esc(formatIntervalDisplay(get(state,path)))}">`}
function field(label,path,type='text',extra=''){return `<label class="field ${extra}">${label}<input data-path="${path}" type="${type}" value="${esc(get(state,path))}"></label>`}
function select(label,path,options){return `<label class="field">${label}<select data-path="${path}">${options.map(([v,t])=>`<option value="${v}" ${String(get(state,path))===String(v)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`}
function cardHead(no,title,right=''){return `<div class="card-head"><h2>${no?`<span class="step-no">${no}</span>`:''}${title}</h2>${right?`<small>${right}</small>`:''}</div>`}
function save(){try{localStorage.setItem('aggregate-lab-v1',JSON.stringify(state));$('#save-status').textContent='已自动保存 · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}catch{$('#save-status').textContent='当前浏览器存储不可用，请导出草稿'}}
function toast(msg){$('#toast').textContent=msg;$('#toast').style.display='block';clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').style.display='none',4500)}
function metadata(){return `<section class="card">${cardHead('','试验条件')}<div class="card-body field-grid">${select('公称最大粒径（mm）','meta.max',RULES.nominalMaximumMm.map(v=>[v,v+' mm']))}${select('粗集料类别 · 碎石','meta.category',[['I','Ⅰ类'],['II','Ⅱ类'],['III','Ⅲ类']])}</div></section>`}

function methodIntro(){let type=tab;return `<div class="method-head"><div><h3>${labels[type]}试验原始记录</h3><p>${type==='needle'?'规准仪法 · 一份试样':type==='density'?'网篮法 · 两份平行试样':type==='sieve'?'干筛法 · 两份平行试样':'两份平行试样'}</p></div><span class="method-tag">${methods[type]}</span></div><div class="rule-note">${type==='crush'?`培训正式试样 2660～2800 g，且与标定质量相差不超过 ${TRAINING_CONSTRAINTS.crushCalibrationTolerance} g。损耗 ≤0.5%，平行差≤平均值的10%。`:`每份制备试样 ≥ <strong>${minMass(type,state.meta.max)} g</strong>（公称最大粒径 ${state.meta.max} mm）。`}${type==='sieve'?` 模拟筛分损耗每组≤${TRAINING_CONSTRAINTS.sieveLossMaxG} g，规程损耗率≤0.5%。分计筛余以回收总质量为分母。`:''}${type==='density'?' 烘干恒重采用第二次称量。水温23±2℃，仅测表观密度可不称表干质量。':''}${type==='clay'?' 制备质量与4.75 mm筛上质量分开填写。':''}${type==='needle'?' 针状、片状颗粒分拣不重复计量。':''}</div>`}
function rangeLabel(z,kind='retained'){if(z==='底')return '/';const p=sieveProfile(state.meta),bounds=(kind==='passing'?p.passingPercentLimitsEquivalent:p.cumulativeRetainedPercentLimits)[z];return bounds?bounds[0]===bounds[1]?String(bounds[0]):bounds.join('～'):'无判定限值'}
function sieveForm(){const sizes=sieveSizes(state);return `<div class="rule-note">当前${state.meta.grade} mm ${sieveProfile(state.meta).classification}筛组：${sizes.map(z=>z==='底'?'筛底':z+' mm').join('、')}。${state.sieveMigrationNote?esc(state.sieveMigrationNote):'不要求称取未选用的中间筛；上限筛无筛余时请填0。'}</div><div class="input-inline">${[0,1].map(i=>`<label class="field">第${i+1}组干燥试样总量（g）${input('sieve.m.'+i,{step:1})}</label>`).join('')}</div><div class="table-wrap"><table class="data-table"><thead><tr><th rowspan="2">筛孔<br>mm</th><th rowspan="2">累计筛余<br>范围 %</th><th colspan="4">第一组</th><th colspan="4">第二组</th><th rowspan="2">平均通过<br>%</th></tr><tr>${[0,1].map(()=>'<th>筛余量 g</th><th>分计 %</th><th>累计 %</th><th>通过 %</th>').join('')}</tr></thead><tbody>${sizes.map((z,i)=>`<tr data-sieve="${z}"><td class="sieve-label">${z}</td><td class="sieve-range">${rangeLabel(z)}</td>${[0,1].map(g=>`<td>${input(`sieve.rows.${i}.${g}`,{step:1})}</td>${z==='底'?'<td>/</td><td>/</td><td>/</td>':`<td class="result">${output(`sieve.rows.${g}.${i}.fraction`,2)}</td><td class="result">${output(`sieve.rows.${g}.${i}.cum`,2)}</td><td class="result">${output(`sieve.rows.${g}.${i}.pass`,1)}</td>`}`).join('')}<td class="result">${z==='底'?'/':output('sieve.meanPass.'+i)}</td></tr>`).join('')}<tr class="summary-row"><td colspan="2">回收总量 g</td>${[0,1].map(g=>`<td colspan="4">${output('sieve.total.'+g,1)}</td>`).join('')}<td></td></tr><tr class="summary-row"><td colspan="2">损耗 g</td>${[0,1].map(g=>`<td colspan="4">${output('sieve.lossMass.'+g,0)}</td>`).join('')}<td></td></tr><tr class="summary-row"><td colspan="2">损耗率 %</td>${[0,1].map(g=>`<td colspan="4">${output('sieve.loss.'+g,2)}</td>`).join('')}<td></td></tr></tbody></table></div><div class="method-bottom"><span>分计、累计筛余率0.01% · 通过率0.1%</span><span data-text-out="sieveJudgment">${result.sieveJudgment}</span></div>`}
function parallelNote(type){const isDensity=type==='density';return `<div class="parallel-note">${isDensity?'表观相对密度差':'两次显示单值差'}：${output(type+'ParallelDiff',isDensity?3:1)}${isDensity?'':' 个百分点'}；${type==='crush'?'允许≤两次单值平均的10%＝':'允许≤'}${output(type+'ParallelLimit',isDensity||type==='crush'?3:1)}${isDensity?'':' 个百分点'}。模拟生成时在允许范围内随机变化，最终平均结果按目标匹配。</div>`}
function washForm(type){const clay=type==='clay';return `<div class="section-label">两次称量间隔 ≥3 h（模拟生成 9h～10h），质量变化 ≤0.1% 时采用第二次称量作为恒重。</div>
 <div class="table-wrap"><table class="data-table with-average"><thead><tr><th>组别</th>${clay?'<th>制备试样 g</th>':''}
 <th>${clay?'4.75 mm 筛上初始质量':'试验前烘干质量'} g</th><th>第一次烘干 g</th><th>第二次烘干 g<br>（恒重）</th><th>烘干时间</th>
 <th>${labels[type]} %</th><th>最终平均值 %</th></tr></thead><tbody>${[0,1].map(g=>`<tr><td>第${g+1}组</td>
 ${clay?`<td>${input(`clay.${g}.prepared`)}</td>`:''}<td>${input(`${type}.${g}.before`)}</td>
 <td>${input(`${type}.${g}.checks.0`)}</td><td>${input(`${type}.${g}.checks.1`)}</td>
 <td>${durationInput(`${type}.${g}.interval`)}</td><td class="result">${output(`${type}.${g}.value`,1)}</td>
 ${g===0?`<td class="result final-average" rowspan="2">${output(type+'Mean',1)}</td>`:''}</tr>`).join('')}</tbody></table></div>${parallelNote(type)}`}
function densityForm(){return `<div class="section-label">两次称量间隔 ≥3 h（模拟生成 9h～10h），质量变化 ≤0.1% 时采用第二次称量作为恒重。</div><div class="table-wrap"><table class="data-table with-average coarse-density-table"><thead><tr><th>组别</th><th>水中质量<br>g</th><th>第一次烘干<br>g</th><th>第二次烘干<br>g（恒重）</th><th>烘干时间</th><th>水温一<br>℃</th><th>水温二<br>℃</th><th>水密度<br>g/cm³</th><th>表观相对<br>密度</th><th>表观密度<br>g/cm³</th><th>最终平均值<br>g/cm³</th></tr></thead><tbody>${[0,1].map(g=>`<tr><td>第${g+1}组</td><td>${input(`density.${g}.wet`)}</td><td>${input(`density.${g}.checks.0`)}</td><td>${input(`density.${g}.checks.1`)}</td><td>${durationInput(`density.${g}.interval`)}</td>${['t1','t2'].map(t=>`<td><select data-path="density.${g}.${t}" aria-label="第${g+1}组${t==='t1'?'第一次':'第二次'}水温">${[21,22,23,24,25].map(v=>`<option value="${v}" ${state.density[g][t]==v?'selected':''}>${v}</option>`).join('')}</select></td>`).join('')}<td class="result">${output(`density.${g}.rho`,5)}</td><td class="result">${output(`density.${g}.relative`,3)}</td><td class="result">${output(`density.${g}.value`,3)}</td>${g===0?`<td class="result final-average" rowspan="2">${output('densityMean',3)}</td>`:''}</tr>`).join('')}</tbody></table></div>${parallelNote('density')}<div class="method-bottom"><span>表观相对密度平行差≤0.02 · 浸泡24±0.5 h</span><span>平均值 ${output('densityMean',3)} g/cm³</span></div>`}
function crushForm(){return `<div class="input-inline"><label class="field">金属筒标定试样质量（g）${input('crush.cal',{step:1})}</label>${select('加载方法','crush.loading',[['200','结构混凝土 · 200 kN / 3～5 min / 稳压5 s'],['400','一般方法 · 400 kN / 10 min ±30 s']])}</div><div class="rule-note">${state.crush.loading==='200'?'结构混凝土采用9.5～19 mm试样，剔除针片状颗粒。':'一般方法采用9.5～13.2 mm。本版不将400 kN结果套入结构混凝土的类别限值。'}准备三份约3000 g，其中一份用于标定，另两份正式试验。当前培训设置：试验前质量2660～2800 g，与标定质量相差不超过 ${TRAINING_CONSTRAINTS.crushCalibrationTolerance} g。</div><div class="table-wrap"><table class="data-table with-average"><thead><tr><th>组别</th><th>试验前 g</th><th>2.36 mm筛上 g</th><th>2.36 mm筛下 g</th><th>损耗率 %</th><th>压碎值 %</th><th>最终平均值 %</th></tr></thead><tbody>${state.crush.rows.map((r,g)=>`<tr><td>第${g+1}组</td>${['before','over','under'].map(k=>`<td>${input(`crush.rows.${g}.${k}`)}</td>`).join('')}<td class="result">${output(`crush.${g}.loss`,1)}</td><td class="result">${output(`crush.${g}.value`,1)}</td>${g===0?`<td class="result final-average" rowspan="2">${output('crushMean',0)}</td>`:''}</tr>`).join('')}</tbody></table></div>${parallelNote('crush')}<div class="method-bottom"><span>压碎值 = 筛下质量 /（筛上 + 筛下）×100</span><span>最终平均值 ${output('crushMean',0)} %</span></div>`}
const sizeLabels=['4.75～9.5','9.5～16','16～19','19～26.5','26.5～31.5','31.5～37.5'];
function needleForm(){return `<div class="rule-note needle-pattern-note">模拟生成分配：按粒级从小到大，针片状合计质量递减。4.75～9.5、9.5～16 mm片状＞针状；16～19、19～26.5 mm针状＞片状；26.5～31.5、31.5～37.5 mm均为0.0 g。未出现该粒级或目标为0时可均为0.0。手工数据不按此经验规律判废。</div><div class="input-inline"><label class="field">试样总质量（g）${input('needle.total')}</label></div><div class="table-wrap"><table class="data-table"><thead><tr><th>粒级 mm</th><th>针状质量 g</th><th>片状质量 g</th><th>针片状合计 g</th></tr></thead><tbody>${sizeLabels.map((s,i)=>`<tr><td>${s}</td><td>${input(`needle.rows.${i}.needle`)}</td><td>${input(`needle.rows.${i}.flake`)}</td><td class="result">${output('needle.'+i)}</td></tr>`).join('')}<tr class="summary-row"><td colspan="3">针片状总质量 g</td><td>${output('needleTotal',1)}</td></tr></tbody></table></div><div class="method-bottom"><span>仅一份试样；生成的非零针状/片状质量≥14.0 g，无该类颗粒时填0.0；这是培训设置，不是规程下限</span><span>针片状含量 ${output('needleMean')} %</span></div>`}
function graph(){const sizes=sieveSizes(state).slice(0,-1),v=result.sieve.meanPass.slice(0,-1);const w=220,h=130,x=i=>25+i*(180/Math.max(1,v.length-1)),y=z=>112-z*.85;const pts=v.filter(Number.isFinite).length===v.length?v.map((z,i)=>`${x(i)},${y(z)}`).join(' '):'';return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="当前筛组平均通过率曲线">${[0,50,100].map(z=>`<path d="M25 ${y(z)}H205" stroke="#e7eded"/><text x="19" y="${y(z)+3}" text-anchor="end" font-size="8" fill="#8aa09c">${z}</text>`).join('')}<polyline points="${pts}" fill="none" stroke="#278c7d" stroke-width="2"/>${v.map((z,i)=>Number.isFinite(z)?`<circle cx="${x(i)}" cy="${y(z)}" r="2.5" fill="#278c7d"/>`:'').join('')}${sizes.map((z,i)=>`<text x="${x(i)}" y="127" text-anchor="middle" font-size="8" fill="#8aa09c">${z}</text>`).join('')}</svg>`}
function side(){return `<div class="right-column"><div class="card side-card"><h3>试验结果</h3>${['density','mud','clay','crush','needle'].map(k=>`<div class="result-item"><span>${labels[k]}</span><div><strong>${fmt(result[k+'Mean'],k==='density'?3:k==='crush'?0:1)}</strong><span class="unit">${k==='density'?'g/cm³':'%'}</span></div></div>`).join('')}<div class="mini-tip">数值已按各方法规定精度显示；记录校验通过后再用于培训结果判读。</div></div><div class="card side-card chart-card"><h3>颗粒级配</h3><div class="chart-caption"><span>平均通过率 / %</span><span>筛孔 / mm</span></div>${graph()}<div class="chart-caption"><span>${state.meta.grade} mm</span><span class="badge ${result.sieveJudgment==='符合'?'':'bad'}">${result.sieveJudgment}</span></div></div><div class="card side-card"><div class="check-header"><h3>记录校验</h3><span class="check-count">${result.issues.length} 项提示</span></div>${result.issues.length?result.issues.map(x=>`<div class="issue"><strong>${labels[x.type]}</strong>${esc(x.msg)}</div>`).join(''):'<div class="empty-check">✓ 已通过本页质量、称量与平行试验校验。<br>实际操作条件仍需按规程执行。</div>'}</div><div class="legend-note">所有生成数据均为模拟培训数据。<br>系统不会提交到原检验检测网站。</div></div>`}
function recordView() {
 const actions = methodActions('data-action="generate-one"', 'data-action="preview-one"', 'data-action="generate-current"');
 const tabs = Object.entries(labels).map(([key,label]) =>
   `<button data-tab="${key}" class="${tab===key?'active':''}">${label}</button>`).join('');
 const form = ({sieve:sieveForm,density:densityForm,mud:()=>washForm('mud'),clay:()=>washForm('clay'),crush:crushForm,needle:needleForm})[tab]();
 const card = `<section class="card"><div class="tabs">${tabs}</div>${methodIntro()}${actions}${form}</section>`;
 const files = `<div class="file-actions"><button class="btn" data-action="export-json">导出草稿</button><button class="btn" data-action="import-json">导入草稿</button></div>`;
 return recordLayout(card,`<aside id="live-side">${side()}</aside>`,metadata(),files);
}
function projectPicks(){
 return `<div class="parameter-picks" role="group" aria-label="选择试验项目">${projectKeys.map(k=>
  `<label><input type="checkbox" data-select="${k}" ${selectedProjects.includes(k)?'checked':''}>${labels[k]}</label>`
 ).join('')}<button class="btn small" data-action="select-all">全选</button><button class="btn small" data-action="clear-selection">清空</button></div>`;
}
function generationControls(){
 return `<section class="card">${cardHead('','选择参数与试样条件')}<div class="card-body">
  ${projectPicks()}
  <div class="field-grid">${select('公称最大粒径（mm）','meta.max',RULES.nominalMaximumMm.map(v=>[v,v+' mm']))}</div>
  <p class="mini-tip" id="coarse-generation-hint">勾选需要批量生成的项目，也可在目标旁单独生成。称样质量按当前粒径自动取值。</p>
 </div></section>`;
}
function generationMessage(){return genMessage?`<div class="generation-log ${genStatus==='error'?'generation-error':''}" role="status">${esc(genMessage)} ${genStatus==='success'?'<button class="btn small" data-action="record">查看生成数据</button><button class="btn small" data-action="preview">预览所选原始记录</button>':''}</div>`:''}
function targetValue(value,precision){
 if(!finite(value))return '';
 return roundEven(value,precision)===value?fmt(value,precision):String(value);
}
function targetBox(k){
 const precision=RESULT_DECIMALS[k];
 const note=k==='needle'?'一份试样，非零针状、片状质量至少 14.0 g':'两份平行试样';
 return `<div class="target-box">
  <label for="target-${k}">${labels[k]} <span class="unit">${k==='density'?'g/cm³':'%'}</span></label>
  <input id="target-${k}" data-target="${k}" aria-label="目标${labels[k]}" type="number" min="0" step="${10**(-precision)}" value="${targetValue(targets[k],precision)}">
  <small>${precision?`保留${precision}位小数`:'最终值为整数'} · ${note}</small><br>
  <button class="btn small" data-generate-project="${k}" aria-label="生成${labels[k]}数据">生成本项数据</button>
 </div>`;
}
function sieveTargets(){
 const profile=sieveProfile(state.meta);
 const fields=profile.defaultSelectedSievesDescending.slice(0,-1).map((size,i)=>cumulativeSieveField(size,complementSievePercent(targets.passing[i]),profile.cumulativeRetainedPercentLimits[size],1,`data-pass="${i}"`)).join('');
 return `<section class="card">${cardHead('','筛分目标 · 平均累计筛余','筛孔减小，累计筛余不减')}<div class="card-body">
  <div class="field-grid">${fields}</div>
  <label class="allow-out-of-range"><input type="checkbox" id="allow-out-of-range" ${targets.allowOutOfRange?'checked':''}>允许超出级配范围的培训案例（仍校验累计筛余单调和质量守恒）</label>
  <p class="mini-tip">按整数克称量生成筛余质量。平均累计筛余与目标的显示偏差不超过0.1个百分点，生成后列出实际值。</p>
 </div><div class="method-actions lab-method-actions"><button class="btn small" data-generate-project="sieve" aria-label="生成筛分数据">生成本项数据</button></div></section>`;
}
function generateView(){
 const batch=`data-action="generate" aria-describedby="coarse-generation-hint" ${selectedProjects.length?'':'disabled'}`;
 return `<div class="lab-generation-panel">${generationControls()}${generationActions(batch)}${generationMessage()}</div>
  ${sieveTargets()}
  <section class="card">${cardHead('','其他项目的目标结果')}<div class="card-body fine-targets">
   <div class="target-grid">${projectKeys.filter(k=>k!=='sieve').map(targetBox).join('')}</div>
  </div></section>`;
}
function valuesForTemplates(){const sizes=sieveSizes(state),m=state.meta,o=result,baseInfo=`样品名称：${m.name}；样品规格：${m.grade} mm；样品编号：${m.sample}\n样品数量：${m.quantity||'/'}；样品状态：${m.status||'/'}；来样日期：${m.sampleDate||'/'}`;let a={},b={},c={};
 a.A1='XRJC/D2-02-01 · 第1页，共3页 · 模拟培训用';a.A4='检测单位名称：'+m.org;a.H4='记录编号：'+m.record;a.B5=m.project;a.B6=m.part;a.B7=baseInfo;a.B8=m.date;a.B10='模拟仪器：标准筛、振筛机、电子天平（培训用）';a.B12=fmt(state.sieve.m[0],0);a.F12=fmt(state.sieve.m[1],0);a.J11='平均';a.J13='通过率\n（%）';
 for(let i=0;i<14;i++){let row=15+i;a['A'+row]=i<sizes.length?sizes[i]:'/';for(let g=0;g<2;g++){let cols=g?['F','G','H','I']:['B','C','D','E'];let r=o.sieve.rows[g][i];a[cols[0]+row]=r?fmt(r.mass,0):'/';for(let j=1;j<4;j++)a[cols[j]+row]=r&&sizes[i]!=='底'?fmt(r[['mass','fraction','cum','pass'][j]],j===3?1:2):'/'}a['J'+row]=i<sizes.length-1?fmt(o.sieve.meanPass[i],1):'/'}
 for(let g=0;g<2;g++){let col=g?'F':'B';a[col+'29']=fmt(o.sieve.total[g],1);a[col+'30']=fmt(state.sieve.m[g]-o.sieve.total[g],1);a[col+'31']=fmt(o.sieve.loss[g],2)}a.A33='模拟培训数据，不作为实际检测依据。';a.A34='检测：培训练习　　记录：培训练习　　复核：/　　日期：'+m.date;
 b.A1='XRJC/D2-02-05 · 第2页，共3页 · 模拟培训用';b.C4=undefined;b.E4=m.org;b.Q4='记录编号：'+m.record;b.E5=m.project;b.E6=m.part;b.E7=baseInfo;b.E8=m.date;b.E10='模拟仪器：标准筛、105±5℃干燥箱、电子天平、浸水天平、恒温水槽（培训用）';
 for(let k of ['mud','clay']){let start=k==='mud'?14:19,pre=k==='mud'?11:16;b['G'+pre]=state.timing?.[k]?.soak||(k==='mud'?'2h5min':'24h8min');b['R'+pre]=syncDryTime(state[k],state.timing?.[k]?.dry);state[k].forEach((r,g)=>{let row=start+g;b['B'+row]=fmt(r.before,0);['G','I'].forEach((z,j)=>b[z+row]=finite(r.checks[j])?fmt(r.checks[j],0):'/');b['O'+row]=fmt(o[k][g].value,1)});b['T'+start]=fmt(o[k+'Mean'],1)}
 for(const row of [22,23,24,26,27,28,37,38])for(const col of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0,24))b[col+row]='/';b.B29='浸泡时间';b.G29=state.timing?.density?.soak||'22h5min+2h3min';b.R29=syncDryTime(state.density,state.timing?.density?.dry);
 state.density.forEach((r,g)=>{let row=33+g;b['B'+row]=fmt(r.wet,1);b['D'+row]='/';['F','H'].forEach((z,j)=>b[z+row]=finite(r.checks[j])?fmt(r.checks[j],1):'/');b['L'+row]=fmt(r.dry,1);b['N'+row]=fmt(r.t1,0);b['P'+row]=fmt(r.t2,0);b['R'+row]=fmt(o.density[g].rho,5);b['T'+row]=fmt(o.density[g].value,3);b['M'+(37+g)]=fmt(o.density[g].relative,3)});b.V33=fmt(o.densityMean,3);b.O37=fmt(mean(o.density.map(v=>v.relative)),3);b.A39='未启用：堆积密度、吸水率、空隙率等不在本次六参数功能内';b.P39='';b.A40='附加声明：模拟培训用。所有签字栏为练习占位，不作实际检验检测用途。';b.A41='检测：培训练习　记录：培训练习　复核：/　日期：'+m.date;
 c.A1='XRJC/D2-02-06 · 第3页，共3页 · 模拟培训用';c.C4=m.org;c.L4='记录编号：'+m.record;c.C5=m.project;c.C6=m.part;c.C7=baseInfo;c.C8=m.date;c.C10='模拟仪器：标准筛、万能材料试验机、压碎值测定仪、针片状规准仪、电子天平（培训用）';c.E11=state.crush.loading==='200'?'均匀施加荷载，3～5 min加至200 kN，稳压5 s后卸载':'均匀施加荷载，10 min±30 s加至400 kN，随即卸载';c.B14=state.crush.loading==='200'?'9.5～19':'9.5～13.2';c.C14=fmt(state.crush.cal,0);
 state.crush.rows.forEach((r,g)=>{let row=14+g;['E','G','I'].forEach((z,j)=>c[z+row]=fmt(r[['before','over','under'][j]],0));c['K'+row]=fmt(o.crush[g].loss,1);c['M'+row]=fmt(o.crush[g].value,1)});c.O14=fmt(o.crushMean,0);state.needle.rows.forEach((r,i)=>{const col=['E','G','I','K','M','O'][i];c[col+'17']=fmt(r.needle,1);c[col+'18']=fmt(r.flake,1);c[col+'19']=fmt(o.needle[i],1)});c.E20=fmt(state.needle.total,1);c.J20=fmt(o.needleTotal,1);c.O20=fmt(o.needleMean,1);c.A22='模拟培训用；针、片状质量为不重叠分拣结果。';c.A23='检测：培训练习　记录：培训练习　复核：/　日期：'+m.date;return [a,b,c]}
function renderTemplate(t,values,i){let xs=[0],ys=[0];t.columnWidths.forEach(w=>xs.push(xs.at(-1)+w));t.rowHeights.forEach(h=>ys.push(ys.at(-1)+h));let html=t.cells.map(cell=>{const style=t.styles[cell.style]||{},f=style.font||{},al=style.align||{},r=cell.r-1,c=cell.c-1;let v=Object.hasOwn(values,cell.ref)?values[cell.ref]:cell.value;if(cell.r>=4&&cell.r<=10||typeof v==='string'&&v.startsWith('检测：'))v='';let border='';for(let [edge,b] of Object.entries(style.borders||{}))if(b.style)border+=`border-${edge}:${b.style==='medium'?1.5:1}px solid ${b.color||'#000'};`;
 const numeric=typeof v==='number'||(typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v));let alignment=numeric?'right':al.horizontal==='left'?'left':al.horizontal==='right'?'right':'center';let h=ys[r+cell.rowspan]-ys[r],w=xs[c+cell.colspan]-xs[c];return `<div class="sheet-cell ${numeric?'numeric-cell':''}" data-cell="${t.id}:${cell.ref}" style="left:${xs[c]}px;top:${ys[r]}px;width:${w}px;height:${h}px;${border}text-align:${alignment};font-size:${Math.min((f.size||10)*1.2,16)}px;font-weight:${f.bold?700:400}"><span>${esc(v)}</span></div>`}).join('');return `<section class="print-sheet"><div class="sheet-caption">原始记录 ${i+1} / 3 · ${esc(t.title)} · 模拟培训用</div><div class="sheet-grid" style="width:${xs.at(-1)}px;height:${ys.at(-1)}px">${html}<div class="training-watermark">模拟培训用</div></div></section>`}
function judgments(k){return result.issues.some(i=>i.type===k&&i.severity==='error')?'记录待修正':result[k+'Judgment']}
function previewKeys(){
 if(previewScope==='all')return projectKeys;
 if(previewScope==='selected')return selectedProjects;
 if(previewScope==='generated')return lastGeneratedProjects;
 return [previewScope];
}
function previewIssues(){const keys=previewKeys();return result.issues.filter(x=>keys.includes(x.type))}
function scopedTemplateValues(){const values=valuesForTemplates(),keys=previewKeys();
 const blank=(obj,refs)=>refs.forEach(ref=>obj[ref]='/');
 if(!keys.includes('mud'))blank(values[1],['G11','R11','T14',...[14,15].flatMap(r=>['B','G','I','K','M','O'].map(c=>c+r))]);
 if(!keys.includes('clay'))blank(values[1],['G16','R16','T19',...[19,20].flatMap(r=>['B','G','I','K','M','O'].map(c=>c+r))]);
 if(!keys.includes('density'))blank(values[1],['G29','R29','V33','M37','M38','O37',...[33,34].flatMap(r=>['B','D','F','H','J','L','N','P','R','T'].map(c=>c+r))]);
 if(!keys.includes('crush'))blank(values[2],['E11','B14','C14','O14',...[14,15].flatMap(r=>['E','G','I','K','M'].map(c=>c+r))]);
 if(!keys.includes('needle'))blank(values[2],['E20','J20','O20',...[17,18,19].flatMap(r=>['E','G','I','K','M','O'].map(c=>c+r))]);
 return values;
}
function previewView(){const keys=previewKeys(),values=scopedTemplateValues(),issues=previewIssues();const selected=TEMPLATES.map((t,i)=>({t,i})).filter(({i})=>i===0?keys.includes('sieve'):i===1?keys.some(k=>['mud','clay','density'].includes(k)):keys.some(k=>['crush','needle'].includes(k)));
 selected.forEach(({i},n)=>{values[i].A1=values[i].A1.replace(/第\d页，共3页/,`第${n+1}页，共${selected.length}页`)});
 const options=[['all','全部六项参数'],['selected','当前勾选项目'],...Object.entries(labels)];
 if(lastGeneratedProjects.length)options.splice(2,0,['generated','最近生成项目']);
 const filter=`<label class="preview-scope-label">预览项目 <select id="preview-scope" aria-label="预览参数">${options.map(([k,v])=>`<option value="${k}" ${previewScope===k?'selected':''}>${v}</option>`).join('')}</select></label>${previewScope==='selected'?projectPicks():''}`;
 const toolbar=previewActions(filter,`data-action="print" ${keys.length?'':'disabled'}`,'<button class="btn" data-action="export-json">导出草稿</button>');
 if(!keys.length)return toolbar+'<div class="notice">请勾选需要预览的试验项目。</div>';
 const names=keys.length===projectKeys.length?'全部六项参数':keys.map(k=>labels[k]).join('、');
 return `${toolbar}<div class="preview-note">当前预览：${names}。其余参数栏以“/”标识。${issues.some(issue=>issue.severity==='error')?'所选参数有记录校验错误，请修正后打印。':issues.length?'存在培训控制值提示。':''}</div><section class="card print-summary"><div class="card-head"><h2>试验结果 · 模拟培训用</h2><small>${esc(state.meta.sample)} / ${state.meta.category}类碎石</small></div><div class="table-wrap"><table class="data-table"><thead><tr><th>参数</th><th>结果</th><th>判定依据限值</th><th>结论</th></tr></thead><tbody>${keys.includes('sieve')?`<tr><td>筛分</td><td>${esc(state.meta.grade)} mm</td><td>JTG/T 3650 表6.4.3</td><td>${result.sieveJudgment}</td></tr>`:''}${keys.filter(k=>k!=='sieve').map(k=>`<tr><td>${labels[k]}</td><td class="numeric">${fmt(result[k+'Mean'],RESULT_DECIMALS[k])} ${k==='density'?'g/cm³':'%'}</td><td>${k==='density'?'≥':'≤'} ${LIMITS[state.meta.category][k]} ${k==='density'?'g/cm³':'%'}</td><td>${judgments(k)}</td></tr>`).join('')}</tbody></table></div><div class="card-body hint">按原模板称量显示精度及各方法结果精度输出；这是培训记录，不是正式检验检测报告。</div></section><div class="preview-container">${selected.map(({t,i},n)=>renderTemplate(t,values[i],n).replace(/原始记录 (\d) \/ 3/,`原始记录 $1 / ${selected.length}`)).join('')}</div>`;
}
function rulesView(){return `<div class="notice">以下方法规则已逐页核对交通运输部公开标准。第一版支持公称最大粒径16、19、26.5、31.5、37.5 mm及六粒级规准仪模板；仅做你指定的六项。</div><section class="card sieve-profile-rules" style="margin-top:20px"><div class="card-head"><h2>按粒级选用筛组及累计筛余限值</h2></div><div class="card-body"><p>按JTG3432 T0302第2.1根据规格选筛；训练默认取JTG/T3650表6.4.3中该粒级有判定限值的筛孔，加筛底。表中空白并非0%，也不意味着必须称量全部中间筛。</p><div class="table-wrap"><table class="data-table"><thead><tr><th>粒级 mm</th><th>默认筛孔 mm（另加底）</th><th>累计筛余范围 %</th></tr></thead><tbody>${Object.entries(SIEVE_PROFILES).map(([k,p])=>`<tr><td>${k}</td><td>${p.defaultSelectedSievesDescending.slice(0,-1).join('、')}</td><td>${p.defaultSelectedSievesDescending.slice(0,-1).map(z=>z+' mm：'+p.cumulativeRetainedPercentLimits[z].join('～')).join('；')}</td></tr>`).join('')}</tbody></table></div><a href="${RULES.source.judgmentStandardOfficialPdf}#page=53" class="source-link" target="_blank" rel="noopener">表6.4.3原页（印刷42页 / PDF53页）↗</a></div></section><div class="rules-grid" style="margin-top:20px">${Object.keys(labels).map(k=>{let r=RULES[k],formula=k==='sieve'?'分计筛余率 = 筛余量 / 筛后回收总质量 ×100\n通过率 = 100 − 累计筛余率':k==='density'?'相对密度 = 烘干质量 / (烘干质量 − 水中质量)\n表观密度 = 相对密度 × 水密度':r.formula;return `<section class="card rule-block"><span class="method-tag">${methods[k]}</span><h3 style="margin-top:15px">${labels[k]}</h3><div class="formula">${esc(formula)}</div><p>${k==='sieve'?'两份试样，损耗≤0.5%；分计及累计筛余率保留2位，通过率保留1位，最终按两份通过率平均。筛底不计算通过率。':k==='density'?'两份试样；水温23±2℃。先将表观相对密度修约至3位，再乘水密度，密度单值和平均值均保留3位。两份表观相对密度差≤0.02。为了不引入未经约定的小数温度插值，本版使用相同的整数水温读数。':k==='mud'?'两份试样，单值和平均值保留1位。平行差≤0.2个百分点，浸泡2 h，105±5℃烘干至恒重。':k==='clay'?'两份试样，单值和平均值保留1位。平行差≤1.0个百分点，浸泡24±0.5 h。最低质量针对制备试样，公式分母为4.75mm筛上初质量。':k==='crush'?'一份用于金属筒标定，另两份正式试验质量=标定质量±5g。单值0.1%，平均结果整数%；损耗≤0.5%；两单值差≤其平均值的10%。结构混凝土采用200kN路径。':'一份试样，结果保留1位。针状和片状质量不得重复计量。规准仪法没有强制两份平行差要求。'}</p><a class="source-link" target="_blank" rel="noopener" href="${RULES.source.testStandardOfficialPdf}#page=${r.pdfPages[0]}">查看规程原文 · 印刷页${r.printedPages.join('、')} ↗</a></section>`}).join('')}</div><section class="card"><div class="card-head"><h2>每份制备试样最小质量 / g</h2><small>压碎值采用金属筒标定质量控制</small></div><div class="table-wrap"><table class="data-table"><thead><tr><th>公称最大粒径 mm</th>${['sieve','density','mud','clay','needle'].map(k=>`<th>${labels[k]}</th>`).join('')}</tr></thead><tbody>${RULES.nominalMaximumMm.map(z=>`<tr><td>${z}</td>${['sieve','density','mud','clay','needle'].map(k=>`<td>${RULES.minimumMassPerSpecimenG[k][z]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section><section class="card rule-block"><h3>培训设置、位数与修约</h3><p>平行试验模拟生成采用随机分配：含泥量单值差≤0.2个百分点，泥块含量≤1.0个百分点，压碎值差≤两次单值平均的10%，表观相对密度差≤0.02。显示单值、原始称量计算值和最终平均结果均复核后才采用。目标接近0或100等边界时会缩小变化幅度，可能出现相同单值。筛分仅在所选级配范围及通过率单调关系内变化，不添加规程未列的统一粗筛平行差限值。</p><p>用户指定的培训设置：筛分每组模拟损耗不超过 ${TRAINING_CONSTRAINTS.sieveLossMaxG} g，手工录入超过该值时显示提示。压碎值试验前质量2660～2800 g，与标定质量相差不超过 ${TRAINING_CONSTRAINTS.crushCalibrationTolerance} g。针片状模拟生成的每个非零称量≥14.0 g，零颗粒质量保留0.0。模拟分配按用户经验：前两档片状质量大于针状，中间两档针状大于片状，后两档固定0.0 g。没有针片状颗粒的粒级允许两者均为0.0。以上是培训生成设置，不会仅因手工实测值低于14 g或不符合经验分配而判定无效。低目标含量生成时可能增大总试样质量，以避免虚构零散的小质量。</p><p>原始称量按用户样例：筛分、含泥、泥块、压碎为整数g，密度、针片为1位小数g。结果优先按检测方法：筛分分计/累计及损耗率2位、通过率1位；密度/相对密度3位、水密度5位；含泥/泥块/针片1位；压碎单值1位、平均值整数。原始称量位数是本培训模板的显示及分辨率约定，并非所有方法一律强制整数克。</p><p>方法条文明示的精确位数已采用。逢5取舍在已核验方法条文中未找到通用说明；本训练台明确采用“四舍六入五成双”的半偶修约约定，不将其冒称为上述方法条文明定规则。恒重判据为间隔不少于3 h的连续两次称量、质量变化≤0.1%，变化率以之前一次称量为分母属于本软件约定。恒重采用第二次称量。</p><p>类别限值适用于碎石。Ⅰ／Ⅱ／Ⅲ类不由C30、C60等强度等级自动推定。Ⅰ类泥块为0。系统不会在缺少原始数据或质量控制不满足时给出有效的合格结论。培训生成的“符合”与“不符合”案例均可保留。</p><a class="source-link" href="${RULES.source.judgmentStandardOfficialPdf}#page=53" target="_blank" rel="noopener">JTG/T 3650—2020 官方原文 · 表6.4.1、6.4.3 ↗</a></section>`}
function render(){result=calculate(state);activateWorkbenchView(view);$('#coarse-grade').value=state.meta.grade;$('#context-spec').textContent=state.meta.max+' mm';$('#content').innerHTML=({record:recordView,generate:generateView,preview:previewView,rules:rulesView})[view]();if(view==='preview')fitCells()}
function fitCells(){$$('.sheet-cell').forEach(c=>{let d=c.firstElementChild,n=parseFloat(c.style.fontSize);while(d.scrollHeight>c.clientHeight&&n>7){n-=.5;c.style.fontSize=n+'px'}})}
function refreshLive(){result=calculate(state);$$('[data-out]').forEach(e=>e.textContent=fmt(get(result,e.dataset.out),Number(e.dataset.dec)));$$('[data-text-out]').forEach(e=>e.textContent=get(result,e.dataset.textOut));if($('#live-side'))$('#live-side').innerHTML=side()}
function goto(v){view=v;render();window.scrollTo({top:0,behavior:'smooth'})}
function download(name,body,type){let u=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)}
function invalidateGeneration(){genMessage='';genStatus='idle';document.querySelector('.generation-log')?.remove()}
function updateSelection(keys,control){
 selectedProjects=keys;
 invalidateGeneration();
 if(view==='preview'){
  render();
  $(control)?.focus();
 }else{
  $('[data-action="generate"]').disabled=!keys.length;
  $$('[data-select]').forEach(input=>{input.checked=keys.includes(input.dataset.select)});
 }
}
function syncTargets(){const box=document.querySelector('#allow-out-of-range');if(box)targets.allowOutOfRange=box.checked;document.querySelectorAll('[data-target]').forEach(e=>targets[e.dataset.target]=e.value===''?'':Number(e.value));document.querySelectorAll('[data-pass]').forEach(e=>targets.passing[Number(e.dataset.pass)]=complementSievePercent(e.value))}
function runGeneration(keys){
 syncTargets();
 try{
  state=generate(state,targets,Math.random,keys);
 }catch(err){
  genStatus='error';
  genMessage=`生成未完成：${err.message}。当前原始数据未替换。`;
  render();
  toast(err.message);
  return;
 }
 if(keys.includes('sieve'))delete state.sieveMigrationNote;
 lastGeneratedProjects=[...keys];
 previewScope=keys.length===1?keys[0]:keys.length===projectKeys.length?'all':'generated';
 generationCount++;
 save();
 const names=keys.length===projectKeys.length?'全部六项':keys.map(k=>labels[k]).join('、');
 genStatus='success';
 genMessage=`第${generationCount}次生成成功 · ${state.meta.max} mm · ${names}。`;
 if(keys.includes('sieve')){
  const sieveResult=calculate(state).sieve;
  genMessage+=' 实际平均累计筛余：'+sieveSizes(state).slice(0,-1).map((z,i)=>`${z} mm ${fmt(sieveResult.meanCum[i],1)}%`).join('，');
 }
 render();
 toast(`已生成${names}原始数据。`);
}
function resetGenerationPreview(){
 lastGeneratedProjects=[];
 previewScope='all';
 invalidateGeneration();
}
function changeSpec(path,value){
 const oldMeta={max:state.meta.max,grade:state.meta.grade},oldSieve=clone(state.sieve);
 put(state,path,path==='meta.max'?Number(value):value);
 if(path==='meta.grade')state.meta.max=SIEVE_PROFILES[state.meta.grade].nominalMaximumSizeMm;
 if(path==='meta.max')state.meta.grade=MAX_TO_GRADE[state.meta.max];
 if(oldMeta.max!==state.meta.max||oldMeta.grade!==state.meta.grade){
  state.sieveBackup={meta:oldMeta,sieve:oldSieve};resetSieveForProfile(state);targets={...targets,...defaultSieveTargets(state.meta)};
  state.sieveMigrationNote='筛组已切换，旧称量已保存在草稿备份。请重新填写或生成本筛组数据。';
 }
 invalidateGeneration();save();render();
}
document.addEventListener('input',e=>{const d=e.target.dataset;
 if(e.target.tagName==='SELECT')return;
 if(d.path){
  const value=e.target.type==='number'?(e.target.value===''?'':Number(e.target.value)):e.target.value;
  put(state,d.path,value);
  const adopted=dryingAdoptedPath(d.path);
  if(adopted){
   put(state,adopted,value);
   const field=$(`[data-path="${adopted}"]`);
   if(field)field.value=formatInput(value,adopted);
  }
  invalidateGeneration();save();refreshLive();
 }
 if(d.target){targets[d.target]=e.target.value===''?'':Number(e.target.value);invalidateGeneration()}
 if(d.pass!==undefined){targets.passing[Number(d.pass)]=complementSievePercent(e.target.value);invalidateGeneration()}
});
document.addEventListener('change',e=>{
 if(e.target.id==='allow-out-of-range'){targets.allowOutOfRange=e.target.checked;invalidateGeneration();return}
 if(e.target.dataset.select){
  const keys=$$('[data-select]:checked').map(input=>input.dataset.select);
  updateSelection(keys,`[data-select="${e.target.dataset.select}"]`);
  return;
 }
 if(e.target.id==='preview-scope'){previewScope=e.target.value;render();return}
 const path=e.target.dataset.path;
 if(e.target.tagName==='SELECT'&&path){
  syncTargets();if(path==='meta.max'||path==='meta.grade'){changeSpec(path,e.target.value);return}
  put(state,path,path.startsWith('density')?Number(e.target.value):e.target.value);
  if(path==='crush.loading')state.crush.size=state.crush.loading==='200'?'9.5～19 mm':'9.5～13.2 mm';invalidateGeneration();save();render()
 }
 if(e.target.type==='number'&&path&&finite(e.target.value)){
  const value=roundEven(Number(e.target.value),inputDecimals(path));put(state,path,value);const adopted=dryingAdoptedPath(path);if(adopted)put(state,adopted,value);e.target.value=formatInput(value,path);save();refreshLive()
 }
 if(e.target.dataset.target&&finite(e.target.value)){const k=e.target.dataset.target;if(roundEven(Number(e.target.value),RESULT_DECIMALS[k])===Number(e.target.value))e.target.value=fmt(e.target.value,RESULT_DECIMALS[k])}
});
document.addEventListener('click',e=>{
 const nav=e.target.closest('[data-view]');
 if(nav)return goto(nav.dataset.view);
 const recordTab=e.target.closest('[data-tab]');
 if(recordTab){tab=recordTab.dataset.tab;return render()}
 const project=e.target.closest('[data-generate-project]')?.dataset.generateProject;
 if(project){runGeneration([project]);$(`[data-generate-project="${project}"]`)?.focus({preventScroll:true});return}
 const action=e.target.closest('[data-action]')?.dataset.action;
 switch(action){
  case 'select-all': return updateSelection([...projectKeys],'[data-action="select-all"]');
  case 'clear-selection': return updateSelection([],'[data-action="clear-selection"]');
  case 'preview-one': previewScope=tab;return goto('preview');
  case 'generate-current':
   goto('generate');
   $(tab==='sieve'?'[data-pass="0"]':`[data-target="${tab}"]`)?.focus();
   return;
  case 'preview': return goto('preview');
  case 'record': return goto('record');
  case 'export-json': return download('粗集料-模拟培训-'+state.meta.sample+'.json',JSON.stringify({format:'aggregate-training-v1',exported:new Date().toISOString(),trainingOnly:true,data:state},null,2),'application/json');
  case 'import-json': return $('#import-file').click();
  case 'generate': if(selectedProjects.length)runGeneration(selectedProjects);return;
  case 'generate-one': return runGeneration([tab]);
  case 'print':
   if(!previewKeys().length)return;
   if(previewIssues().some(x=>x.severity==='error'))return toast('所选参数校验尚未通过，请先修正；可切换为已完成的单项打印。');
   fitCells();window.print();
 }
});
$('#coarse-grade').innerHTML=Object.keys(GRADES).map(grade=>`<option value="${grade}">${grade} mm</option>`).join('');
$('#preview-btn').onclick=()=>goto('preview');$('#load-sample').onclick=()=>$('#confirm-dialog').showModal();$('#confirm-cancel').onclick=()=>$('#confirm-dialog').close();$('#confirm-ok').onclick=()=>{localStorage.removeItem('aggregate-lab-v1');state=initial();targets={...targets,...defaultSieveTargets(state.meta)};resetGenerationPreview();$('#confirm-dialog').close();save();render();toast('已载入培训样板：压碎与针片称量已按本次培训设置调整，平均结果保留样例值；恒重栏为模拟补充。')};
$('#import-file').addEventListener('change',async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>200000)throw Error('文件过大');let x=JSON.parse(await f.text());if(x.format!=='aggregate-training-v1'||!x.trainingOnly||!validShape(x.data))throw Error('请选择本训练台导出的模拟培训草稿JSON');state=ensureTiming(upgradeSieveRecord(restoreDryingRecords(x.data)));targets={...targets,...defaultSieveTargets(state.meta)};resetGenerationPreview();save();render();toast('草稿已导入')}catch(err){toast('导入失败：'+err.message)}finally{e.target.value=''}});
render();
