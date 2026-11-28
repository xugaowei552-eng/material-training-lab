import {mountWorkbench, activateWorkbenchView, recordLayout, methodActions, generationActions, previewActions, cumulativeSieveField} from './workbench.js?v=4';
import {calculate, createSample, defaultTargets, generate, blankSieve, nominalMaximum,
  specimenMinimum, specimenMinimumSizes, specimenMassRange, specimenMassSizes, specimenMassKeys,
  grades, bins, keys, labels, limits, precision, units, rockNames, maximumCrushTarget,
  restoreDryingRecords, dryingAdoptedPath, defaultTiming} from './water-calc.js?v=3';
import {esc, fmt} from './fine-template-view.js?v=2';
import {renderWaterPreview} from './water-template-view.js?v=4';
mountWorkbench('water');

const storageKey = 'water-coarse-training-v1';
const $ = selector => document.querySelector(selector);
const content = $('#content');
let state = restore();
let targets = defaultTargets(state.meta.grade);
let view = 'generate';
let current = 'sieve';
let selected = [...keys];
let previewOnly = '';
let templates = [];
let templateError = '';
let toastTimer;

function ensureTiming(s) {
  const defs = defaultTiming();
  s.timing ??= {};
  for (const k of ['density', 'mud', 'clay']) {
    s.timing[k] = { soak: s.timing[k]?.soak || defs[k].soak, dry: s.timing[k]?.dry || defs[k].dry };
  }
  return s;
}

function freshSample() {
  const sample = createSample();
  sample.meta.date = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
  return sample;
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.meta && Object.hasOwn(grades,saved.meta.grade) && saved.sieve?.rows?.length === grades[saved.meta.grade].length+1 &&
        saved.sieve.mass?.length === 2 && saved.density?.length === 2 && saved.mud?.length === 2 &&
        saved.clay?.length === 2 && saved.crush?.length === 3 && saved.needle?.rows?.length === 6 && saved.timing) return ensureTiming(restoreDryingRecords(saved));
  } catch {}
  return freshSample();
}

function save() {
  try { localStorage.setItem(storageKey,JSON.stringify(state)); }
  catch { toast('浏览器未能保存草稿，可以先打印原始记录。'); }
}

function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'),3500);
}

const options = (values,value) => values.map(([id, label]) =>
  `<option value="${esc(id)}"${String(value)===String(id)?' selected':''}>${esc(label)}</option>`).join('');
const read = (source,path) => path.split('.').reduce((obj,key) => obj?.[key],source);
const write = (source,path,value) => {
  const segments = path.split('.');
  const key = segments.pop();
  segments.reduce((obj,part) => obj[part],source)[key] = value;
};
const textInput = (path,label,type='text') =>
  `<label class="water-field">${esc(label)}<input type="${type}" data-state="${path}" value="${esc(read(state,path))}" maxlength="120"></label>`;
const choice = (path,label,values) =>
  `<label class="water-field">${esc(label)}<select data-state="${path}">${options(values,read(state,path))}</select></label>`;

function numberInput(source,path,label,decimals=0,step=10**-decimals) {
  const data = source === 'target' ? targets : state;
  const value = read(data,path);
  const fixed = fmt(value,decimals);
  const formatted = value === '' || value == null ? '' : Number(fixed)===Number(value) ? fixed : value;
  return `<input type="number" min="0" step="${step}" inputmode="decimal" aria-label="${esc(label)}"
    data-${source}="${path}" data-decimals="${decimals}" value="${esc(formatted)}" ${/^(density\.\d+\.dry|(mud|clay)\.\d+\.after)$/.test(path)?'readonly':''}>`;
}

const num = (path,label,d=0) => numberInput('state',path,label,d);
const out = (path,d=0) => `<span data-output="${path}" data-output-decimals="${d}">—</span>`;
const row = (values,heading=false) => `<tr>${values.map(value => heading ? `<th scope="col">${value}</th>` : `<td>${value}</td>`).join('')}</tr>`;
const table = (head,rows) => `<div class="table-wrap"><table class="data-table water-table"><thead>${row(head,true)}</thead><tbody>${rows.join('')}</tbody></table></div>`;
const card = (title,body,detail='') => `<section class="card water-card"><div class="card-head"><h2>${title}</h2>${detail?`<small>${detail}</small>`:''}</div>${body}</section>`;
const massRangeText = (key,maximum) => specimenMassRange(key,maximum).join('～');

