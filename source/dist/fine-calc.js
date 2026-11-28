import {roundEven as q,mean,finite,water,clone,sieveCurves,sievePairWithinLimit,dryingPair,dryingReadings,dryingStable,restoreDryingRecords,dryingAdoptedPath,parseDurationHours,formatIntervalDisplay,syncDryTime,randomDryDuration,randomMudSoakDuration,randomClaySoakDuration,randomDensitySoakDuration,defaultTiming} from './calc.js';
export {q,mean,finite,water,clone,restoreDryingRecords,dryingAdoptedPath,formatIntervalDisplay,syncDryTime,defaultTiming};
export const SIZES=[4.75,2.36,1.18,.6,.3,.15,'底'];
export const LABELS={sieve:'筛分',density:'表观密度',mud:'含泥量',clay:'泥块含量',bulk:'堆积密度'};
export const DECIMALS={sieve:1,density:3,mud:1,clay:1,bulk:3};
export const BOTTLES=[637.1,626.5,645.1,682.1];
const COMMON=[[0,10],[0,25],[10,50],[41,70],[70,92]];
export function ranges(type='natural',zone=2){const first=Number(zone)===1?[[0,10],[5,35],[35,65],[71,85],[80,95]]:Number(zone)===3?[[0,10],[0,15],[0,25],[16,40],[55,85]]:COMMON;return [...first,type==='natural'?[90,100]:Number(zone)===1?[85,97]:Number(zone)===3?[75,94]:[80,94]].map(x=>[...x])}
export const defaults=type=>type==='manufactured'?['sieve','density','bulk']:['sieve','mud','clay','density'];
export const available=type=>type==='manufactured'?['sieve','density','bulk']:Object.keys(LABELS);
export function classification(f){return f>=3.1&&f<=3.7?'粗砂':f>=2.3&&f<=3?'中砂':f>=1.6&&f<=2.2?'细砂':'表6.3.3未列范围'}
export const TARGETS={sieveMode:'fm',fm:2.8,density:2.660,mud:1.4,clay:.5,bulk:1.500,passing:[97,85,65,43,18,5]};
export function sample(type='natural'){
 const manufactured=type==='manufactured';
 const timing=defaultTiming();
 const s={meta:{type,zone:2,category:'II',org:'试验检测培训中心',project:'细集料模拟培训',part:'新员工练习',sample:manufactured?'TRAIN-JZS-0001':'TRAIN-TRS-0001',record:'XL-TRAIN-0001',date:'2026-11-25',quantity:'25 kg',status:'干燥、洁净'},selected:defaults(type),timing:{density:timing.density,mud:timing.mud,clay:timing.clay},sieve:{m:manufactured?[507.9,511.1]:[513.7,507.5],rows:manufactured?[[0,0],[41.9,45.4],[154,154.1],[112.9,111.2],[91.6,88.8],[50.1,52.4],[57.1,58.7]]:[[15.8,14.4],[61,58.1],[116.5,111.3],[107.2,103.1],[148.4,151.2],[57.4,63],[6.5,6.1]]},density:manufactured?[{dry:324.7,bottle:637.1,full:840.4,t:23},{dry:324.8,bottle:626.5,full:829.5,t:23}]:[{dry:324.8,bottle:645.1,full:848.4,t:23},{dry:324.9,bottle:682.1,full:884.8,t:23}],mud:[{before:417.6,after:412.4},{before:412.6,after:406.1}],clay:[{before:206.1,after:204.8},{before:209.4,after:208.5}],bulk:[{cup:.384,volume:1.013,full:1.896},{cup:.384,volume:1.013,full:1.911}]};
 for(const k of ['density','mud','clay'])for(const r of s[k]){const x=r.dry??r.after;r.checks=dryingReadings(x,1,k==='density'?325:r.before);r.interval=s.timing[k].dry}
 return s;
}
export function calculate(s){
 const o={issues:[],sieve:{groups:[],meanCum:[],meanPass:[],fm:[]},density:[],mud:[],clay:[],bulk:[]},issue=(type,msg)=>o.issues.push({type,msg});
 const n=x=>finite(x)?Number(x):NaN;
 const positive=(x,k,label,zero=false)=>{if(!finite(x)||n(x)<0||(!zero&&n(x)===0))issue(k,label+'须为有效'+(zero?'非负':'正')+'数')};
 const precision=(x,d,k)=>{if(finite(x)&&q(n(x),d)!==n(x))issue(k,`称量精度应为${d}位小数，请确认输入`) };
 const constant=(r,k,i)=>{const [first,second]=dryingPair(r.checks);if(!finite(first)||!finite(second))issue(k,`第${i+1}组须填写两次烘干称量`);else if(!dryingStable(first,second))issue(k,`第${i+1}组两次质量变化超过0.1%，未达恒重`);if(finite(second)&&Math.abs(n(second)-n(r.dry??r.after))>.001)issue(k,`第${i+1}组恒重采用值须与第二次称量一致`);const hours=parseDurationHours(r.interval);if(!Number.isFinite(hours)||hours<3)issue(k,`第${i+1}组两次称量间隔须≥3h`);(r.checks||[]).forEach(x=>precision(x,1,k))};
 if(!['natural','manufactured'].includes(s.meta.type)||![1,2,3].includes(Number(s.meta.zone))||!['I','II','III'].includes(s.meta.category))issue('sieve','请选择有效的砂种、级配区和类别');
 for(let g=0;g<2;g++){
  const m=n(s.sieve.m[g]),vals=s.sieve.rows.map(r=>n(r[g]));positive(m,'sieve',`第${g+1}组筛前质量`);if(m<500)issue('sieve',`第${g+1}组筛前质量须≥500.0g（默认4.75mm档）`);precision(m,1,'sieve');vals.forEach((v,i)=>{positive(v,'sieve',`${g+1}组${SIZES[i]}筛余`,true);precision(v,1,'sieve')});
  const total=q(vals.reduce((a,b)=>a+b,0)),loss=q(m-total),lossPercent=q(loss/m*100,2);if(loss<-.00001||loss/m*100>.5+1e-8)issue('sieve',`第${g+1}组筛分损耗须为0～0.5%，当前${lossPercent}%`);
  let a=0;const rows=vals.map((v,i)=>{const fraction=q(v/total*100,2);a=q(a+fraction,2);return {mass:v,fraction,cum:i===6?NaN:a,pass:i===6?NaN:q(100-a,1)}});
  const A=rows.slice(0,6).map(r=>r.cum),fm=q((A.slice(1).reduce((a,b)=>a+b,0)-5*A[0])/(100-A[0]),2);o.sieve.groups.push({total,loss,lossPercent,rows});o.sieve.fm.push(fm);
 }
 o.sieve.meanCum=SIZES.slice(0,6).map((_,i)=>q(mean(o.sieve.groups.map(g=>g.rows[i].cum)),1));o.sieve.meanPass=SIZES.slice(0,6).map((_,i)=>q(mean(o.sieve.groups.map(g=>g.rows[i].pass)),1));o.sieveMean=q(mean(o.sieve.fm),1);o.sieveDiff=q(Math.abs(o.sieve.fm[0]-o.sieve.fm[1]),2);o.sieveLimit=.2;
 if(o.sieveDiff>.2+1e-8)issue('sieve','两次细度模数差超过0.20，须重新试验');
 const limits=ranges(s.meta.type,s.meta.zone);const deviations=o.sieve.meanCum.map((v,i)=>Math.max(limits[i][0]-v,v-limits[i][1],0));o.sieve.deviations=deviations;o.sieve.deviationSum=q(deviations.filter((_,i)=>i!==0&&i!==3).reduce((a,b)=>a+b,0),1);o.sieveJudgment=deviations.some((v,i)=>(i===0||i===3)&&v>1e-8)||o.sieve.deviationSum>5+1e-8||s.meta.category==='I'&&Number(s.meta.zone)!==2?'不符合':'符合';
 for(const k of ['mud','clay']){s[k].forEach((r,i)=>{positive(r.before,k,`${i+1}组试验前质量`);positive(r.after,k,`${i+1}组恒重质量`,true);if(n(r.after)>n(r.before))issue(k,'试验后质量不能大于试验前质量');precision(r.before,1,k);precision(r.after,1,k);constant(r,k,i);o[k].push({value:q((n(r.before)-n(r.after))/n(r.before)*100,2)})});o[k+'Mean']=q(mean(o[k].map(x=>x.value)),1);o[k+'Diff']=q(Math.abs(o[k][0].value-o[k][1].value),2);o[k+'Limit']=k==='mud'?.5:1.5;if(o[k+'Diff']>o[k+'Limit']+1e-8)issue(k,`两次单值差超过${o[k+'Limit']}个百分点，须重新试验`)}
 s.density.forEach((r,i)=>{for(const k of ['dry','bottle','full']){positive(r[k],'density',`${i+1}组${k==='dry'?'烘干':k==='bottle'?'瓶加水':'瓶水砂'}质量`);precision(r[k],1,'density')}if(![21,22,23,24,25].includes(n(r.t)))issue('density','水温采用21～25℃整数');const denominator=n(r.dry)+n(r.bottle)-n(r.full);if(!(denominator>0&&denominator<n(r.dry)))issue('density',`${i+1}组瓶水砂质量关系无效`);const relative=q(n(r.dry)/denominator,3),rho=water(n(r.t));o.density.push({relative,rho,value:q(relative*rho,3)});constant(r,'density',i)});
 o.densityMean=q(mean(o.density.map(x=>x.value)),3);o.relativeMean=q(mean(o.density.map(x=>x.relative)),3);o.densityDiff=q(Math.abs(o.density[0].relative-o.density[1].relative),3);o.densityLimit=.02;if(o.densityDiff>.02+1e-8)issue('density','两次表观相对密度差超过0.020，须重新试验');
 s.bulk.forEach((r,i)=>{for(const [k,d]of [['cup',3],['volume',3],['full',3]]){positive(r[k],'bulk',`${i+1}组${k==='cup'?'空筒质量':k==='volume'?'容积':'筒加砂质量'}`);precision(r[k],d,'bulk')}if(n(r.full)<=n(r.cup))issue('bulk','筒加砂质量须大于空筒质量');if(n(r.cup)!==.384||n(r.volume)!==1.013)issue('bulk','本次培训容量筒固定为0.384kg、1.013L');o.bulk.push({value:q((n(r.full)-n(r.cup))/n(r.volume),3)})});o.bulkMean=q(mean(o.bulk.map(x=>x.value)),3);o.bulkDiff=q(Math.abs(o.bulk[0].value-o.bulk[1].value),3);o.bulkLimit=.035;if(o.bulkDiff>.035+1e-8)issue('bulk','两次堆积密度差超过0.035g/cm³，须重新试验');
 for(const k of ['density','bulk','mud','clay']){const v=o[k+'Mean'],max={I:{mud:1,clay:0},II:{mud:3,clay:1},III:{mud:5,clay:2}}[s.meta.category]||{};o[k+'Judgment']=k==='mud'||k==='clay'?s.meta.type==='manufactured'?'不适用':v<=max[k]?'符合':'不符合':v>=(k==='density'?2.5:1.4)?'符合':'不符合'}
 for(const k of Object.keys(LABELS))if(o.issues.some(x=>x.type===k)||!Number.isFinite(o[k+'Mean']))o[k+'Judgment']='记录待修正';
 return o;
}
function gradingCurve(type,zone,want,random){
 const rs=ranges(type,zone);for(let attempt=0;attempt<200;attempt++){
  const a0=q(random()*10,2),low=[a0],high=rs.map(x=>x[1]);high[0]=a0;
  for(let i=1;i<6;i++)low.push(Math.max(rs[i][0],low.at(-1)));
  for(let i=4;i>=1;i--)high[i]=Math.min(high[i],high[i+1]);
  const sum=a=>a.slice(1).reduce((a,b)=>a+b,0),needed=want*(100-a0)+5*a0,lo=sum(low),hi=sum(high);
  if(needed<lo||needed>hi)continue;const f=(needed-lo)/(hi-lo),a=low.map((v,i)=>v+(high[i]-v)*f);
  for(let j=0;j<60;j++){const i=1+Math.floor(random()*5),k=1+Math.floor(random()*5);if(i===k)continue;const b=[...a],d=(random()-.5)*12;b[i]+=d;b[k]-=d;if(b.every((v,i)=>v>=rs[i][0]&&v<=rs[i][1]&&(!i||v>=b[i-1])))a.splice(0,6,...b)}
  return a;
 }throw Error('该细度模数与所选级配区无法同时生成，请调整目标或级配区');
}
function validate(t,keys){for(const k of keys){if(k==='sieve'){if(t.sieveMode==='passing'){if(!Array.isArray(t.passing)||t.passing.length!==6||t.passing.some((v,i)=>!finite(v)||v<0||v>100||q(Number(v),1)!==Number(v)||i>0&&Number(v)>Number(t.passing[i-1])))throw Error('逐筛目标须为从大孔到小孔不增加的0～100%通过率，保留1位小数')}else if(!finite(t.fm)||t.fm<=0||t.fm>=5||q(Number(t.fm),1)!==Number(t.fm))throw Error('目标细度模数须为0～5之间的1位小数');}else{const v=Number(t[k]),d=DECIMALS[k];if(!finite(t[k])||q(v,d)!==v||v<0||(k==='density'?(v<=1.1||v>=5):k==='bulk'?(v<=.2||v>=3):v>100))throw Error(`${LABELS[k]}目标无效；密度保留3位，含泥/泥块平均保留1位小数`)}}}
export const TRAINING_DIFF_LIMITS={mud:.25,clay:.15};
export function generate(base,targets,selection=base.selected,random=Math.random){
 const keys=[...new Set(typeof selection==='string'?[selection]:selection)];if(!keys.length||keys.some(k=>!available(base.meta.type).includes(k)))throw Error('请选择适用于当前砂种的参数');validate(targets,keys);
 if(keys.includes('sieve')&&base.meta.category==='I'&&Number(base.meta.zone)!==2)throw Error('Ⅰ类砂按表6.3.4-2须选2区，请先修改级配区或类别');
 const result=clone(base),pick=(a,b)=>a+(b-a)*random();
 result.timing=clone(base.timing??defaultTiming());
 // Transactional: a failed parameter never replaces any existing record.
 for(const key of keys){let accepted=false;
  for(let trial=0;trial<700;trial++){
   const s=clone(result);
   let timingEntry=null;
   if(key==='sieve'){
    const target=Number(targets.fm);
    let means;try{means=targets.sieveMode==='passing'?targets.passing.map(v=>100-Number(v)):gradingCurve(s.meta.type,s.meta.zone,target,random)}catch{continue}
    const curves=sieveCurves(means,ranges(s.meta.type,s.meta.zone),random);
    s.sieve={m:[],rows:Array.from({length:7},()=>[])};
    for(let g=0;g<2;g++){const m=q(pick(501,525)),total=q(m-pick(.1,1.2));s.sieve.m.push(m);let previous=0;for(let i=0;i<6;i++){const cumulative=q(total*curves[g][i]/100);s.sieve.rows[i][g]=q(cumulative-previous);previous=cumulative}s.sieve.rows[6][g]=q(total-previous)}
   }else if(key==='density'){
    const pool=[...BOTTLES];for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}const half=pick(.0005,.008),dryTime=randomDryDuration(random);
    timingEntry={soak:randomDensitySoakDuration(random),dry:dryTime};
    s.density=[0,1].map((_,g)=>{const dry=q(pick(322,325)),baseline=pool[g],bottle=q(baseline+(Math.floor(random()*5)-2)/10),wanted=Number(targets.density)+(g?half:-half),full=q(dry+bottle-dry/(wanted/water(23)));return {dry,bottle,full,baseline,t:23,checks:dryingReadings(dry,1,325),interval:dryTime}});
   }else if(key==='bulk'){
    const half=pick(.001,.016);s.bulk=[0,1].map((_,g)=>({cup:.384,volume:1.013,full:q(.384+(Number(targets.bulk)+(g?half:-half))*1.013,3)}));
   }else{
    const target=Number(targets[key]),cap=TRAINING_DIFF_LIMITS[key],half=Math.min(target,100-target,cap/2)*pick(.1,.92),center=target===0||target===100?target:target+pick(-.018,.018),dryTime=randomDryDuration(random);
    timingEntry={soak:key==='mud'?randomMudSoakDuration(random):randomClaySoakDuration(random),dry:dryTime};
    s[key]=[0,1].map((_,g)=>{const before=q(pick(key==='mud'?400:200,key==='mud'?440:240)),want=Math.max(0,Math.min(100,center+(g?half:-half))),after=q(before*(1-want/100));return {before,after,checks:dryingReadings(after,1,before),interval:dryTime}});
   }
   const o=calculate(s);if(o.issues.some(x=>x.type===key))continue;
   if(key==='sieve'){
    const [first,second]=o.sieve.groups.map(group=>group.rows.slice(0,6));
    if(!sievePairWithinLimit(first.map(r=>r.cum),second.map(r=>r.cum))||!sievePairWithinLimit(first.map(r=>r.pass),second.map(r=>r.pass)))continue;
    if(targets.sieveMode==='passing'){if(o.sieve.meanPass.some((v,i)=>Math.abs(v-Number(targets.passing[i]))>.100001)||o.sieve.meanCum.some((v,i)=>Math.abs(v-(100-Number(targets.passing[i])))>.100001))continue}else if(o.sieveMean!==Number(targets.fm))continue;
    if(o.sieveJudgment!=='符合')continue;
   }else{
    if(o[key+'Mean']!==Number(targets[key]))continue;
    if((key==='mud'||key==='clay')&&o[key+'Diff']>TRAINING_DIFF_LIMITS[key]+1e-8)continue;
   }
   result[key]=s[key];if(timingEntry)result.timing[key]=timingEntry;accepted=true;break;
  }
  if(!accepted)throw Error(`${LABELS[key]}目标暂不能按当前称量精度及平行差生成，请调整目标${key==='sieve'?'或级配区':''}`);
 }
 return result;
}
