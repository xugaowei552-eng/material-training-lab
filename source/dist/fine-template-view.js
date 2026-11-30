import {SIZES,LABELS,q,syncDryTime} from './fine-calc.js';
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=(v,d=1)=>Number.isFinite(Number(v))&&v!==''&&v!==null&&v!==undefined?q(Number(v),d).toFixed(d):'—';
export function templateValues(s,o,templates,keys){
 const maps=templates.map(t=>Object.fromEntries(t.cells.filter(c=>(c.value==null||c.value==='')&&c.r>=4&&c.r<=(t.id==='fineSieve'?39:t.id==='fineDensity'?34:33)).map(c=>[c.ref,'/']))),[a,b,c]=maps,m=s.meta;
 const name=m.type==='natural'?'天然砂':'机制砂',info=`样品名称：${name}　样品规格：0～4.75mm　样品编号：${m.sample}\n样品数量：${m.quantity}　样品状态：${m.status}　模拟培训用`;
 const common=(v,cols)=>{v[cols.project]=m.project;v[cols.part]=m.part;v[cols.info]=info;v[cols.date]=m.date;v[cols.record]=(cols.record==='M4'&&v===c?'':'记录编号：')+m.record;v[cols.equipment]='模拟培训器具（编号由实际练习填写）';};
 common(a,{project:'B5',part:'B6',info:'B7',date:'B8',record:'H4',equipment:'B10'});a.B4=m.org;
 common(b,{project:'C5',part:'C6',info:'C7',date:'C8',record:'M4',equipment:'C10'});b.A4='检测单位名称：'+m.org;
 common(c,{project:'C5',part:'C6',info:'C7',date:'C8',record:'M4',equipment:'C10'});c.C4=m.org;
 for(const v of maps){v.A1='模拟培训记录 · 不用于实际检验检测';}
 if(keys.includes('sieve')){
  for(let g=0;g<2;g++){a[g?'F12':'B12']=fmt(s.sieve.m[g]);a[g?'F23':'B23']=fmt(o.sieve.groups[g].total);a[g?'F24':'B24']=fmt(o.sieve.groups[g].loss);a[g?'F25':'B25']=fmt(o.sieve.groups[g].lossPercent,2);for(let i=0;i<7;i++){const row=i+15,r=o.sieve.groups[g].rows[i],columns=g?['F','G','H','I']:['B','C','D','E'];[r.mass,r.fraction,r.cum,r.pass].forEach((v,j)=>a[columns[j]+row]=i===6&&j>=2?'/':fmt(v,j===1||j===2?2:1));a['J'+row]=i===6?'/':fmt(o.sieve.meanPass[i]);}}
  a.C26=fmt(o.sieve.fm[0],2);a.E26=fmt(o.sieve.fm[1],2);a.I26=fmt(o.sieveMean);
 }else{for(let row=15;row<=21;row++)for(const col of 'BCDEFGHIJ')a[col+row]='/';for(const r of [12,23,24,25]){a['B'+r]='/';a['F'+r]='/'}a.C26=a.E26=a.I26='/';}
 for(const [k,start]of [['mud',30],['clay',35]]){
  a[k==='mud'?'D27':'D32']=keys.includes(k)?(s.timing?.[k]?.soak||(k==='mud'?'2h5min':'24h8min')):'/';a[k==='mud'?'H27':'H32']=keys.includes(k)?syncDryTime(s[k],s.timing?.[k]?.dry):'/';
  for(let g=0;g<2;g++){const r=s[k][g],row=start+g;for(const [col,v]of [['B',r.before],['D',r.checks[0]],['E',r.checks[1]],['G',r.after]])a[col+row]=keys.includes(k)?fmt(v):'/';a['H'+row]=keys.includes(k)?fmt(o[k][g].value,2):'/'}a['I'+start]=keys.includes(k)?fmt(o[k+'Mean']):'/';
 }
 if(keys.includes('density')){b.F15=s.timing?.density?.soak||'22h5min+2h3min';b.O15=syncDryTime(s.density,s.timing?.density?.dry);for(let g=0;g<2;g++){const r=s.density[g],v=o.density[g],row=18+g,rr=21+g;for(const [col,x]of [['B',r.checks[0]],['D',r.checks[1]],['H',r.dry],['J',r.bottle],['M',r.full]])b[col+row]=fmt(x);b['P'+row]=fmt(r.t,0);b['B'+rr]=fmt(v.rho,5);b['E'+rr]=fmt(v.relative,3);b['L'+rr]=fmt(v.value,3)}b.H21=fmt(o.relativeMean,3);b.O21=fmt(o.densityMean,3)}
 if(keys.includes('bulk')){for(let g=0;g<2;g++){const r=s.bulk[g],row=12+g;for(const [col,v]of [['B',r.volume],['E',r.cup],['H',r.full],['K',o.bulk[g].value]])c[col+row]=fmt(v,3)}c.N12=fmt(o.bulkMean,3)}
 a.A38=`模拟培训用；仅填${keys.filter(k=>['sieve','mud','clay'].includes(k)).map(k=>LABELS[k]).join('、')}。${m.zone}区，${m.category}类；三次称量为练习数据，末两次间隔见填写页。`;a.A39='试验：培训练习　　复核：/　　签名：/';b.A33='模拟培训用；仅容量瓶法表观密度。瓶加水基准按培训器具配置，未经实际称量。';b.A34='试验：培训练习　　复核：/　　签名：/';c.A32='模拟培训用；仅松散堆积密度。容量筒0.384kg、1.013L为指定培训设置。';c.A33='试验：培训练习　　复核：/　　签名：/';
 return maps;
}
export function renderTemplate(t,values,index,total){let xs=[0],ys=[0];t.columnWidths.forEach(w=>xs.push(xs.at(-1)+w));t.rowHeights.forEach(h=>ys.push(ys.at(-1)+h));const html=t.cells.map(cell=>{const st=t.styles[cell.style]||{},f=st.font||{},al=st.align||{},r=cell.r-1,c=cell.c-1,v=cell.r>=4&&cell.r<=10?'':Object.hasOwn(values,cell.ref)?values[cell.ref]:cell.value;let border='';for(const [edge,b]of Object.entries(st.borders||{}))if(b.style)border+=`border-${edge}:${b.style==='medium'?1.5:1}px solid ${b.color||'#000'};`;const numeric=typeof v==='number'||typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v);return `<div class="sheet-cell ${numeric?'numeric-cell':''}" data-cell="${t.id}:${cell.ref}" style="left:${xs[c]}px;top:${ys[r]}px;width:${xs[c+cell.colspan]-xs[c]}px;height:${ys[r+cell.rowspan]-ys[r]}px;${border}text-align:${numeric?'right':al.horizontal==='left'?'left':al.horizontal==='right'?'right':'center'};font-size:${Math.min((f.size||10)*1.2,16)}px;font-weight:${f.bold?700:400}"><span>${esc(typeof v==='string'&&v.startsWith('检测：')?'':v)}</span></div>`}).join('');return `<section class="print-sheet"><div class="sheet-caption">原始记录 ${index+1} / ${total} · ${esc(t.title)} · 模拟培训用</div><div class="sheet-grid" style="width:${xs.at(-1)}px;height:${ys.at(-1)}px">${html}<div class="training-watermark">模拟培训用</div></div></section>`}