function summary(result,selection) {
  const rows = selection.map(key => {
    const r = result[key];
    if (key === 'sieve') return row([labels[key],'—','—','—',esc(state.meta.grade)+' mm','表 4.3.5',esc(r.status)]);
    const d = precision[key];
    const unit = units[key];
    const singles = Array.from({length:3},(_,i) => fmt(r.singles[i],d));
    const criterion = r.limit === undefined ? '—' : (key==='density'?'≥':'≤') + ' ' + r.limit + ' ' + unit;
    return row([labels[key],...singles,`<strong>${fmt(r.value,d)} ${unit}</strong>`,criterion,esc(r.status)]);
  });
  return table(['试验项目','第 1 组','第 2 组','第 3 组','最终结果','判定限值','模拟判定'],rows);
}

function metadata() {
  const gradesForConcrete = Array.from({length:15},(_,i) => [i*5+10,'C'+(i*5+10)]);
  return card('判定条件',`<div class="card-body water-fields">
    ${choice('meta.rock','岩石种类',[['','未选择'],...Object.entries(rockNames)])}
    ${choice('meta.strength','混凝土强度等级',[['','未选择'],...gradesForConcrete])}
    ${choice('meta.frost','抗冻要求',[['','未选择'],['no','无抗冻要求'],['yes','有抗冻要求']])}
  </div>`,'选填 · 条件齐备时自动套用对应限值');
}

function sieveRecord() {
  const profile = grades[state.meta.grade].concat([['底']]);
  const rows = profile.map(([size,lo,hi],i) => row([
    size, ...[0,1].flatMap(g => [
      num(`sieve.rows.${i}.${g}`,`${size} 第 ${g+1} 组筛余质量`),
      ...['fraction','cumulative','passing'].map((field,j) => out(`sieve.groups.${g}.rows.${i}.${field}`,j===0?1:0)),
    ]),out('sieve.meanCum.'+i),lo===undefined?'—':lo===hi?lo:`${lo}～${hi}`,
  ]));
  const mass = [0,1].map(g => {
    const fields = [['total',1],['loss',1],['lossPercent',2]];
    return row([g+1,num('sieve.mass.'+g,`第 ${g+1} 组筛前质量`),...fields.map(([key,d])=>out(`sieve.groups.${g}.${key}`,d))]);
  });
  return table(['组别','筛前质量 (g)','筛后质量 (g)','损耗 (g)','损耗率 (%)'],mass) +
    table(['筛孔 (mm)','① 筛余 (g)','① 分计 (%)','① 累计 (%)','① 通过 (%)',
      '② 筛余 (g)','② 分计 (%)','② 累计 (%)','② 通过 (%)','平均累计 (%)','限值 (%)'],rows);
}

function times(key) {
  return `<div class="card-body water-fields">${textInput('timing.'+key+'.soak','浸泡时间')}${textInput('timing.'+key+'.dry','烘干时间')}</div>`;
}

