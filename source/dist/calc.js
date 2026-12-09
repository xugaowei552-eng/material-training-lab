import {GRADES,sieveSizes,sieveProfile,defaultSieveTargets} from './sieve-profiles.js';
export {GRADES,sieveSizes,sieveProfile,defaultSieveTargets};
export const SIEVES=[37.5,31.5,26.5,19,16,9.5,4.75,2.36,'底'];
export const TRAINING_CONSTRAINTS={crushMassMin:2660,crushMassMax:2800,crushCalibrationTolerance:2,sieveLossMaxG:5,needleNonzeroMin:14,clayDiffMax:.1};
export const LIMITS={I:{mud:.5,clay:0,crush:10,needle:5,density:2.6},II:{mud:1,clay:.2,crush:20,needle:10,density:2.6},III:{mud:1.5,clay:.5,crush:30,needle:15,density:2.6}};
// Decimal half-even rounding; quotient operates on exact scaled integer input masses.
export function roundEven(x,n=1){if(!Number.isFinite(x))return NaN;let p=10**n,a=Math.abs(x)*p,i=Math.floor(a),f=a-i;return Math.sign(x)*(Math.abs(f-.5)<1e-8?(i%2?i+1:i):Math.round(a))/p}
export const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const SIEVE_RETAINED_DIFFERENCE_FRACTION=.4;
export function sieveCurves(targets,ranges,random,minOffset=.4,maxOffset=2.35){
 const shareLimits=targets.map((value,i)=>value-(targets[i-1]??0)).map(share=>share*SIEVE_RETAINED_DIFFERENCE_FRACTION/2);
 const offsets=targets.map((value,i)=>{
  const range=ranges[i]??[0,100];
  const [low,high]=value>=range[0]&&value<=range[1]?range:[0,100];
  const cap=Math.max(0,Math.min(maxOffset,value-low,high-value,shareLimits[i]));
  return Math.max(Math.min(cap,minOffset),cap*(.45+.55*random()));
 });
 const last=offsets.length-1;
 const panLimit=(100-targets[last])*SIEVE_RETAINED_DIFFERENCE_FRACTION/2;
 offsets[last]=Math.min(offsets[last],panLimit);
 for(let i=1;i<offsets.length;i++)offsets[i]=Math.min(offsets[i],offsets[i-1]+shareLimits[i]);
 for(let i=offsets.length-2;i>=0;i--)offsets[i]=Math.min(offsets[i],offsets[i+1]+shareLimits[i+1]);
 const direction=random()<.5?-1:1;
 return [-direction,direction].map(sign=>targets.map((value,i)=>value+sign*offsets[i]));
}
export function sievePairWithinLimit(first,second){return first.every((value,i)=>Math.abs(value-second[i])<=5+1e-8)}
export function descendingMasses(total,weights,minimum=0){
 const ranked=[...weights].sort((a,b)=>b-a);
 const weightSum=ranked.reduce((a,b)=>a+b,0);
 const extra=total-minimum*ranked.length;
 const masses=ranked.map(weight=>minimum+Math.floor(extra*weight/weightSum));
 const remainder=total-masses.reduce((a,b)=>a+b,0);
 for(let i=0;i<remainder;i++)masses[i]++;
 return masses;
}
export const finite=x=>x!==''&&x!==null&&x!==undefined&&Number.isFinite(Number(x));
const DRYING_FIELDS={density:'dry',mud:'after',clay:'after',powder:'after'};
export function dryingPair(checks){
 const [first='',second='',third='']=checks??[];
 return finite(third)?[finite(second)?second:first,third]:[first,second];
}
export function dryingReadings(mass,decimals=0,limit=Infinity){
 const increment=10**-decimals;
 return [mass>=increment*999&&mass+increment<=limit+1e-8?roundEven(mass+increment,decimals):mass,mass];
}
export function dryingStable(first,second){
 return finite(first)&&finite(second)&&first>=0&&second>=0&&Math.abs(first-second)<=first*.001+1e-8;
}
export function restoreDryingRecords(state,tests=['density','mud','clay']){
 for(const key of tests)for(const record of state[key]){
  if(record.checks?.length===2)continue;
  const field=DRYING_FIELDS[key],[first,second]=dryingPair(record.checks);
  const adopted=finite(second)?second:(record[field]??'');
  record.checks=[first,adopted];record[field]=adopted;
 }
 return state;
}
export function dryingAdoptedPath(path){
 const match=/^(density|mud|clay|powder)\.(\d+)\.checks\.1$/.exec(path);
 return match?`${match[1]}.${match[2]}.${DRYING_FIELDS[match[1]]}`:'';
}
const randInt=(lo,hi,random=Math.random)=>lo+Math.floor(random()*(hi-lo+1));
export function formatDuration(totalMinutes){
 const mins=Math.max(0,Math.round(totalMinutes)),h=Math.floor(mins/60),m=mins%60;
 return m?`${h}h${m}min`:`${h}h`;
}
export function parseDurationHours(value){
 if(finite(value))return Number(value);
 if(typeof value!=='string')return NaN;
 const s=value.trim();
 if(!s)return NaN;
 const m=/^(\d+(?:\.\d+)?)\s*h(?:\s*(\d+)\s*min)?$/i.exec(s);
 if(m)return Number(m[1])+(m[2]?Number(m[2])/60:0);
 const mins=/^(\d+)\s*min$/i.exec(s);
 return mins?Number(mins[1])/60:NaN;
}
export function formatIntervalDisplay(value){
 if(typeof value==='string')return value.trim();
 if(finite(value))return formatDuration(Math.round(Number(value)*60));
 return '';
}
export function syncDryTime(rows,fallback='9h25min'){
 const vals=(rows||[]).map(r=>formatIntervalDisplay(r?.interval)).filter(Boolean);
 if(!vals.length)return fallback||'';
 return vals.every(v=>v===vals[0])?vals[0]:vals.join(' / ');
}
export function randomDryDuration(random=Math.random){return formatDuration(randInt(9*60+1,10*60-1,random))}
export function randomMudSoakDuration(random=Math.random){return formatDuration(randInt(2*60+1,2*60+10,random))}
export function randomClaySoakDuration(random=Math.random){return formatDuration(randInt(24*60+1,24*60+15,random))}
export function randomDensitySoakDuration(random=Math.random){
 // First part: soaking (~22h), second part: constant-temperature bath (~2h); total 24h2min~24h24min within 24h±0.5h.
 return `${formatDuration(22*60+randInt(1,12,random))}+${formatDuration(2*60+randInt(1,12,random))}`;
}
export function defaultTiming(){
 return {
  density:{soak:'22h5min+2h3min',dry:'9h25min'},
  mud:{soak:'2h5min',dry:'9h18min'},
  clay:{soak:'24h8min',dry:'9h32min'},
  powder:{soak:'2h6min',dry:'9h28min'}
 };
}
const num=x=>finite(x)?Number(x):NaN;
export function water(t){const table={10:.99970,11:.99961,12:.99950,13:.99938,14:.99924,15:.99910,16:.99894,17:.99877,18:.99860,19:.99841,20:.99820,21:.99802,22:.99779,23:.99756,24:.99733,25:.99702,26:.99679,27:.99652,28:.99624,29:.99595,30:.99565};let a=Math.floor(t);if(t<10||t>30||!finite(t))return NaN;return table[a]+(t-a)*((table[a+1]??table[a])-table[a])}
export const SAMPLE={meta:{org:'试验检测培训中心',project:'31.5 mm 粗集料模拟练习',part:'模拟培训',sample:'TRAIN-JL-0001',record:'JL-TRAIN-0001',name:'碎石',spec:'5～31.5 mm',date:'2026-11-25',sampleDate:'2026-11-24',quantity:'100 kg',status:'洁净、无杂质',category:'II',grade:'5～31.5',max:31.5},timing:{density:{soak:'22h5min+2h3min',dry:'9h25min'},mud:{soak:'2h5min',dry:'9h18min'},clay:{soak:'24h8min',dry:'9h32min'}},sieve:{m:[5554,5710],rows:[[0,0],[0,0],[0,0],[1194,1322],[0,0],[2830,2856],[997,976],[424,455],[104,93]]},density:[{dry:2455.7,wet:1547.3,t1:23,t2:23,interval:'9h25min',checks:[2455.9,2455.7]},{dry:2320,wet:1463.7,t1:23,t2:23,interval:'9h25min',checks:[2320.2,2320]}],mud:[{before:5154,after:5136,interval:'9h18min',checks:[5137,5136]},{before:5120,after:5101,interval:'9h18min',checks:[5102,5101]}],clay:[{before:5217,after:5210,interval:'9h32min',checks:[5211,5210]},{before:5261,after:5257,interval:'9h32min',checks:[5258,5257]}],crush:{cal:2671,size:'9.5～19 mm',loading:'200',rows:[{before:2670,over:2449,under:216},{before:2672,over:2465,under:200}]},needle:{total:3612.4,rows:[{needle:56.2,flake:64.5},{needle:41.7,flake:50.4},{needle:35.9,flake:23.6},{needle:25.3,flake:0},{needle:0,flake:0},{needle:0,flake:0}]}};
export function clone(x){return JSON.parse(JSON.stringify(x))}
export let METHOD_RULES={sieveMin:{16:1500,19:2000,26.5:4000,31.5:5000,37.5:6500},mudMin:{16:1000,19:3000,26.5:3000,31.5:5000,37.5:5000},clayMin:{16:1000,19:3000,26.5:3000,31.5:5000,37.5:5000},densityMin:{16:1000,19:1000,26.5:1500,31.5:2000,37.5:3000},needleMin:{16:500,19:1000,26.5:1700,31.5:3000,37.5:5000},sieveLoss:.5,mudDiff:.2,clayDiff:1,densityDiff:.02,crushGroups:2};
export function setRules(r){METHOD_RULES={...METHOD_RULES,...r}}
export function minMass(type,max){let map=METHOD_RULES[type+'Min'];return map?.[max]??NaN}
export const MASS_DECIMALS={sieve:0,density:1,mud:0,clay:0,crush:0,needle:1};
export function calculate(s){const sizes=sieveSizes(s);let out={issues:[],sieve:{rows:[],loss:[],lossMass:[],total:[],meanCum:[],meanPass:[]},density:[],mud:[],clay:[],crush:[],needle:[]};const issue=(type,msg,severity='error')=>out.issues.push({type,msg,severity});
 const need=(v,type,label,allowZero=false)=>{if(!finite(v)||num(v)<0||(!allowZero&&num(v)===0)){issue(type,label+'须填写有效'+(allowZero?'非负':'正')+'数');return false}return true};
 const checkMin=(v,type,label)=>{let min=minMass(type,s.meta.max);if(finite(v)&&v<min)issue(type,`${label} ${v} g 小于最小试样质量 ${min} g`)};
 const limit=LIMITS[s.meta.category];
 const summary=(a,n,key)=>{let v=a.every(x=>Number.isFinite(x.value))?roundEven(mean(a.map(x=>roundEven(x.value,key==='density'?3:1))),n):NaN;out[key+'Mean']=v;out[key+'Judgment']=!Number.isFinite(v)?'待填写':(key==='density'?v>=limit[key]:v<=limit[key])?'符合':'不符合';return v};
 for(let g=0;g<2;g++){let m=num(s.sieve.m[g]);need(s.sieve.m[g],'sieve',`第${g+1}组干燥质量`);checkMin(m,'sieve',`第${g+1}组`);let vals=s.sieve.rows.map((r,i)=>{need(r[g],'sieve',`第${g+1}组 ${sizes[i]} 筛余质量`,true);return num(r[g])});let total=vals.reduce((a,b)=>a+b,0),loss=(m-total)/m*100,cum=0;out.sieve.total[g]=total;out.sieve.loss[g]=loss;out.sieve.lossMass[g]=m-total;if(loss<-.000001)issue('sieve',`第${g+1}组筛后总量大于筛前质量`);else if(loss>METHOD_RULES.sieveLoss+1e-8)issue('sieve',`第${g+1}组筛分损耗 ${roundEven(loss,2)}% 超过 ${METHOD_RULES.sieveLoss}%，须重做`);else if(m-total>TRAINING_CONSTRAINTS.sieveLossMaxG)issue('sieve',`第${g+1}组筛分损耗 ${m-total} g，超过 ${TRAINING_CONSTRAINTS.sieveLossMaxG} g 培训控制值`,'warning');
 out.sieve.rows[g]=vals.map((v,i)=>{const fraction=roundEven(v/total*100,2);cum=roundEven(cum+fraction,2);return {mass:v,fraction,cum:i===sizes.length-1?NaN:cum,pass:i===sizes.length-1?NaN:100-cum}})}
 out.sieve.meanPass=sizes.map((_,i)=>roundEven(mean(out.sieve.rows.map(r=>roundEven(r[i].pass,1))),1));out.sieve.meanCum=out.sieve.meanPass.map(v=>roundEven(100-v,1));let grade=sieveProfile(s.meta).cumulativeRetainedPercentLimits,gradeFailures=[];sizes.forEach((z,i)=>{if(grade[z]){let v=roundEven(out.sieve.meanCum[i],1),[lo,hi]=grade[z];if(!finite(v)||v<lo||v>hi)gradeFailures.push(z)}});const required=sieveProfile(s.meta).defaultSelectedSievesDescending;if(required.some(z=>!sizes.includes(z)))issue('sieve','当前筛组缺少所选粒级的判定筛孔，请重新生成或填写');out.sieveJudgment=out.issues.some(x=>x.type==='sieve'&&x.severity==='error')?'记录待修正':gradeFailures.length?'不符合':'符合';out.sieveFailures=gradeFailures;
 for(const type of ['mud','clay']){s[type].forEach((r,i)=>{need(r.before,type,`第${i+1}组试验前质量`);need(r.after,type,`第${i+1}组恒重`,true);checkMin(num(r.before),type,`第${i+1}组试样`);if(num(r.after)>num(r.before))issue(type,`第${i+1}组试验后质量不能大于试验前质量`);out[type].push({value:100*(num(r.before)-num(r.after))/num(r.before)});checkConstant(r,type,i)});summary(out[type],1,type);if(Math.abs(out[type][0].value-out[type][1].value)>METHOD_RULES[type+'Diff']+1e-8)issue(type,`两组差值超过 ${METHOD_RULES[type+'Diff']} 个百分点，应重新试验`)}
 function checkConstant(r,type,i){const [first,second]=dryingPair(r.checks);if(!finite(first)||!finite(second)){issue(type,`第${i+1}组请填写两次烘干称量`);return}const hours=parseDurationHours(r.interval);if(!Number.isFinite(hours)||hours<3)issue(type,`第${i+1}组两次称量间隔须不少于3h`);if(!dryingStable(first,second))issue(type,`第${i+1}组两次称量质量变化超过0.1%，未达恒重`);if(Math.abs(num(second)-num(r.after??r.dry))>.051)issue(type,`第${i+1}组恒重采用值须与第二次称量一致`)}
 s.density.forEach((r,i)=>{need(r.dry,'density',`第${i+1}组烘干质量`);need(r.wet,'density',`第${i+1}组水中质量`);checkMin(num(r.dry),'density',`第${i+1}组`);if(num(r.dry)<=num(r.wet))issue('density',`第${i+1}组烘干质量应大于水中质量`);let t=mean([num(r.t1),num(r.t2)]);if(![21,22,23,24,25].includes(num(r.t1))||![21,22,23,24,25].includes(num(r.t2)))issue('density',`第${i+1}组水温请选21～25℃整数`);if(num(r.t1)!==num(r.t2))issue('density',`第${i+1}组请恒温后采用相同的两次水温，本版不做小数水温插值`);let rho=water(num(r.t1));out.density.push({t,rho,relative:roundEven(num(r.dry)/(num(r.dry)-num(r.wet)),3),value:roundEven(num(r.dry)/(num(r.dry)-num(r.wet)),3)*rho});checkConstant(r,'density',i)});summary(out.density,3,'density');if(Math.abs(out.density[0].relative-out.density[1].relative)>METHOD_RULES.densityDiff+1e-8)issue('density',`两组表观相对密度差超过 ${METHOD_RULES.densityDiff}，应重做`);
 if(s.crush.rows.length!==METHOD_RULES.crushGroups)issue('crush',`当前方法须 ${METHOD_RULES.crushGroups} 次平行试验`);s.crush.rows.forEach((r,i)=>{need(r.before,'crush',`第${i+1}组试验前质量`);if(finite(r.before)&&(num(r.before)<TRAINING_CONSTRAINTS.crushMassMin||num(r.before)>TRAINING_CONSTRAINTS.crushMassMax))issue('crush',`第${i+1}组试验前质量须为2660～2800 g（本次培训设置）`);need(r.over,'crush',`第${i+1}组筛上质量`,true);need(r.under,'crush',`第${i+1}组筛下质量`,true);let loss=(num(r.before)-num(r.over)-num(r.under))/num(r.before)*100;out.crush.push({value:num(r.under)/(num(r.over)+num(r.under))*100,loss});if(loss<-.00001||loss>.5)issue('crush',`第${i+1}组筛后质量不闭合或损耗超出0.5%`)});summary(out.crush,0,'crush');if(s.crush.loading!=='200')out.crushJudgment='方法不适用';if(Math.abs(out.crush[0].value-out.crush[1].value)>mean(out.crush.map(x=>x.value))*.1+1e-8)issue('crush','两次压碎值差超过平均值的10%，应重新试验');if(!finite(s.crush.cal)||s.crush.cal<=0)issue('crush','须填写金属筒标定质量');else s.crush.rows.forEach((r,i)=>{if(Math.abs(r.before-s.crush.cal)>TRAINING_CONSTRAINTS.crushCalibrationTolerance)issue('crush',`第${i+1}组试验前质量与标定质量相差不得超过 ${TRAINING_CONSTRAINTS.crushCalibrationTolerance} g（培训设置）`)});
 need(s.needle.total,'needle','针片状试样总质量');checkMin(num(s.needle.total),'needle','针片状试样');s.needle.rows.forEach((r,i)=>{need(r.needle,'needle',`第${i+1}粒级针状质量`,true);need(r.flake,'needle',`第${i+1}粒级片状质量`,true);out.needle.push(num(r.needle)+num(r.flake))});out.needleTotal=out.needle.reduce((a,b)=>a+b,0);out.needleMean=roundEven(out.needleTotal/num(s.needle.total)*100,1);if(out.needleTotal>num(s.needle.total))issue('needle','针片状总质量不能超过试样总质量');out.needleJudgment=finite(out.needleMean)?out.needleMean<=limit.needle?'符合':'不符合':'待填写';
 const fields={sieve:[...s.sieve.m,...s.sieve.rows.flat()],density:s.density.flatMap(r=>[r.dry,r.wet,...r.checks]),mud:s.mud.flatMap(r=>[r.before,r.after,...r.checks]),clay:s.clay.flatMap(r=>[r.before,r.after,...r.checks]),crush:[s.crush.cal,...s.crush.rows.flatMap(r=>[r.before,r.over,r.under])],needle:[s.needle.total,...s.needle.rows.flatMap(r=>[r.needle,r.flake])]};
 for(const [type,values] of Object.entries(fields))if(values.some(v=>finite(v)&&roundEven(Number(v),MASS_DECIMALS[type])!==Number(v)))issue(type,`原始称量与培训模板位数不符：应为${MASS_DECIMALS[type]===0?'整数克':MASS_DECIMALS[type]+'位小数克'}，请确认原数后按输入框步长修正`);
 for(const type of ['mud','clay','crush']){const singles=out[type].map(x=>roundEven(x.value,1));out[type+'ParallelDiff']=roundEven(Math.abs(singles[0]-singles[1]),1);out[type+'ParallelLimit']=type==='crush'?roundEven(mean(singles)*.1,3):METHOD_RULES[type+'Diff']}
 out.densityParallelDiff=roundEven(Math.abs(out.density[0].relative-out.density[1].relative),3);out.densityParallelLimit=METHOD_RULES.densityDiff;
 if(out.issues.some(x=>x.type==='sieve'&&x.severity==='error'))out.sieveJudgment='记录待修正';
 return out}
