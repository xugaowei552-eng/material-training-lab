import {esc,fmt,renderTemplate} from './fine-template-view.js?v=2';
import {TYPES,LABELS,q,viscosity,finenessDecimals,flowDurationText} from './cement-calc.js?v=8';
export {esc,fmt};
export function clock(start,minutes,full=false,seconds=false){const d=new Date(Date.parse(start)+Number(minutes)*60000);if(!Number.isFinite(d.getTime()))return '—';const h=String(d.getHours()).padStart(2,'0'),m=String(d.getMinutes()).padStart(2,'0');const suffix=seconds?':'+String(d.getSeconds()).padStart(2,'0'):'';return full?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${h}:${m}${suffix}`:`${h}:${m}${suffix}`} 
export function reading(r,waterway=false){return r.stage==='initial'?fmt(r.bottom,0):r.ring?(waterway||fmt(r.small)==='—'?'无痕':`无痕 / ${Number(r.small)<=1?'≤1':'>1'} mm`):'有痕'}
function flowValues(state,result){
 const f=state.flow||{};
 return {
  specimen:String(f.specimen??'1'),
  startTime:String(f.startTime??'0:00.00'),
  endTime:flowDurationText(f.duration)||'—',
  cement:fmt(f.cement??450.0,1),
  sand:fmt(f.sand??1349.5,1),
  water:fmt(f.water??225,0),
  diameter1:fmt(f.diameters[0],2),
  diameter2:fmt(f.diameters[1],2),
  mean:fmt(result.flowMean,0)
 };
}
function prepareWaterwayTemplates(s,o,templates,keys){
 const groups=[['consistency','fineness'],['density','blaine','setting','soundness','flow']];
 return templates.flatMap((template,i)=>{
  const used=groups[i].filter(k=>keys.includes(k));
  if(!used.length)return [];
  const values=Object.fromEntries(template.cells.filter(c=>c.r>=4&&(c.value==null||c.value==='')).map(c=>[c.ref,'/']));
  const col=i===0?'E':'D';
  const setRow=(row,entries)=>{for(const [column,value] of Object.entries(entries))values[column+row]=value};
  Object.assign(values,{
   A1:'水运水泥模拟培训原始记录',
   A4:'检测单位名称：'+s.meta.org,T4:s.meta.record,
   [col+'5']:s.meta.project,[col+'6']:s.meta.part,
   [col+'7']:`样品：${TYPES[s.meta.type]} ${s.meta.grade}　编号：${s.meta.sample}\n数量：${s.meta.quantity}　状态：${s.meta.status}`,
   [col+'8']:s.meta.date,P8:'模拟条件：室温20 ℃，养护20 ℃、湿度≥90%',
   [col+'9']:'JTS/T 236—2019',P9:'GB 175—2023',
   [col+'10']:'培训器具，实际编号按练习记录'
  });
  if(used.includes('fineness')){
   const d=finenessDecimals(s);
   values.A14=s.fineness.screen+' μm 负压筛';
   s.fineness.rows.slice(0,2).forEach((r,g)=>setRow(14+g,{E:fmt(r.mass,2),H:fmt(r.retained,2),K:fmt(o.fineness[g].value,d),Q:fmt(o.fineness[g].corrected,d)}));
   values.N14=fmt(s.fineness.coefficient,2);
   values.T14=fmt(o.finenessMean,d);
  }
  if(used.includes('consistency')){
   s.consistency.rows.forEach((r,g)=>setRow(19+g,{E:fmt(r.mass),J:fmt(r.water),O:fmt(r.bottom,0)}));
   values.T19=fmt(o.consistencyMean);
  }
  if(used.includes('density')){
   s.density.forEach((r,g)=>setRow(13+g,{D:fmt(r.v1),G:fmt(r.t1),J:fmt(r.mass,2),M:fmt(r.v2),P:fmt(r.t2),S:fmt(o.density[g].value,2)}));
   values.V13=fmt(o.densityMean,2);
  }
  if(used.includes('blaine')){
   const c=s.calibration;
   setRow(17,{E:fmt(c.density*c.volume*(1-c.porosity),3),G:fmt(c.temperature),I:fmt(c.density,2),K:fmt(c.volume,3),N:fmt(c.porosity,3),P:fmt(viscosity(c.temperature),3),S:fmt(c.time),U:fmt(c.surface*10,0)});
   s.blaine.forEach((r,g)=>setRow(18+g,{E:fmt(r.mass,3),G:fmt(r.temperature),I:fmt(r.density,2),K:fmt(c.volume,3),N:fmt(r.porosity,3),P:fmt(o.blaine[g].viscosity,3),S:fmt(r.time),U:fmt(o.blaine[g].value*10,0)}));
   values.W18=fmt(o.blaineMean*10,0);
  }
  if(used.includes('soundness')){
   s.soundness.rows.forEach((r,g)=>setRow(23+g,{E:fmt(r.c),I:fmt(r.a),M:fmt(o.soundness.values[g])}));
   values.S23=fmt(o.soundnessMean);
  }
  if(used.includes('setting')){
   Object.assign(values,{A27:clock(s.setting.start,0),A31:fmt(s.setting.mass),A34:fmt(s.setting.water),G36:fmt(o.initial,0),S36:fmt(o.final,0)});
   const timeRows=[26,28,30,32,34],columns=['G','J','M','P','S','V'];
   s.setting.rows.slice(0,30).forEach((r,j)=>{
    const col=columns[j%columns.length],row=timeRows[Math.floor(j/columns.length)];
    values[col+row]=clock(s.setting.start,r.minute);
    values[col+(row+1)]=reading(r,true);
   });
  }
  if(used.includes('flow')){
   const f=flowValues(s,o);
   setRow(38,{E:f.cement,M:f.sand,U:f.water});
   setRow(40,{A:f.specimen,E:f.startTime,I:f.endTime,M:f.diameter1,Q:f.diameter2,U:f.mean});
  }
  let note='模拟培训用。';
  if(used.includes('setting'))note+='初凝记录距底读数（mm）。终凝记录环形附件是否留痕。';
  if(used.includes('setting')&&s.setting.rows.length>30)note+='其余读数见续页。';
  if(used.includes('fineness')&&s.fineness.third)note+='第三次筛析及采用结果对见续页。';
  if(used.includes('soundness'))note+='安定性：'+o.soundnessJudgment+'。';
  values[i===0?'A28':'A42']=note;
  values[i===0?'A29':'A43']='检测：培训练习　记录：/　复核：/　日期：'+s.meta.date;
  return [{template,values,keys:used}];
 });
}
export function prepareTemplates(s,o,templates,mapping,keys){
 if(s.meta.waterway)return prepareWaterwayTemplates(s,o,templates,keys);
 const physical=s.meta.type==='PO'?'cementFineness':'cementBlaine',assign={cementCommon:keys.filter(k=>['consistency','soundness'].includes(k)),cementFineness:keys.includes('fineness')?['fineness']:[],cementBlaine:keys.includes('blaine')?['blaine']:[]};assign[physical].push(...keys.filter(k=>['setting','flow','density'].includes(k)));
 return templates.filter(t=>assign[t.id].length).map(t=>{const used=assign[t.id],a=Object.fromEntries(t.cells.filter(c=>c.r>=4&&(c.value==null||c.value==='')).map(c=>[c.ref,'/'])),map=mapping[t.id],meta=map.metadata;
  a.A1='模拟培训原始记录 · 不用于实际检验检测';for(const [name,v]of Object.entries({institution:s.meta.org,project:s.meta.project,use:s.meta.part,sampleInfo:`样品名称：${TYPES[s.meta.type]}　强度等级：${s.meta.grade}　编号：${s.meta.sample}\n数量：${s.meta.quantity}　状态：${s.meta.status}　模拟培训用`,testDate:s.meta.date,environment:'培训条件：20℃；养护20℃/≥90%RH（模拟）',record:s.meta.record,equipment:'培训器具；实际练习编号由填写者录入',basis:[...new Set(used.map(k=>k==='fineness'?'GB/T 1345—2026':k==='density'?'GB/T 208—2014':k==='blaine'?'GB/T 8074—2008':k==='flow'?'GB/T 2419—2005':'GB/T 1346—2024'))].join('；'),judgementBasis:'GB 175—2023；流动度为项目培训要求'}))a[meta[name]]=v;
  if(used.includes('consistency')){s.consistency.rows.slice(0,5).forEach((r,i)=>{const row=14+i;a['A'+row]=fmt(r.mass);a['B'+row]=fmt(r.water);a['C'+row]=fmt(r.bottom,0)});a.F14=fmt(o.consistencyMean)}
  if(used.includes('soundness')){s.soundness.rows.forEach((r,i)=>{const row=i?15:13;a['H'+row]=r.id;a['I'+row]=r.abnormal?'是':'否';a['K'+row]=fmt(r.a);a['L'+row]=fmt(r.c);a['M'+row]=fmt(o.soundness.values[i])});a.N13=fmt(o.soundnessMean);a.P13=fmt(o.soundness.diff)}
  if(t.id==='cementCommon'&&map.strengthMix){const m=map.strengthMix,mix=Array.isArray(s.strengthMix)&&s.strengthMix.length===2?s.strengthMix:[{cement:450.0,sand:1349.4,water:225},{cement:449.9,sand:1349.8,water:225}];mix.forEach((r,i)=>{const row=m.rows[i];a[m.cement+row]=fmt(r.cement,1);a[m.sand+row]=fmt(r.sand,1);a[m.water+row]=fmt(r.water,0)})}
  if(used.includes('fineness')){a.A11=`水泥细度试验 · ${s.fineness.screen}μm负压筛`;for(let g=0;g<2;g++){const r=s.fineness.rows[g],row=13+g;a['A'+row]=g+1;a['B'+row]=fmt(r.mass,2);a['D'+row]=fmt(r.retained,2);a['G'+row]=fmt(o.fineness[g].value,2);a['L'+row]=fmt(o.fineness[g].corrected,2)}a.J13=fmt(s.fineness.coefficient,2);a.O13=fmt(o.finenessMean,2);a.D15='培训环境：湿度≤50%';a.M15='2';a.N15='/';a.O15='/'}
  if(used.includes('blaine')){const c=s.calibration;for(const [col,v,d]of [['B',c.density,2],['C',c.volume,3],['E',c.porosity,3],['G',q(c.density*c.volume*(1-c.porosity),3),3],['I',c.temperature,1],['J',c.time,1],['L',viscosity(c.temperature),3],['N',c.surface*10,0]])a[col+14]=fmt(v,d);for(let g=0;g<2;g++){const row=g+15,r=s.blaine[g];for(const [col,v,d]of [['B',r.density,2],['C',c.volume,3],['E',r.porosity,3],['G',r.mass,3],['I',r.temperature,1],['J',r.time,1],['L',o.blaine[g].viscosity,3],['N',o.blaine[g].value*10,0]])a[col+row]=fmt(v,d)}a.P15=fmt(o.blaineMean*10,0);a.D17='培训环境：湿度≤50%'}
  if(used.includes('setting')){const m=map.setting;a[m.start]=clock(s.setting.start,0,true);a[m.mass]=fmt(s.setting.mass);a[m.water]=fmt(s.setting.water);s.setting.rows.slice(0,30).forEach((r,i)=>{const row=m.rows[i%10],cols=m.columnGroups[Math.floor(i/10)];a[cols.sequence+row]=i+1;a[cols.time+row]=clock(s.setting.start,r.minute);a[cols.reading+row]=reading(r)});a[m.initial]=fmt(o.initial,0);a[m.final]=fmt(o.final,0)}
  if(used.includes('flow')){
   const m=map.flow,f=flowValues(s,o);
   Object.assign(a,{[m.cement]:f.cement,[m.sand]:f.sand,[m.water]:f.water,[m.specimen]:f.specimen,[m.startTime]:f.startTime,[m.endTime]:f.endTime,[m.diameter1]:f.diameter1,[m.diameter2]:f.diameter2,[m.mean]:f.mean});
  }
  if(used.includes('density')){const m=map.density;for(let g=0;g<2;g++){const row=m.rows[g],r=s.density[g];a[m.specimen+row]='D-0'+(g+1);for(const [col,v,d]of [[m.liquidVolume,r.v1,1],[m.totalVolume,r.v2,1],[m.temperature1,r.t1,1],[m.temperature2,r.t2,1],[m.mass,r.mass,2],[m.density,o.density[g].value,2]])a[col+row]=fmt(v,d)}a[m.mean]=fmt(o.densityMean,2)}
  let note='模拟培训用；仅填'+used.map(k=>LABELS[k]).join('、')+'。';if(used.includes('setting'))note+=`初凝记录距底读数（mm）。终凝记录环形附件痕迹及无痕时小端针沉深是否超过1 mm。共${s.setting.rows.length}条${s.setting.rows.length>30?'，余项见续页':''}。`;if(used.includes('fineness')&&s.fineness.third)note+=`三次结果采用第${o.finenessPair.map(i=>i+1).join('、')}次，见续页。`;if(used.includes('blaine'))note+=`标样证书${s.calibration.certificate}；360.6m²/kg=3606cm²/g。`;if(used.includes('soundness'))note+=`首次判定：${o.soundnessJudgment}。`;a[map.remark]=note;a[map.signatures]='检测：培训练习　记录：/　复核：/　日期：'+s.meta.date;
  return {template:t,values:a,keys:used};
 });
}
export function sheets(s,o,templates,mapping,keys){const items=prepareTemplates(s,o,templates,mapping,keys),extra=[];
 if(keys.includes('setting')&&s.setting.rows.length>30)for(let start=30;start<s.setting.rows.length;start+=25){const rows=s.setting.rows.slice(start,start+25);extra.push(`<section class="print-sheet cement-continuation"><div class="sheet-caption">凝结时间原始记录续页 · ${esc(s.meta.sample)} · 模拟培训用</div><table class="data-table"><thead><tr><th>序号</th><th>阶段</th><th>经过min</th><th>日期 / 时刻</th><th>读数 / mm</th><th>确认</th></tr></thead><tbody>${rows.map((r,j)=>`<tr><td>${start+j+1}</td><td>${r.stage==='initial'?'初凝':'终凝'}</td><td>${r.minute}</td><td>${clock(s.setting.start,r.minute,true)}</td><td>${esc(reading(r,s.meta.waterway))}</td><td>${r.confirm?'即时复测':'常规'}</td></tr>`).join('')}</tbody></table><p>初凝记录距底读数（mm）。终凝记录环形附件痕迹。在公路水泥记录中，无痕读数同时标明小端针沉深是否超过1 mm。</p></section>`)}
 if(keys.includes('fineness')&&s.fineness.third){const r=s.fineness.rows[2],d=finenessDecimals(s);extra.push(`<section class="print-sheet cement-continuation"><div class="sheet-caption">细度第三次记录 · 模拟培训用</div><p>样品：${esc(s.meta.sample)}；筛孔${s.fineness.screen}μm；修正系数${fmt(s.fineness.coefficient,2)}</p><table class="data-table"><thead><tr><th>称样g</th><th>筛余g</th><th>未修正%</th><th>修正后%</th><th>采用的结果对</th><th>最终平均%</th></tr></thead><tbody><tr><td>${fmt(r.mass,2)}</td><td>${fmt(r.retained,2)}</td><td>${fmt(o.fineness[2].value,d)}</td><td>${fmt(o.fineness[2].corrected,d)}</td><td>第${o.finenessPair.map(i=>i+1).join('、')}次</td><td>${fmt(o.finenessMean,d)}</td></tr></tbody></table></section>`)}
 if(keys.includes('soundness')&&s.soundness.retest.enabled){extra.push(`<section class="print-sheet cement-continuation"><div class="sheet-caption">雷氏夹复验记录 · 模拟培训用</div><p>样品：${esc(s.meta.sample)}；首次：${fmt(o.soundnessMean)}mm，差${fmt(o.soundness.diff)}mm。</p><table class="data-table"><thead><tr><th>试件</th><th>A/mm</th><th>C/mm</th><th>C−A/mm</th><th>养护异常</th></tr></thead><tbody>${s.soundness.retest.rows.map((r,i)=>`<tr><td>${esc(r.id)}</td><td>${fmt(r.a)}</td><td>${fmt(r.c)}</td><td>${fmt(r.c-r.a)}</td><td>${r.abnormal?'是':'否'}</td></tr>`).join('')}</tbody></table><p>试饼复验：${{pass:'合格',fail:'不合格',pending:'待录入'}[s.soundness.retest.cake]}；本轮结论：${o.soundnessJudgment}</p></section>`)}
 return items.map(({template,values},i)=>renderTemplate(template,values,i,items.length)).join('')+extra.join('');
}