function parallelRecord(key) {
  const resultLabel = `单值 (${units[key]})`;
  const resultCells = i => [out(`${key}.singles.${i}`,precision[key]),i===state[key].length-1 ? out(`${key}.value`,precision[key]) : '—'];
  if (key === 'crush') return table(['组别','试验前质量 (g)','试验后筛余质量 (g)',resultLabel,'平均值 (%)'],
    state.crush.map((_,i) => row([i+1,num(`crush.${i}.before`,`第 ${i+1} 组试验前质量`),num(`crush.${i}.after`,`第 ${i+1} 组试验后筛余质量`),...resultCells(i)])));
  const dryChecks = i => [0,1].map(j => num(`${key}.${i}.checks.${j}`,`第 ${i+1} 组第 ${j+1} 次烘干质量`,key==='density'?1:0));
  if (key === 'density') {
    const fields = [['dry','恒重 (g)',1],['full','篮及试样水中质量 (g)',1],['basket','空篮水中质量 (g)',1],
      ['t1','静置前水温 (℃)',0],['t2','静置后水温 (℃)',0],['alpha','水温修正系数',3]];
    return times(key) + '<p class="fine-note">两次称量达到恒重后，采用第二次的质量。</p>' + table(['组别','第一次 (g)','第二次 (g)',...fields.map(([,label])=>label),resultLabel,'平均值 (kg/m³)'],
      state.density.map((_,i) => row([i+1,...dryChecks(i),...fields.map(([field,label,d])=>num(`density.${i}.${field}`,`第 ${i+1} 组 ${label}`,d)),...resultCells(i)])));
  }
  return times(key) + '<p class="fine-note">两次称量达到恒重后，采用第二次的质量。</p>' + table(['组别','试验前烘干质量 (g)',...(key==='clay'?['5.0 mm 筛余 (g)']:[]),
    '第一次 (g)','第二次 (g)','恒重 (g)',resultLabel,'平均值 (%)'],
    state[key].map((_,i) => row([i+1,num(`${key}.${i}.before`,`第 ${i+1} 组试验前烘干质量`),
      ...(key==='clay'?[num(`clay.${i}.retained`,`第 ${i+1} 组 5.0 mm 筛余`)]:[]),
      ...dryChecks(i),num(`${key}.${i}.after`,`第 ${i+1} 组恒重`),...resultCells(i)])));
}

function needleRecord() {
  return table(['粒级 (mm)','针状质量 (g)','片状质量 (g)','针片合计 (g)'],
    bins.map((bin,i) => row([bin,num(`needle.rows.${i}.needle`,bin+' 针状质量'),num(`needle.rows.${i}.flake`,bin+' 片状质量'),out('needle.combined.'+i,1)]))) +
    table(['试样总质量 (g)','针片状总质量 (g)','针片状含量 (%)'],[row([num('needle.mass','试样总质量'),out('needle.total',1),out('needle.value')])]);
}

function recordView() {
  const tabs = `<div class="tabs">${keys.map(key=>`<button class="${key===current?'active':''}" aria-pressed="${key===current}" data-tab="${key}">${labels[key]}</button>`).join('')}</div>`;
  const form = current==='sieve' ? sieveRecord() : current==='needle' ? needleRecord() : parallelRecord(current);
  const actions = methodActions(`data-generate="${current}"`, `data-preview-item="${current}"`, `data-target-tab="${current}"`);
  const method = `<section class="card">${tabs}<div class="method-head"><h3>${labels[current]}</h3><span class="method-tag">JTS/T 236—2019</span></div>${actions}${form}</section>`;
  const results = '<div class="right-column"><div class="water-summary" id="water-summary"></div><div id="water-issues"></div></div>';
  return recordLayout(method,results,metadata(),'<div id="water-feedback" role="status"></div>');
}

function checkboxes() {
  return `<div class="parameter-picks water-picks" aria-label="选择试验项目">${keys.map(key=>`<label><input type="checkbox" value="${key}" data-select${selected.includes(key)?' checked':''}>${labels[key]}</label>`).join('')}</div>`;
}

function generationView() {
  const profile = grades[state.meta.grade];
  const maximum = nominalMaximum(state.meta.grade);
  const massNote = key => `<p class="fine-note">自动称样 ${massRangeText(key,maximum)} g / 份${key==='clay'?'（5.0 mm 筛余）':''}</p>`;
  const grid = keys.filter(key=>key!=='sieve').map(key =>
    `<section class="water-target-card"><h3>${labels[key]}</h3>
      <label class="water-field">目标结果 (${units[key]})${numberInput('target',key,labels[key]+'目标结果',precision[key],key==='density'?10:10**-precision[key])}</label>
      ${key==='crush'?`<p class="fine-note">目标 ≤${maximumCrushTarget.toFixed(1)}%，三组试前质量以 3000 g 为主，偶尔 2999 g。</p>`:massNote(key)}
      <button class="btn small" data-generate="${key}">生成本项数据</button>
    </section>`).join('');
  return `<div class="lab-generation-panel">${checkboxes()}${generationActions('data-generate="selected"')}<div id="water-feedback" role="status"></div></div>` +
    card('筛分目标 · 平均累计筛余',`<div class="card-body">${massNote('sieve')}<div class="field-grid">${profile.map(([size,lo,hi],i) => cumulativeSieveField(size,targets.sieve[i],[lo,hi],0,`data-target="sieve.${i}" data-decimals="0"`)).join('')}</div></div><div class="method-actions lab-method-actions"><button class="btn small" data-generate="sieve">生成本项数据</button></div>`) +
    card('其他项目的目标结果',`<div class="card-body water-target-grid">${grid}</div>`,'称样质量按当前规格自动取值');
}

