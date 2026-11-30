import {fmt, renderTemplate} from './fine-template-view.js?v=2';
import {bins, grades, labels} from './water-calc.js?v=3';

const cellFormats = {
  sieve: {org:'C4',record:'M4',condition:'L8',remark:'A29',signature:'A30',equipment:'方孔筛、振筛机、电子天平'},
  wash: {org:'C4',record:'N4',condition:'N8',remark:'A31',signature:'A32',equipment:'方孔筛、压碎指标测定仪、压力试验机、烘箱、电子天平'},
  density: {org:'D4',record:'M4',condition:'N8',remark:'A24',signature:'A25',equipment:'浸水天平、网篮、恒温溢流水箱、烘箱'},
  needle: {org:'C4',record:'O4',condition:'L8',remark:'A25',signature:'A26',equipment:'针片状规准仪、试验筛、电子天平'},
};
const sheetKeys = {sieve:['sieve'], wash:['crush','mud','clay'], density:['density'], needle:['needle']};
const shown = (value,d=0) => fmt(value,d).replace('—','/');

function fillSieve(cells, state, {groups,meanCum}) {
  grades[state.meta.grade].concat([['底']]).forEach(([size],i) => {
    const row = i+13;
    cells['A'+row] = String(size);
    groups.forEach(({rows},g) => {
      const r = rows[i];
      const columns = g ? ['J','K','M','O'] : ['C','D','F','H'];
      [r.retained,r.fraction,r.cumulative,r.passing].forEach((v,j) => {
        cells[columns[j]+row] = shown(v,j===1 ? 1 : 0);
      });
    });
    cells['Q'+row] = shown(meanCum[i]);
  });
  groups.forEach((r,g) => {
    const column = g ? 'J' : 'C';
    [r.before,r.total,r.loss,r.lossPercent].forEach((v,i) => {
      cells[column+[11,25,26,27][i]] = shown(v,[0,1,1,2][i]);
    });
  });
}

function fillWash(cells, state, result, selected) {
  if (selected.includes('crush')) {
    state.crush.forEach(({before,after},i) => {
      const row = 12+i;
      cells['B'+row] = shown(before);
      cells['E'+row] = shown(after);
      cells['J'+row] = shown(result.crush.singles[i],1);
    });
    cells.P12 = shown(result.crush.value,1);
  }
  for (const key of ['mud','clay'].filter(k => selected.includes(k))) {
    const clay = key === 'clay';
    const start = clay ? 23 : 18;
    const times = state.timing[key];
    cells['C'+(start-3)] = times.soak || '/';
    cells['N'+(start-3)] = times.dry || '/';
    cells['B'+start] = state.meta.grade;
    state[key].forEach(({before,retained,after,checks},i) => {
      const row = start+i;
      cells['C'+row] = clay ? '/' : shown(before);
      if (clay) cells['F'+row] = shown(retained);
      const columns = clay ? ['J','K','N'] : ['F','I','M'];
      [checks[0],checks[1],after].forEach((v,j) => cells[columns[j]+row] = shown(v));
      cells['O'+row] = shown(result[key].singles[i],1);
    });
    cells['R'+start] = shown(result[key].value,1);
  }
}

function fillDensity(cells, state, result) {
  cells.C11 = state.timing.density.soak || '/';
  cells.N11 = state.timing.density.dry || '/';
  state.density.forEach(({dry,full,basket,t1,t2,alpha,checks},i) => {
    const row = i+14;
    const entries = [
      ['D',checks[0],1],['E',checks[1],1],['G',dry,1],
      ['H',full,1],['J',basket,1],['M',t1,0],['N',t2,0],['O',alpha,3],['Q',result.singles[i],0],
    ];
    entries.forEach(([column,value,decimals]) => cells[column+row] = shown(value,decimals));
  });
  cells.S14 = shown(result.value);
}

function fillNeedle(cells, state, result) {
  state.needle.rows.forEach(({needle,flake},i) => {
    const col = ['D','F','H','J','L','N'][i];
    [bins[i],shown(needle),shown(flake),shown(result.combined[i],1)].forEach((v,j) => cells[col+(19+j)] = v);
  });
  cells.D23 = shown(state.needle.mass);
  cells.L23 = shown(result.total,1);
  cells.P20 = shown(result.value);
}

export function renderWaterPreview(templates, state, result, selected) {
  const visible = templates.filter(t => sheetKeys[t.id].some(key => selected.includes(key)));
  return visible.map((template,index) => {
    const {id} = template;
    const fields = cellFormats[id];
    const m = state.meta;
    const cells = Object.fromEntries(template.cells.filter(c => !c.value && c.r>=5 && c.r<Number(fields.remark.slice(1)))
      .map(c => [c.ref,'/']));
    const names = sheetKeys[id].filter(key => selected.includes(key)).map(key => labels[key]);
    Object.assign(cells, {
      A1:`模拟培训记录　　第 ${index+1} 页，共 ${visible.length} 页`,
      [fields.org]:m.org || '/',
      [fields.record]:(id === 'needle' ? '' : '记录编号：') + (m.record || '/'),
      C5:m.project || '/', C6:m.part || '/', C8:m.date || '/',
      C7:`样品名称：碎石（混合样）　规格：${m.grade} mm　编号：${m.sample || '/'}\n样品数量：${m.quantity || '/'}`,
      C10:fields.equipment + '（培训器具）', [fields.condition]:'/',
      [fields.remark]:`模拟培训用。本页项目：${names.join('、')}。`,
      [fields.signature]:'检测：/　　　　　记录：/　　　　　复核：/　　　　　日期：/',
    });
    if (id === 'wash') for (const ref of ['D25','D27','F27','I27']) cells[ref] = '/';
    if (id === 'sieve') fillSieve(cells,state,result.sieve);
    if (id === 'wash') fillWash(cells,state,result,selected);
    if (id === 'density') fillDensity(cells,state,result.density);
    if (id === 'needle') fillNeedle(cells,state,result.needle);
    return renderTemplate(template,cells,index,visible.length);
  }).join('');
}
