import {basis, TYPES, CUP, VOLUME, powderLimit} from './water-sand-calc.js?v=3';
import {fmt, renderTemplate} from './fine-template-view.js?v=2';

const cells = (values,row,map) => Object.entries(map).forEach(([column,value]) => {
  values[column+row] = value;
});

const CONFIG = {
  naturalSieve:['D','O',27], manufacturedSieve:['D','O',27], naturalDensity:['E','Q',32],
  manufacturedDensity:['E','Q',32], powder:['D','P',28], chloride:['D','N',22], mb:['D','O',33]
};

function header(sheet, meta, methods) {
  const [left,right,note] = CONFIG[sheet.id];
  const values = Object.fromEntries(sheet.cells.filter(c=>c.value==null && c.r>=11 && c.r<note).map(c=>[c.ref,'/']));
  const name = TYPES[meta.type];
  Object.assign(values, {
    A1:'模拟培训记录 · 禁止作为实际检验检测报告',
    [left+'4']:meta.org,
    [right+'4']:'记录编号：'+meta.record,
    [left+'5']:meta.project,
    [left+'6']:meta.part,
    [left+'7']:`样品名称：${name}　样品编号：${meta.sample}　样品规格：0～4.75 mm\n样品数量：${meta.quantity}　样品状态：${meta.status}`,
    [left+'8']:meta.date,
    [right+'8']:'模拟培训条件',
    [left+'9']:methods,
    [right+'9']:basis(meta),
    [left+'10']:'模拟培训仪器 · 按练习填写',
    ['A'+note]:'模拟培训用。未选及不适用项目以 / 表示。'
  });
  if (sheet.id.endsWith('Density')) {
    delete values.E4;
    values.A4='检测单位名称：'+meta.org;
    values.Q4='记录编号：';
    values.T4=meta.record;
  }
  return values;
}

function sieveValues(v,s,o) {
  const x = o.sieve;
  x.groups.forEach((group,i) => {
    const columns = i ? ['L','O','R'] : ['C','F','I'];
    const [mass,fraction,cumulative] = columns;
    v[mass+'11'] = fmt(s.sieve.groups[i].mass,0);
    group.rows.forEach((row,j) => cells(v,13+j,{
      [mass]:fmt(s.sieve.groups[i].rows[j],0), [fraction]:fmt(row.fraction),
      [cumulative]:j===6?'/':fmt(row.cumulative)
    }));
    cells(v,22,{[mass]:fmt(group.total,0)});
    cells(v,23,{[mass]:fmt(group.loss,0)});
    cells(v,24,{[mass]:fmt(group.lossPct)});
  });
  x.cumulative.forEach((value,i)=>v['U'+(13+i)]=fmt(value,0));
  Object.assign(v,{F25:fmt(x.values[0],2),J25:fmt(x.values[1],2),P25:fmt(x.value),U25:s.meta.zone+'区'});
  v.A27 = `模拟培训用。筛分判定：${x.status}。累计筛余平均取整数，细度模数结果保留一位小数。`;
}

function washValues(v,s,out,key,start,columns) {
  const [before,first,second,after,result,average] = columns;
  s[key].forEach((r,i) => cells(v,start+i,{
    [before]:fmt(r.before),[first]:fmt(r.checks[0]),[second]:fmt(r.checks[1]),
    [after]:fmt(r.after),[result]:fmt(out[key].values[i])
  }));
  v[average+start] = fmt(out[key].value);
}

function densityValues(v,s,o,keys) {
  if (keys.includes('density')) {
    v.E11=s.timing?.density?.soak||'22h5min+2h3min'; v.P11=s.timing?.density?.dry||'9h25min';
    s.density.forEach((r,i) => cells(v,14+i,{B:fmt(r.checks[0]),D:fmt(r.checks[1]),G:fmt(r.dry),I:fmt(r.bottle),K:fmt(r.full),N:fmt(r.t1,0),
      P:fmt(r.t2,0),R:fmt(o.density.rows[i].alpha,3),T:fmt(o.density.values[i],0)}));
    v.V14=fmt(o.density.value,0);
  }
  if (keys.includes('bulk')) {
    s.bulk.forEach((r,i) => cells(v,17+i,{B:fmt(CUP,3),G:fmt(r.full,3),L:fmt(VOLUME,3),O:fmt(o.bulk.values[i],0)}));
    v.R17=fmt(o.bulk.value,0);
    v.V17=Number.isFinite(o.bulk.voids)?fmt(o.bulk.voids,0):'/';
  }
  if (keys.includes('mud')) {
    v.D22=s.timing?.mud?.soak||'2h5min'; v.P22=s.timing?.mud?.dry||'9h18min';
    washValues(v,s,o,'mud',25,['E','I','K','N','P','T']);
  }
  if (keys.includes('clay')) {
    v.E27=s.timing?.clay?.soak||'24h8min'; v.P27=s.timing?.clay?.dry||'9h32min';
    washValues(v,s,o,'clay',30,['E','I','K','N','P','T']);
  }
}