function previewView() {
  const result = calculate(state);
  const previewKeys = previewOnly ? [previewOnly] : selected;
  const hasIssues = previewKeys.some(key => result[key].issues.length);
  const filter = `<label class="preview-scope-label">预览项目 <select id="preview-scope">
    ${options([['','当前勾选项目'],...Object.entries(labels)],previewOnly)}</select></label>` + (previewOnly ? '' : checkboxes());
  const toolbar = previewActions(filter,`data-print ${!previewKeys.length || !templates.length ? 'disabled' : ''}`);
  if (!previewKeys.length) return toolbar+'<div class="notice">请选择需要预览的试验项目。</div>';
  const sheets = templates.length ? renderWaterPreview(templates,state,result,previewKeys) : `<div class="notice">${templateError || '正在加载原始记录模板…'}</div>`;
  return toolbar + (hasIssues?'<div class="notice water-print-note">所选项目中有待填写或待修正的记录。</div>':'') +
    card('试验结果 · 模拟培训用',summary(result,previewKeys)).replace('water-card','water-card print-summary') +
    `<div class="preview-container water-preview">${sheets}</div>`;
}

function rulesView() {
  const l = limits(state.meta);
  return card('筛分与判定',`<div class="card-body">
    <p>筛组及累计筛余限值采用 JTS 202—2011 表 4.3.5。下表列出当前规格的判定筛，原始记录另含筛底。当前版本覆盖最大公称粒径不超过 40 mm 的规格。</p>
    ${table(['筛孔 (mm)','累计筛余限值 (%)'],grades[state.meta.grade].map(([size,lo,hi])=>row([size,lo===hi?lo:`${lo}～${hi}`])))}
    <p>颗粒密度下限为 2300 kg/m³。当前选填条件对应的限值为
    ${['mud','clay','crush','needle'].map(key => labels[key] + (l[key]===undefined?'未设置':'≤'+l[key]+'%')).join('、')}。</p>
    <a class="source-link" href="https://xxgk.mot.gov.cn/jigou/syj/202006/t20200623_3313622.html" target="_blank" rel="noopener">交通运输部 · JTS 202—2011 发布公告 ↗</a>
  </div>`) + card('规范最小试样质量',`<div class="card-body">
    ${table(['公称最大粒径 (mm)','筛分每份 (kg)','表观密度每份 (kg)','含泥量／泥块含量制备质量 (kg)','针片状试样 (kg)'],
      specimenMinimumSizes.map(size=>row([size,...['sieve','density','mud','needle'].map(key=>specimenMinimum(key,size)/1000)])))}
    <p>依据 JTS/T 236—2019 表 7.2.2、7.3.2、7.7.2 和 7.9.2-1。表观密度制样按表 7.3.2 数值的两倍略多取样，再分成两份。含泥量、泥块含量共用表 7.7.2，按分样前的制备质量核对。</p>
  </div>`) + card('模拟称样范围',`<div class="card-body">
    <p>生成时按当前最大公称粒径自动取值。含泥量和泥块含量的模拟称量留有裕量，接近提供的水运记录。</p>
    ${table(['公称最大粒径 (mm)', ...specimenMassKeys.map(key=>labels[key]+' (g)')],specimenMassSizes.map(size=>row([
      size, ...specimenMassKeys.map(key=>massRangeText(key,size)),
    ])))}
    <p>泥块含量列为 5.0 mm 筛余试样质量。压碎指标每份 3000 g，偶尔取 2999 g。表观密度的空网篮质量为 400.0±0.2 g。</p>
  </div>`) + card('按样板复算的培训规则',`<div class="card-body">
    <p>筛分按筛前质量计算分计筛余，保留 1 位小数。累计、通过率及两组平均累计保留整数，筛分损耗率保留 2 位。筛分前后质量相差超过 1% 时，按 7.2.3 提示重新取样试验。模拟生成每组损耗控制在 0～4 g。</p>
    <p>含泥量和压碎指标按试验前后质量差除以试验前质量。泥块含量按 5.0 mm 筛余与洗后恒重的差除以 5.0 mm 筛余。单值及平均值均保留 1 位小数，先修约单值再平均。两组含泥量相差超过 0.2 个百分点时，按 7.7.4 提示重新取样试验。</p>
    <p>表观密度以篮及试样水中质量减去空篮质量得到净水中质量，再按 [干质量 ÷ (干质量 − 净水中质量) − 水温修正系数] × 1000 计算，结果显示至 10 kg/m³。模拟使用样板的 23 ℃ 和 0.006。手工填写其他水温时需同时填写对应的修正系数。</p>
    <p>模拟生成中，针状、片状的非零称量均不小于 14 g。针片状沿用 Excel 六档，与表 7.9.2-2 的公称粒级一致。模拟时，粒级从小到大的针片状合计质量依次递减。各档针、片质量合计后除以试样总质量，结果以整数百分率显示。</p>
    <p>修约采用五成双。表观密度、泥块含量和压碎指标的平行波动仍按样板设置。</p>
    <a class="source-link" href="https://jtst.mot.gov.cn/hb/search/stdHBDetailed?id=cd006312e2eeb2f7782cfe474f683249" target="_blank" rel="noopener">交通运输部 · JTS/T 236—2019 标准详情 ↗</a>
  </div>`);
}