export const PARAMETERS = ['sieve','density','mud','clay','crush','needle'];
export function selectedParameters(selection='all') {
 const keys=selection==='all'?PARAMETERS:Array.isArray(selection)?selection:[selection];
 if(!keys.length||keys.some(k=>!PARAMETERS.includes(k)))throw Error('请选择有效的试验参数');
 return [...new Set(keys)];
}
function validateTargets(base,targets,keys){
 if(!Number.isFinite(minMass('sieve',base.meta.max)))throw Error('请选择支持的公称最大粒径');
 for(const k of keys){
  if(k==='sieve'){
   const profile=sieveProfile(base.meta),sizes=profile.defaultSelectedSievesDescending.slice(0,-1);
   if(!Array.isArray(targets.passing)||targets.passing.length!==sizes.length||targets.passing.some(v=>!finite(v)||Number(v)<0||Number(v)>100))throw Error('请按当前粒级筛组填写0～100%的目标通过率');
   if(targets.passing.some(v=>roundEven(Number(v),1)!==Number(v)))throw Error('目标通过率应保留1位小数');
   if(targets.passing.some((v,i)=>i>0&&Number(v)>Number(targets.passing[i-1])))throw Error('目标通过率须随筛孔减小保持不增加');
   if(!targets.allowOutOfRange)sizes.forEach((z,i)=>{const [a,b]=profile.passingPercentLimitsEquivalent[z],v=Number(targets.passing[i]);if(v<a||v>b)throw Error(`${z} mm目标通过率应为${a}～${b}%（如需不符合案例，请勾选超范围培训）`)});
  }else{
   const n=k==='density'?3:k==='crush'?0:1;
   if(!finite(targets[k]))throw Error('请填写所选参数的目标结果');
   const v=Number(targets[k]);
   if(roundEven(v,n)!==v)throw Error('目标精度：密度3位、压碎值整数、其余1位小数');
   if(k==='density'?(v<=1.1||v>=5):(v<0||v>100))throw Error(k==='density'?'表观密度目标须在1.1～5.0 g/cm³内':'百分率目标须在0～100%内');
  }
 }
}
function variedRoundedPair(target,allowed,random){
 if(target===0||target===100)return [target,target];
 const unit=Math.round(target*10),radius=Math.ceil(allowed*5)+1,maxDiff=Math.round(allowed*10),pairs=[];
 for(let a=Math.max(0,unit-radius);a<=Math.min(1000,unit+radius);a++)for(let b=Math.max(0,unit-radius);b<=Math.min(1000,unit+radius);b++){
  if(Math.abs(a-b)<=maxDiff&&roundEven((a+b)/20,1)===target)pairs.push([a/10,b/10]);
 }
 return pairs[Math.min(pairs.length-1,Math.floor(random()*pairs.length))];
}
function generateOnce(base,targets,random,keys){
 const s=clone(base),pick=(lo,hi)=>lo+(hi-lo)*random(),q=(v,n=1)=>roundEven(v,n),int=v=>Math.round(v);
 s.timing=clone(base.timing??defaultTiming());
 const mass=(type,scale=1)=>Math.ceil(minMass(type,Number(s.meta.max))*scale+pick(50,500));
 if(keys.includes('density')){
  const rho=water(23),target=Number(targets.density),half=pick(.0005,.008),direction=random()<.5?-1:1,dryTime=randomDryDuration(random);
  s.timing.density={soak:randomDensitySoakDuration(random),dry:dryTime};
  s.density=[0,1].map((_,i)=>{let dry=q(mass('density',1.15)),want=target+(i?direction:-direction)*half,wet=q(dry*(1-rho/want));return {dry,wet,t1:23,t2:23,interval:dryTime,checks:dryingReadings(dry,1)}});
 }
 if(keys.includes('crush')){
  const cal=int(pick(2665,2795)),target=Number(targets.crush);s.crush.cal=cal;
  const center=target===0||target===100?target:target+pick(-.3,.3);
  const half=Math.min(center,100-center,center*.1/2)*pick(.15,.95),direction=random()<.5?-1:1;
  s.crush.rows=[0,1].map((_,i)=>{const tolerance=TRAINING_CONSTRAINTS.crushCalibrationTolerance,before=cal+int(pick(-tolerance,tolerance)),loss=int(pick(1,5)),recovered=before-loss,want=center+(i?direction:-direction)*half,under=int(recovered*want/100);return {before,over:recovered-under,under}});
 }
 if(keys.includes('needle')){
  const target=Number(targets.needle),floor=TRAINING_CONSTRAINTS.needleNonzeroMin;
  const total=q(Math.max(mass('needle',1.1),target>0?Math.ceil(floor*100/target):0)),np=q(total*target/100);
  // User training pattern: first two classes favor flaky particles, next two favor needles.
  // The final two classes remain zero; this is not a normative validity test for manual input.
  const classes=[9.5,16,19,26.5],eligible=classes.map((z,i)=>({z,i})).filter(x=>x.z<=Number(s.meta.max));
  if(s.meta.grade==='16～31.5')eligible.splice(0,2);
  const rows=Array.from({length:6},()=>({needle:0,flake:0}));
  if(np>0){
   if(np<floor)throw Error('目标针片状质量不足14g，请提高目标或增加试样质量');
   const npUnits=Math.round(np*10),floorUnits=Math.round(floor*10),pairMinimum=2*floorUnits+1;
   const count=Math.min(eligible.length,Math.max(1,Math.floor(npUnits/pairMinimum)));
   const weights=Array.from({length:count},(_,i)=>(count-i)*pick(.9,1.1));
   const masses=descendingMasses(npUnits,weights,Math.min(npUnits,pairMinimum));
   for(let n=0;n<count;n++){
    const both=masses[n];
    let minor=0;
    if(both>=pairMinimum)minor=Math.min(Math.floor((both-1)/2),Math.max(floorUnits,Math.round(both*pick(.28,.45))));
    const major=both-minor,index=eligible[n].i;
    rows[index]=index<2?{needle:minor/10,flake:major/10}:{needle:major/10,flake:minor/10};
   }
  }
  s.needle={total,rows};
 }
 if(keys.includes('sieve')){
  const profile=sieveProfile(s.meta),sizes=[...profile.defaultSelectedSievesDescending],means=targets.passing.map(value=>100-Number(value));
  const bounds=targets.allowOutOfRange?[]:sizes.slice(0,-1).map(size=>profile.cumulativeRetainedPercentLimits[size]);
  const curves=sieveCurves(means,bounds,random);
  s.sieve={sizes,m:[mass('sieve',1.1),mass('sieve',1.1)],rows:sizes.map(()=>[0,0])};
  for(let g=0;g<2;g++){
   const recovered=s.sieve.m[g]-int(pick(0,TRAINING_CONSTRAINTS.sieveLossMaxG));let previous=0;
   for(let i=0;i<means.length;i++){const cumulative=int(recovered*curves[g][i]/100);s.sieve.rows[i][g]=cumulative-previous;previous=cumulative}
   s.sieve.rows.at(-1)[g]=recovered-previous;
  }
 }
 for(const type of ['mud','clay'])if(keys.includes(type)){
  const target=Number(targets[type]),maxDiff=type==='clay'?Math.min(METHOD_RULES.clayDiff,TRAINING_CONSTRAINTS.clayDiffMax):METHOD_RULES[type+'Diff'],pair=variedRoundedPair(target,maxDiff,random),dryTime=randomDryDuration(random);
  // Pull inward before whole-gram quantization to leave room at the repeatability boundary.
  const inward=pair[0]===pair[1]?0:pick(.005,.025);
  s.timing[type]={soak:type==='mud'?randomMudSoakDuration(random):randomClaySoakDuration(random),dry:dryTime};
  s[type]=[0,1].map((_,i)=>{const before=mass(type),wanted=pair[i]+Math.sign(pair[1-i]-pair[i])*inward,after=int(before*(1-wanted/100));return {before,after,interval:dryTime,checks:dryingReadings(after,0,before)}});
 }
 const c=calculate(s);
 for(const key of keys){
  if(key==='sieve'){
   const [first,second]=c.sieve.rows.map(rows=>rows.slice(0,-1).map(r=>q(r.pass,1)));
   if(!sievePairWithinLimit(first,second))throw Error('两次筛分每档通过率差不得超过5个百分点');
   if(!targets.allowOutOfRange&&c.sieveJudgment!=='符合')throw Error('当前称量精度下级配超出范围，重新匹配');
   if(c.sieve.meanPass.slice(0,-1).some((v,i)=>!Number.isFinite(v)||Math.abs(v-Number(targets.passing[i]))>.100001))throw Error('目标通过率在当前整数克称量精度下无法满足，请调整目标');
  }else if(c[key+'Mean']!==Number(targets[key]))throw Error('当前称量精度下未匹配目标，请调整目标后重试');
 }
 if(keys.includes('needle')&&s.needle.rows.some((r,i)=>i>=4?r.needle!==0||r.flake!==0:r.needle+r.flake>0&&(i<2?r.flake<=r.needle:r.needle<=r.flake)))throw Error('针片状质量分配未满足当前培训设置');
 if(keys.includes('needle')&&s.needle.rows.some(r=>[r.needle,r.flake].some(v=>v>0&&v<TRAINING_CONSTRAINTS.needleNonzeroMin)))throw Error('针片状非零称量须不小于14g');
 for(const type of ['mud','clay','crush']){
  const limit=type==='clay'?Math.min(c.clayParallelLimit,TRAINING_CONSTRAINTS.clayDiffMax):c[type+'ParallelLimit'];
  if(keys.includes(type)&&(c[type+'ParallelDiff']>limit+1e-8||(type==='clay'&&Math.abs(c.clay[0].value-c.clay[1].value)>limit+1e-8)))throw Error('显示单值的平行差超出允许范围，重新匹配');
 }
 const errors=c.issues.filter(x=>keys.includes(x.type)&&x.severity==='error');
 if(errors.length)throw Error(errors[0].msg);
 return s;
}
export function generate(base,targets,random=Math.random,selection='all'){
 const keys=selectedParameters(selection);validateTargets(base,targets,keys);
 let last;for(let i=0;i<200;i++){try{return generateOnce(base,targets,random,keys)}catch(e){last=e}}
 throw Error('无法生成满足所选参数约束的数据：'+last.message);
}
