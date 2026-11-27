const modules = [
  {id:'coarse', group:'公路', name:'粗集料', href:'index.html'},
  {id:'fine', group:'公路', name:'细集料', href:'fine.html'},
  {id:'cement', group:'公路', name:'水泥', href:'cement.html'},
  {id:'water', group:'水运', name:'碎石', href:'water.html'},
  {id:'water-sand', group:'水运', name:'砂', href:'water-sand.html'},
  {id:'water-cement', group:'水运', name:'水泥', href:'water-cement.html'},
];

const views = {
  generate: {name:'目标结果生成', icon:'⇄'},
  record: {name:'原始记录', icon:'▦'},
  preview: {name:'记录与结果预览', icon:'▤'},
  rules: {name:'计算规则与依据', icon:'⌑'},
};

export function complementSievePercent(value) {
  return value === '' || value == null ? '' : Number((100 - Number(value)).toPrecision(15));
}

export function outsideSieveRange(value, range) {
  return !!(range && value !== '' && (Number(value) < range[0] || Number(value) > range[1]));
}

export function cumulativeSieveField(size, value, range, decimals, attributes) {
  const label = range ? (range[0] === range[1] ? range[0] + '%' : `${range[0]}～${range[1]}%`) : '无判定限值';
  const outside = outsideSieveRange(value, range);
  const displayed = value === '' ? '' : Number(value).toFixed(decimals);
  return `<label class="field">${size} mm 目标累计筛余（%）
    <small>累计筛余范围 ${label}</small>
    <input type="number" min="0" max="100" step="${10 ** -decimals}" ${attributes}
      aria-label="${size} mm 目标累计筛余" value="${displayed}"
      ${range ? `data-sieve-range="${range.join(',')}" aria-invalid="${outside}"` : ''}>
    <small data-sieve-warning role="status" style="color:var(--red)" ${outside ? '' : 'hidden'}>超出累计筛余范围</small>
  </label>`;
}

export function mountWorkbench(id) {
  document.addEventListener('input', event => {
    const input = event.target;
    if (!input.dataset.sieveRange) return;
    const outside = outsideSieveRange(input.value, input.dataset.sieveRange.split(',').map(Number));
    input.setAttribute('aria-invalid', String(outside));
    input.closest('label').querySelector('[data-sieve-warning]').hidden = !outside;
  });
  const active = modules.find(module => module.id===id);
  const moduleLinks = group => modules.filter(module => module.group===group).map(module =>
    `<a href="${module.href}"${module===active?' aria-current="page"':''}>${module.name}</a>`).join('');
  document.querySelector('.sidebar').innerHTML = `
    <a class="brand" href="index.html"><span class="brand-icon" aria-hidden="true">∷</span><div>材料试验训练台</div></a>
    <nav class="lab-modules" aria-label="专业与材料">
      ${['公路','水运'].map(group => `<div class="module-group"><span class="lab-label">${group}</span><div class="module-switch">${moduleLinks(group)}</div></div>`).join('')}
    </nav>
    <nav class="lab-views" aria-label="试验操作">
      <span class="lab-label">试验操作</span>
      ${Object.entries(views).map(([key,view]) => `<button type="button" data-view="${key}"><span aria-hidden="true">${view.icon}</span>${view.name}</button>`).join('')}
    </nav>`;
  document.querySelector('.topbar').innerHTML = `<span class="lab-breadcrumb">${active.group} <i>/</i> <strong>${active.name}</strong></span><span class="lab-training">模拟培训用</span>`;
  document.querySelector('.page-head').innerHTML = `
    <h1 id="page-title"></h1>
    <div class="actions">
      <button class="btn" id="load-sample">载入培训样板</button>
      <button class="btn primary" id="preview-btn">预览原始记录</button>
    </div>`;
}

export function activateWorkbenchView(view) {
  document.querySelector('#page-title').textContent = views[view].name;
  document.querySelectorAll('.lab-views [data-view]').forEach(button => {
    const active = button.dataset.view===view;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  });
}

export function recordLayout(form, results, settings, extras='') {
  return `<div class="workspace lab-record">
    <div class="lab-record-main">${form}${settings}${extras}</div>
    <div class="lab-record-results">${results}</div>
  </div>`;
}

export function methodActions(generate, preview, target) {
  return `<div class="method-actions lab-method-actions">
    <button class="btn small primary" ${generate}>生成本项数据</button>
    <button class="btn small" ${preview}>预览本项记录</button>
    <button class="btn small" ${target}>设置本项目标</button>
  </div>`;
}

export function generationActions(generate, extras='') {
  return `<div class="lab-generation-actions">
    <button class="btn primary" ${generate}>生成所选项目</button>
    <button class="btn" data-view="record">返回原始记录</button>
    ${extras}
  </div>`;
}

export function previewActions(filter, print, extras='') {
  return `<div class="preview-toolbar lab-preview-toolbar">
    <div class="lab-preview-filter">${filter}</div>
    <div class="inline-actions">${extras}<button class="btn primary" ${print}>打印 / 保存为 PDF</button></div>
  </div>`;
}