function refreshResults() {
  if (view !== 'record') return;
  const result = calculate(state);
  content.querySelectorAll('[data-output]').forEach(element => {
    element.textContent = fmt(read(result,element.dataset.output),Number(element.dataset.outputDecimals));
  });
  const items = keys.map(key => {
    const r = result[key];
    const value = key==='sieve' ? state.meta.grade + ' mm' : fmt(r.value,precision[key]) + ' ' + units[key];
    const criterion = r.limit===undefined ? '' : ` · ${key==='density'?'≥':'≤'} ${r.limit} ${units[key]}`;
    return `<div class="result-item"><span>${labels[key]}</span><strong>${esc(value)}</strong></div><div class="lab-result-status">${esc(r.status + criterion)}</div>`;
  }).join('');
  $('#water-summary').innerHTML = `<section class="card side-card"><h3>试验结果</h3>${items}</section>`;
  const messages = result[current].issues.slice();
  if (current==='sieve' && result.sieve.failures.length) messages.push('超出级配限值的筛孔：'+result.sieve.failures.join('、')+' mm');
  $('#water-issues').innerHTML = `<section class="card side-card"><h3>记录校验</h3>${messages.length
    ? messages.map(message => `<div class="issue">${esc(message)}</div>`).join('')
    : '<p class="empty-check">当前项目记录校验通过。</p>'}</section>`;
}

function render() {
  activateWorkbenchView(view);
  $('#water-grade').innerHTML = options(Object.keys(grades).map(key=>[key,key+' mm']),state.meta.grade);
  content.innerHTML = ({record:recordView,generate:generationView,preview:previewView,rules:rulesView})[view]();
  refreshResults();
}

document.addEventListener('input',event => {
  const input = event.target;
  if (input.dataset.target) write(targets,input.dataset.target,input.value);
  if (!input.dataset.state) return;
  write(state,input.dataset.state,input.value);
  const adopted = dryingAdoptedPath(input.dataset.state);
  if (adopted) {
    write(state,adopted,input.value);
    const field = content.querySelector(`[data-state="${adopted}"]`);
    if (field) field.value = input.value;
  }
  if (/^density\.\d\.t[12]$/.test(input.dataset.state)) {
    const path = input.dataset.state.slice(0,-2)+ 'alpha';
    const density = state.density[Number(input.dataset.state.split('.')[1])];
    density.alpha = Number(density.t1)===23 && Number(density.t2)===23 ? .006 : '';
    const coefficient = content.querySelector(`[data-state="${path}"]`);
    if (coefficient) coefficient.value = density.alpha==='' ? '' : '0.006';
  }
  save();
  refreshResults();
});