export function previewSheets(templates,s,o,keys) {
  const natural = s.meta.type==='natural', prefix = natural?'natural':'manufactured';
  const pages = [];
  const add = (key,methods,fill) => {
    const template = templates[key];
    const values = header(template,s.meta,methods);
    fill(values);
    pages.push({template,values});
  };
  if (keys.includes('sieve')) add(prefix+'Sieve','JTS/T 236—2019 第 6.2 节',v=>sieveValues(v,s,o));
  const densityKeys = keys.filter(k=>['density','bulk','mud','clay'].includes(k));
  if (densityKeys.length) {
    const sections = {density:'6.3',bulk:'6.5',mud:'6.7',clay:'6.8'};
    add(prefix+'Density','JTS/T 236—2019 '+densityKeys.map(k=>sections[k]).join('、'),v=>densityValues(v,s,o,densityKeys));
  }
  if (keys.includes('chloride')) add('chloride','JTS/T 236—2019 第 6.13.1 条',v=>{
    const r = s.chloride;
    cells(v,19,{B:s.meta.sample,D:'硝酸银滴定法',F:fmt(r.concentration,4),J:fmt(r.solution), M:fmt(r.blank),
      P:fmt(r.mass,0),R:fmt(o.chloride.value,3),T:'/'});
    v.A22='模拟培训用。样品一次滴定，结果采用该单值。';
  });
  if (keys.includes('mb')) {
    const {additions}=o.mb;
    const sheetCount=Math.max(1,Math.ceil(additions.length/30));
    for (let i=0;i<sheetCount;i++) {
      add('mb','JTS/T 236—2019 亚甲蓝溶液法',v=>{
        v.D11='5.00 mm 预筛'; v.O11=fmt(s.mb.mass,0);
        additions.slice(i*30,i*30+30).forEach((step,j)=>{
          const [count,dose,time,halo]=j<15?['C','D','G','J']:['L','N','Q','T'];
          cells(v,13+j%15,{[count]:i*30+j+1,[dose]:fmt(step.dose,0),[time]:fmt(step.time,0),[halo]:step.label});
        });
        if (i===sheetCount-1) {
          cells(v,29,{D:fmt(s.mb.preDry,2),I:fmt(s.mb.dry,2),M:fmt(o.mb.moisture),Q:fmt(o.mb.required,2)});
          cells(v,31,{I:fmt(s.mb.mass,0),M:fmt(o.mb.volume,0),Q:fmt(o.mb.value)});
        }
        v.A33=`模拟培训用。每次加液占一行，色晕复查结果记在本行。${sheetCount>1?`（${i+1}/${sheetCount}）`:''}`;
      });
    }
  }
  if (keys.includes('powder')) add('powder','采用 JTS/T 236—2019 第 6.7.2 条水洗法（培训口径）',v=>{
    v.D15='105 ± 5 ℃'; v.O15=s.timing?.powder?.dry||'9h28min';
    washValues(v,s,o,'powder',18,['D','H','J','M','O','S']);
    const limit = powderLimit(o.mb.value,s.meta.category);
    v.A28=`模拟培训用。石粉以 400.0 g 水洗试样计算，MB ${fmt(o.mb.value)} g/kg。判定限值 ${fmt(limit)}%，${o.powder.status}。`;
  });
  return pages;
}

export function previewHtml(templates,s,out,keys) {
  const pages = previewSheets(templates,s,out,keys);
  return pages.map(({template,values},i)=>renderTemplate(template,values,i,pages.length)).join('');
}