document.addEventListener('focusout',event => {
  const input = event.target;
  if (!input.dataset.state && !input.dataset.target) return;
  if (input.value !== '' && input.dataset.decimals !== undefined) {
    const formatted = fmt(input.value,Number(input.dataset.decimals));
    if (Number(formatted)===Number(input.value)) input.value = formatted;
  }
});

document.addEventListener('change',event => {
  const input = event.target;
  if (input.id==='water-grade') {
    const oldGrade = state.meta.grade;
    if (oldGrade === input.value) return;
    const drafts = state.gradeDrafts ??= {};
    drafts[oldGrade] = Object.fromEntries([...keys,'timing'].map(key => [key,state[key]]));
    const saved = Object.hasOwn(drafts,input.value) ? drafts[input.value] : null;
    if (saved) {
      Object.assign(state,restoreDryingRecords(saved));
      delete drafts[input.value];
    } else {
      state.sieve = blankSieve(input.value);
      state.density = Array.from({length:2},() => ({dry:'', full:'', basket:'', t1:23, t2:23, alpha:.006, checks:['','']}));
      state.mud = Array.from({length:2},() => ({before:'', after:'', checks:['','']}));
      state.clay = Array.from({length:2},() => ({before:'', retained:'', after:'', checks:['','']}));
      state.crush = Array.from({length:3},() => ({before:'', after:''}));
      state.needle = {mass:'', rows:bins.map(() => ({needle:'',flake:''}))};
      state.timing = createSample().timing;
    }
    state.meta.grade = input.value;
    const next = defaultTargets(input.value);
    targets.sieve = next.sieve;
    save();
    render();
    toast(saved ? '已恢复该规格的草稿。' : '已切换为新规格，可以填写或生成。');
  } else if (input.id==='preview-scope') {
    previewOnly = input.value;
    render();
  } else if (input.matches('[data-select]')) {
    selected = keys.filter(key => key===input.value ? input.checked : selected.includes(key));
    if (view==='preview') render();
  }
});

document.addEventListener('click',event => {
  const action = event.target.closest('button');
  if (!action) return;
  const {view:requested, tab, targetTab, previewItem, generate:scope} = action.dataset;
  if (requested || previewItem || action.id==='preview-btn') {
    view = requested || 'preview';
    if (view==='preview') previewOnly = previewItem || '';
    render();
    window.scrollTo(0,0);
  } else if (tab) {
    current = tab;
    render();
  } else if (targetTab) {
    view = 'generate';
    render();
    content.querySelector(`[data-generate="${targetTab}"]`).scrollIntoView({block:'center'});
  } else if (scope) {
    const run = scope==='selected' ? selected : [scope];
    let feedback = $('#water-feedback');
    try {
      if (!run.length) throw Error('请至少选一个项目');
      state = generate(state,targets,run);
      if (run.length===1) current = run[0];
      save();
      if (view==='record') {
        render();
        feedback = $('#water-feedback');
      }
      feedback.textContent = `已生成${run.map(key=>labels[key]).join('、')}。`;
      feedback.classList.remove('water-error');
    } catch (error) {
      feedback.textContent = error.message;
      feedback.classList.add('water-error');
    }
    if (view==='generate') feedback.scrollIntoView({block:'nearest'});
    else toast(feedback.textContent);
  } else if (action.matches('[data-print]')) {
    window.print();
  } else if (action.id==='load-sample') {
    $('#sample-dialog').returnValue = '';
    $('#sample-dialog').showModal();
  }
});

$('#sample-dialog').addEventListener('close',event => {
  if (event.target.returnValue!=='load') return;
  state = freshSample();
  targets = defaultTargets(state.meta.grade);
  save();
  render();
  toast('已载入水运碎石培训样板。');
});

render();
fetch('water-templates.json?v=3')
  .then(response => { if (!response.ok) throw Error(); return response.json(); })
  .then(data => { templates = data; })
  .catch(() => { templateError = '原始记录模板加载失败，请刷新页面重试。'; })
  .finally(() => { if (view==='preview') render(); });
