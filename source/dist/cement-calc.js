import {roundEven as q,mean,finite,clone} from './calc.js';
export {q,mean,finite,clone};
export const LABELS={consistency:'标准稠度',flow:'胶砂流动度',setting:'凝结时间',soundness:'安定性（雷氏夹）',density:'密度',fineness:'细度（筛析）',blaine:'比表面积'};
export const DECIMALS={consistency:1,flow:0,setting:0,soundness:1,density:2,fineness:2,blaine:0};
export const TYPES={PO:'普通硅酸盐水泥 P·O',PI:'硅酸盐水泥 P·Ⅰ',PII:'硅酸盐水泥 P·Ⅱ'};
export const defaults=type=>['consistency','flow','setting','soundness','density',type==='PO'?'fineness':'blaine'];
export const CALIBRATION={certificate:'FWZC-2026050024',volume:1.866,density:3.18,surface:360.6,porosity:.500,time:97.8,temperature:20.3,source:'用户提供标样照片；温度按旁注20.3℃录入，可修改'};
export const TARGETS={consistency:28.4,flow:228,initial:189,final:249,soundness:.8,density:3.13,fineness:8.82,blaine:347};
export const TRAINING={consistencySlopeMin:1.7,consistencySlopeMax:2.1,flowDiffMax:5,mortarCementMin:449.7,mortarCementMax:450.3,mortarSandMin:1348.2,mortarSandMax:1350.3,mortarWater:225,flowStartTime:'0:00.00',flowSpecimen:'1',settingStartMin:630,settingStartMax:660,terminalMinimumGap:2,soundnessAMin:10,soundnessCMin:10.5,soundnessCMax:12,soundnessDiffMax:1,densityMass:60,densityTemperature:20,densityInitialMin:.3,densityInitialMax:.9,blaineTemperatureMin:20,blaineTemperatureMax:20.5};
export const FIRST_FINAL_INTERVAL=30;
const INITIAL_ZERO_TO_ONE_INTERVALS=[5,10], PREFERRED_FINAL_GAP_MIN=5, HIGHWAY_BEFORE_ENDPOINT_MAX=8;
const FLOW_DURATION_MIN=34800, FLOW_DURATION_MAX=35900;
export function makeMortarMix(random=Math.random){
 const stepPick=(min,max)=>{const lo=Math.round(min*10),hi=Math.round(max*10);return (lo+Math.floor(random()*(hi-lo+1)))/10};
 return {cement:stepPick(TRAINING.mortarCementMin,TRAINING.mortarCementMax),sand:stepPick(TRAINING.mortarSandMin,TRAINING.mortarSandMax),water:TRAINING.mortarWater};
}

function formatFlowDuration(centiseconds){
 const minutes=Math.floor(centiseconds/6000);
 const seconds=(centiseconds%6000/100).toFixed(2).padStart(5,'0');
 return `${minutes}:${seconds}`;
}

export function flowDurationText(duration){
 // Older drafts stored durations as decimal minutes.
 return typeof duration==='number'&&Number.isFinite(duration)&&duration>=0
  ?formatFlowDuration(Math.round(duration*6000))
  :String(duration??'').trim();
}

function flowDurationValue(duration){
 const parts=/^(\d+):([0-5]\d)\.(\d{2})$/.exec(flowDurationText(duration));
 return parts?Number(parts[1])*6000+Number(parts[2])*100+Number(parts[3]):NaN;
}
export const finenessDecimals=s=>s.meta.waterway?1:DECIMALS.fineness;
function finenessReading(mass,retained,coefficient,decimals){
 const raw=retained/mass*100,value=q(raw,decimals);
 return {raw,value,corrected:q(value*coefficient,decimals)};
}
export const finenessNominal=(screen,waterway)=>Number(screen)===45||waterway?10:25;
export function consistencyWater(s){const r=s.consistency.rows.find(r=>finite(r.bottom)&&Number(r.bottom)>=5&&Number(r.bottom)<=7);return r&&finite(r.water)&&Number(r.water)>0&&finite(r.mass)&&Number(r.mass)>=499&&Number(r.mass)<=501?Number(r.water):NaN}
export function syncSettingWater(s){const water=consistencyWater(s);if(Number.isFinite(water))s.setting.water=water;return s}
export const halfUp=(x,n=1)=>Number.isFinite(x)?Math.floor(x*10**n+.5+1e-9)/10**n:NaN;
export function roundSoundness(value,waterway){
 return waterway?q(value*2,0)/2:halfUp(value,1);
}
export const viscosityTable=[[8,17.49],[10,17.59],[12,17.68],[14,17.78],[16,17.88],[18,17.98],[20,18.08],[22,18.18],[24,18.28],[26,18.37],[28,18.47],[30,18.57],[32,18.67],[34,18.76]];
export function viscosity(t){if(!finite(t)||t<8||t>34)return NaN;const i=Math.min(12,Math.floor((Number(t)-8)/2)),[a,x]=viscosityTable[i],[b,y]=viscosityTable[i+1];return x+(Number(t)-a)/(b-a)*(y-x)}
export function blaineFactor(cal,row){const thermal=Math.abs(Number(row.temperature)-Number(cal.temperature))>3?Math.sqrt(viscosity(cal.temperature)/viscosity(row.temperature)):1;return Number(cal.surface)*Number(cal.density)/Number(row.density)*(1-Number(cal.porosity))/(1-Number(row.porosity))*(Number(row.porosity)/Number(cal.porosity))**1.5*thermal}
function observationMinutes(start,end,maximumGap,minimumGap){
 const times=[];let minute=start;const count=Math.ceil((end-start)/maximumGap);
 for(let remaining=count;remaining>0;remaining--){
  minute+=Math.min(maximumGap,end-minute-(remaining-1)*minimumGap);
  times.push(minute);
 }
 return times;
}
function finalObservationMinutes(initial,final,waterway,random){
 const span=final-initial,preferredMax=waterway?10:HIGHWAY_BEFORE_ENDPOINT_MAX;
 const minGap=Math.min(PREFERRED_FINAL_GAP_MIN,span-1);
 const maxGap=Math.min(preferredMax,Math.max(minGap,span-FIRST_FINAL_INTERVAL),span-1);
 const candidates=[];
 for(let gap=minGap;gap<=maxGap;gap++){
  const latest=final-gap,preferredStart=Math.min(initial+FIRST_FINAL_INTERVAL,latest);
  const remaining=latest-preferredStart,steps=Math.ceil(remaining/15);
  const first=preferredStart-Math.max(0,steps*gap-remaining);
  candidates.push({first,latest,gap});
 }
 const latestStart=Math.max(...candidates.map(candidate=>candidate.first));
 const preferred=candidates.filter(candidate=>candidate.first===latestStart);
 const {first,latest,gap}=preferred[Math.floor(random()*preferred.length)];
 return [first,...observationMinutes(first,latest,15,gap)];
}
export function settingRows(initial,final,random=Math.random,waterway=false){
 const rows=[],lastApproach=initial-(2+Math.floor(random()*4));
 const [shortInterval,longInterval]=INITIAL_ZERO_TO_ONE_INTERVALS;
 const earliestZero=Math.min(30,lastApproach-shortInterval);
 const transition=lastApproach-earliestZero>=longInterval&&random()<.5?longInterval:shortInterval;
 const approachCount=Math.min(4,1+Math.floor((lastApproach-earliestZero-transition)/5));
 const firstOne=lastApproach-(approachCount-1)*5,lastZero=firstOne-transition;
 for(const minute of observationMinutes(0,lastZero,30,transition))rows.push({minute,stage:'initial',bottom:0,confirm:false});
 for(let i=0;i<approachCount;i++)rows.push({minute:firstOne+i*5,stage:'initial',bottom:i<2?1:2,confirm:false});
 rows.push({minute:initial,stage:'initial',bottom:3,confirm:false},{minute:initial,stage:'initial',bottom:3,confirm:true});
 const lastInitial=rows.at(-1).minute;
 const finalTimes=finalObservationMinutes(lastInitial,final,waterway,random);
 const nearCount=waterway?0:finalTimes.length>=2&&random()<.5?2:1;
 finalTimes.forEach((minute,i)=>{
  const near=i>=finalTimes.length-nearCount,close=final-minute<=15;
  rows.push({minute,stage:'final',penetration:near||close?.5:1,ring:near,small:near||close?1.5:2,confirm:false});
 });
 const endpoint={minute:final,stage:'final',penetration:.5,ring:true,small:1,confirm:false};
 rows.push(endpoint,{...endpoint,confirm:true});
 if(waterway)rows.push({...endpoint,confirm:true});
 return rows;
}
export function sample(type='PO',waterway=false){
 const po=type==='PO',s={meta:{type,grade:po?'42.5':'52.5',org:'试验检测培训中心',project:'水泥模拟培训',part:'新员工练习',sample:'TRAIN-SN-0001',record:'SN-TRAIN-0001',date:'2026-11-25',quantity:'20 kg',status:'干燥、无结块'},selected:defaults(type),calibration:clone(CALIBRATION),consistency:{rows:po?[{mass:500,water:140,bottom:10},{mass:500,water:141,bottom:8},{mass:500,water:142,bottom:6}]:[{mass:500,water:140,bottom:8},{mass:500,water:141,bottom:6}],adjusted:false},flow:{specimen:TRAINING.flowSpecimen,startTime:TRAINING.flowStartTime,cement:450.1,sand:1349.6,water:TRAINING.mortarWater,diameters:po?[228.55,226.71]:[236.01,232.91],duration:'5:50.83'},strengthMix:[{cement:450.0,sand:1349.4,water:TRAINING.mortarWater},{cement:449.9,sand:1349.8,water:TRAINING.mortarWater}],setting:{start:'2026-11-25T10:45',mass:500,water:po?142:141,rows:settingRows(po?189:135,po?249:195,()=>.5)},soundness:{rows:[{id:'1',a:po?10:10.5,c:11,abnormal:false},{id:'2',a:10.5,c:po?11.5:11,abnormal:false}],retest:{enabled:false,rows:[{id:'1',a:10,c:11,abnormal:false},{id:'2',a:10.5,c:11.5,abnormal:false}],cake:'pending'}},density:[{mass:60,v1:.9,v2:20.1,t1:20,t2:20},{mass:60,v1:.8,v2:19.9,t1:20,t2:20}],fineness:{screen:45,coefficient:.84,third:false,rows:[{mass:10,retained:1.07},{mass:10,retained:1.03},{mass:10,retained:1.05}]},blaine:[]};
 if(waterway){
  Object.assign(s.meta,{waterway:true,project:'水运水泥模拟培训',sample:'TRAIN-SY-SN-0001',record:'SY-SN-TRAIN-0001'});
  delete s.strengthMix;
  s.setting.rows=settingRows(po?215:160,po?275:220,()=>.5,true);
  s.fineness.screen=45;
  s.fineness.rows=[{mass:10,retained:.96},{mass:10,retained:.98},{mass:10,retained:.97}];
 }
 s.blaine=[0,1].map((_,i)=>{const r={density:3.13,porosity:po?.530:.500,temperature:20.3,time:0,mass:0};r.mass=q(r.density*s.calibration.volume*(1-r.porosity),3);r.time=q(s.calibration.time*((347+(i?1:-1))/blaineFactor(s.calibration,r))**2,1);return r});return s;
}
export function calculate(s){
 const o={issues:[]},issue=(type,msg)=>o.issues.push({type,msg}),n=x=>finite(x)?Number(x):NaN,need=(v,k,label,zero=false)=>{if(!finite(v)||n(v)<0||!zero&&n(v)===0)issue(k,label+'须为有效'+(zero?'非负':'正')+'数')},step=(v,unit,k,label)=>{if(finite(v)&&Math.abs(n(v)/unit-Math.round(n(v)/unit))>1e-6)issue(k,`${label}须按${unit}的步长记录`)};
 if(!TYPES[s.meta.type])issue('meta','请选择有效水泥品种');
 if(s.consistency.rows.length>5)issue('consistency','原表最多5次标稠记录，请整理后预览');o.consistency=s.consistency.rows.map((r,i)=>{need(r.mass,'consistency',`第${i+1}次水泥质量`);if(n(r.mass)<499||n(r.mass)>501)issue('consistency',`第${i+1}次水泥质量应为500±1g`);step(r.mass,.1,'consistency','水泥质量');need(r.water,'consistency','加水量');step(r.water,.5,'consistency','加水量');need(r.bottom,'consistency','试杆距底',true);step(r.bottom,1,'consistency','试杆距底');return {value:q(n(r.water)/n(r.mass)*100,1),success:n(r.bottom)>=5&&n(r.bottom)<=7}});o.consistencyAccepted=o.consistency.findIndex(x=>x.success);o.consistencyMean=o.consistencyAccepted<0?NaN:o.consistency[o.consistencyAccepted].value;if(o.consistencyAccepted<0)issue('consistency','尚无试杆距底5～7mm的成功记录');
 const f=s.flow;
 need(f.diameters[0],'flow','最大扩展直径');
 need(f.diameters[1],'flow','垂直直径');
 if(n(f.diameters[0])<n(f.diameters[1]))issue('flow','最大扩展直径应不小于垂直直径');
 const duration=flowDurationValue(f.duration);
 if(!(duration>=FLOW_DURATION_MIN&&duration<=FLOW_DURATION_MAX))issue('flow','用时须为 5:48.00～5:59.00，按分:秒.百分秒填写');
 o.flowMean=q(mean(f.diameters.map(n)),0);
 o.flowJudgment='仅记录';
 const setting=s.setting;need(setting.mass,'setting','凝结试样质量');if(n(setting.mass)<499||n(setting.mass)>501)issue('setting','凝结试样质量应为500±1g');need(setting.water,'setting','凝结加水量');step(setting.water,.5,'setting','凝结加水量');if(!setting.start||!Number.isFinite(Date.parse(setting.start)))issue('setting','请填写有效的开始加水时刻');const startTime=String(setting.start||'').split('T')[1]||'',startParts=startTime.split(':').map(Number),startMinute=startParts[0]*60+startParts[1]+(Number.isFinite(startParts[2])?startParts[2]/60:0);if(!(startMinute>=TRAINING.settingStartMin&&startMinute<=TRAINING.settingStartMax))issue('setting','本次培训开始加水时间应在10:30～11:00');const successfulWater=consistencyWater(s);if(!Number.isFinite(successfulWater))issue('setting','请先填写或生成成功的标准稠度记录，凝结用水量随其联动');else if(Math.abs(n(setting.water)-successfulWater)>1e-8)issue('setting',`凝结用水量应与标稠成功试配一致：${successfulWater.toFixed(1)}mL`);
 let prev=-1,prevInitial=-Infinity;for(const [i,r]of setting.rows.entries()){need(r.minute,'setting',`第${i+1}次经过分钟数`,true);step(r.minute,1,'setting','记录分钟数');if(n(r.minute)<prev)issue('setting','凝结测量时刻须按时间排序');prev=n(r.minute);if(r.stage==='initial'){need(r.bottom,'setting','初凝针距底',true);step(r.bottom,1,'setting','初凝针距底');if(n(r.bottom)<prevInitial)issue('setting','本训练初凝距底读数应随硬化不减');prevInitial=n(r.bottom)}else if(r.stage==='final'){need(r.penetration,'setting','终凝针沉入深度',true);need(r.small,'setting','小端面初凝针沉入深度',true)}else issue('setting','测量阶段无效')}
 const initialReadings=setting.rows.filter(r=>r.stage==='initial'&&!r.confirm),firstOneIndex=initialReadings.findIndex(r=>n(r.bottom)===1);
 if(firstOneIndex>0){
  const lastZero=initialReadings.slice(0,firstOneIndex).findLast(r=>n(r.bottom)===0),firstOne=initialReadings[firstOneIndex];
  if(lastZero&&finite(lastZero.minute)&&finite(firstOne.minute)&&!INITIAL_ZERO_TO_ONE_INTERVALS.includes(n(firstOne.minute)-n(lastZero.minute)))issue('setting','初凝首次读到 1 mm 与末次 0 mm 的间隔须为 5 或 10 分钟（培训设置）');
 }
 const meets=r=>r.stage==='initial'?n(r.bottom)>=3&&n(r.bottom)<=5:r.stage==='final'&&n(r.penetration)<=.5&&r.ring===true&&n(r.small)<=1;
 if(s.meta.waterway){
  const finalRows=setting.rows.filter(row=>row.stage==='final');
  const endpoint=finalRows.findIndex(row=>!row.confirm&&meets(row));
  if(endpoint>=0){
   const checks=finalRows.slice(endpoint+1);
   if(checks.length!==2||checks.some(row=>!row.confirm||!meets(row))){
    issue('setting','水运终凝首次达到终点后须连续确认复测两次');
   }else if(checks.some(row=>n(row.minute)!==n(finalRows[endpoint].minute))){
    issue('setting','水运终凝首次达到终点与两次复测的时刻须一致');
   }
  }
 }

 for(let i=1;i<setting.rows.length;i++){const r=setting.rows[i],p=setting.rows[i-1],gap=n(r.minute)-n(p.minute);if(r.confirm&&(!meets(p)||p.stage!==r.stage||(p.confirm&&!(s.meta.waterway&&r.stage==='final'))))issue('setting','确认复测须紧接同阶段首次终点记录');if(r.stage==='initial'&&p.stage==='initial'&&!r.confirm&&!p.confirm&&n(p.bottom)>=1&&n(p.bottom)<3){if(gap>5)issue('setting','本训练读1后常规测量间隔应≤5min');if(n(r.bottom)>=3&&gap<2)issue('setting','本训练首达3前的常规间隔应为2～5min')}}
 const confirmed=stage=>{
  const label=stage==='initial'?'初凝':'终凝';
  const index=setting.rows.findIndex(r=>r.stage===stage&&!r.confirm&&meets(r));
  if(index<0){
   issue('setting',`尚未记录${label}终点`);
   return NaN;
  }
  const minute=n(setting.rows[index].minute);
  const previous=index>0?n(setting.rows[index-1].minute):0;
  if(minute-previous<TRAINING.terminalMinimumGap)issue('setting',`${label}首次终点与前次测量至少间隔2min（本次培训设置）`);
  const next=setting.rows[index+1];
  const sameTimeRequired=s.meta.waterway&&stage==='final';
  const delay=n(next?.minute)-minute;
  if(!next||next.stage!==stage||!next.confirm||!meets(next)||(!sameTimeRequired&&(delay<0||delay>1))){
   issue('setting',`${label}终点须立即确认复测`);
  }
  return minute;
 };
 o.initial=confirmed('initial');o.final=confirmed('final');if(o.final<=o.initial)issue('setting','终凝时间须晚于初凝');if(setting.rows.some(r=>r.stage==='final'&&n(r.minute)<o.initial))issue('setting','终凝阶段测量不能早于初凝');o.settingMean=o.initial;o.settingJudgment=o.initial>=45&&o.final<=(s.meta.type==='PO'?600:390)?'符合':'不符合';
 const sound=(rows,label)=>{const a=rows.map((r,i)=>{need(r.a,'soundness',`${label}${i+1}沸煮前A`);need(r.c,'soundness',`${label}${i+1}沸煮后C`);step(r.a,.5,'soundness','A');step(r.c,.5,'soundness','C');if(n(r.c)<n(r.a))issue('soundness','沸煮后C不能小于A');return q(n(r.c)-n(r.a),1)});const value=roundSoundness(mean(a),s.meta.waterway),diff=q(Math.abs(a[0]-a[1]),1);return {values:a,value,diff,abnormal:rows.some(r=>r.abnormal),pass:value<=5&&diff<3}};
 o.soundness=sound(s.soundness.rows,'首次');o.soundnessMean=o.soundness.value;o.soundnessJudgment=o.soundness.abnormal?'不合格':o.soundness.pass?'符合':'需复验';if(s.soundness.retest.enabled)o.soundnessRetest=sound(s.soundness.retest.rows,'复验');if(s.soundness.retest.enabled&&!o.soundness.abnormal&&!o.soundness.pass){const r=o.soundnessRetest,c=s.soundness.retest.cake;o.soundnessJudgment=r.abnormal||!r.pass||c==='fail'?'不合格':c==='pass'?'符合（复验）':'待试饼复验结论'}
 o.density=s.density.map((r,i)=>{need(r.mass,'density',`${i+1}组水泥质量`);if(n(r.mass)!==TRAINING.densityMass||n(r.t1)!==TRAINING.densityTemperature||n(r.t2)!==TRAINING.densityTemperature)issue('density',`${i+1}组本次培训固定60.00g、前后水温20.0℃；可重新生成本参数应用新设置`);step(r.mass,.01,'density','水泥质量');step(r.v1,.1,'density','初读体积');if(!(n(r.v1)>=TRAINING.densityInitialMin&&n(r.v1)<=TRAINING.densityInitialMax))issue('density',`${i+1}组本次培训初读数须为0.3～0.9mL，可重新生成本参数应用新范围`);step(r.v2,.1,'density','终读体积');if(!(n(r.v1)>=0&&n(r.v1)<=1&&n(r.v2)>=18&&n(r.v2)<=24))issue('density',`${i+1}组李氏瓶读数应在0～1mL及18～24mL刻度区`);if(!(n(r.t1)>=19&&n(r.t1)<=21&&n(r.t2)>=19&&n(r.t2)<=21&&Math.abs(n(r.t1)-n(r.t2))<=.200001))issue('density','两次水温应为20±1℃且差≤0.2℃');const raw=n(r.mass)/(n(r.v2)-n(r.v1));return {raw,value:q(raw,2)}});o.densityMean=q(mean(o.density.map(x=>x.value)),2);o.densityDiff=q(Math.abs(o.density[0].value-o.density[1].value),2);if(o.densityDiff>.020001||Math.abs(o.density[0].raw-o.density[1].raw)>.020001)issue('density','两次密度差超过0.02g/cm³，须重做');
 const fin=s.fineness,finDecimals=finenessDecimals(s);if(![45,80].includes(n(fin.screen)))issue('fineness','请选择45或80μm筛');if(!(n(fin.coefficient)>=.8&&n(fin.coefficient)<=1.2))issue('fineness','试验筛修正系数须为0.80～1.20');step(fin.coefficient,.01,'fineness','修正系数');o.fineness=fin.rows.slice(0,fin.third?3:2).map((r,i)=>{need(r.mass,'fineness',`${i+1}组称样质量`);need(r.retained,'fineness',`${i+1}组筛余质量`,true);step(r.mass,.01,'fineness','称样');step(r.retained,.01,'fineness','筛余称量');if(n(r.retained)>n(r.mass))issue('fineness','筛余质量不能大于原称样');return finenessReading(n(r.mass),n(r.retained),n(fin.coefficient),finDecimals)});
 o.finenessLimit=n(fin.screen)===45?.5:.2;let pair=[0,1];if(fin.third){const choices=[[0,1],[0,2],[1,2]];pair=choices.sort((a,b)=>Math.abs(o.fineness[a[0]].corrected-o.fineness[a[1]].corrected)-Math.abs(o.fineness[b[0]].corrected-o.fineness[b[1]].corrected))[0]}o.finenessPair=pair;o.finenessDiff=q(Math.abs(o.fineness[pair[0]].corrected-o.fineness[pair[1]].corrected),2);o.finenessMean=q(mean(pair.map(i=>o.fineness[i].corrected)),finDecimals);if(o.finenessDiff>o.finenessLimit+1e-8)issue('fineness',fin.third?'第三次仍无符合允许差的结果对，本组试验无效':'平行结果超差，请启用第三次试验');o.finenessJudgment=s.meta.type==='PO'&&n(fin.screen)===45?o.finenessMean>=5?'符合':'不符合':'仅记录（该品种/筛孔无本轮产品限值）';
 const cal=s.calibration;for(const [k,label]of [['volume','料层体积'],['density','标样密度'],['surface','标样比表面积'],['time','标样透气时间']])need(cal[k],'blaine',label);if(!(n(cal.porosity)>0&&n(cal.porosity)<1))issue('blaine','标样空隙率须在0～1之间');if(!finite(viscosity(cal.temperature)))issue('blaine','校准温度须在8～34℃黏度表范围');
 o.blaine=s.blaine.map((r,i)=>{need(r.density,'blaine',`${i+1}组试样密度`);need(r.time,'blaine',`${i+1}组透气时间`);need(r.mass,'blaine',`${i+1}组称样质量`);step(r.mass,.001,'blaine','称样质量');const expected=q(n(r.density)*n(cal.volume)*(1-n(r.porosity)),3);if(Math.abs(n(r.mass)-expected)>.001001)issue('blaine',`${i+1}组称样量与ρV(1−ε)不符，应约${expected}g`);const epsilon=s.meta.type==='PO'?.530:.500;if(!finite(r.porosity)||Math.abs(n(r.porosity)-epsilon)>.005001)issue('blaine',`${TYPES[s.meta.type]}空隙率采用${epsilon.toFixed(3)}±0.005`);if(!finite(viscosity(r.temperature)))issue('blaine','试验温度须在8～34℃黏度表范围');if(!(n(r.temperature)>=TRAINING.blaineTemperatureMin&&n(r.temperature)<=TRAINING.blaineTemperatureMax))issue('blaine','本次培训试样温度须为20.0～20.5℃，可重新生成本参数应用新设置');const raw=blaineFactor(cal,r)*Math.sqrt(n(r.time)/n(cal.time));return {raw,value:q(raw,0),expectedMass:expected,viscosity:viscosity(r.temperature),thermalCorrection:Math.abs(n(r.temperature)-n(cal.temperature))>3}});
 o.blaineMean=q(mean(o.blaine.map(x=>x.raw)),0);o.blaineDiff=q(Math.abs(o.blaine[0].raw-o.blaine[1].raw)/mean(o.blaine.map(x=>x.raw))*100,2);if(Math.abs(o.blaine[0].raw-o.blaine[1].raw)/mean(o.blaine.map(x=>x.raw))*100>=2-1e-8)issue('blaine','两次透气结果差达到2%及以上，应重做（百分差分母取两次均值）');o.blaineJudgment=s.meta.type==='PO'?'仅记录（本轮P·O按筛余判定）':o.blaineMean>=300&&o.blaineMean<=400?'符合':'不符合';o.consistencyJudgment=o.densityJudgment='仅记录';
 for(const k of Object.keys(LABELS))if(o.issues.some(x=>x.type===k||x.type==='meta')||!Number.isFinite(o[k+'Mean']))o[k+'Judgment']='记录待修正';return o;
}
function makeConsistency(target,random){
 const water=q(target*5,1),pick=(a,b)=>a+(b-a)*random(),slopeMin=TRAINING.consistencySlopeMin,slopeMax=TRAINING.consistencySlopeMax;
 for(let t=0;t<700;t++){const end=5+Math.floor(random()*3),preferred=water>130&&Math.max(15,Math.ceil(end+slopeMin*(water-130)-1e-8))<=Math.min(25,Math.floor(end+slopeMax*(water-130)+1e-8)),first=preferred?130:q((water-pick(5,10))*2,0)/2,count=2+Math.floor(random()*3);if(first<=0||water-first<1.5)continue;let waters=[first];if(count>=3&&135>first&&135<water)waters.push(135);while(waters.length<count-1){const w=q((first+(water-first)*(waters.length/(count-1)))*2,0)/2;if(waters.includes(w)||w>=water)break;waters.push(w)}if(waters.length!==count-1)continue;waters.push(water);waters.sort((a,b)=>a-b);const startLow=Math.max(15,Math.ceil(end+slopeMin*(water-first)-1e-8)),startHigh=Math.min(25,Math.floor(end+slopeMax*(water-first)+1e-8));if(startLow>startHigh)continue;const bottoms=[startLow+Math.floor(random()*(startHigh-startLow+1))];let ok=true;
  for(let i=1;i<waters.length-1;i++){const gap=waters[i]-waters[i-1],remaining=water-waters[i],low=Math.max(8,Math.ceil(bottoms.at(-1)-slopeMax*gap-1e-8),Math.ceil(end+slopeMin*remaining-1e-8)),high=Math.min(Math.floor(bottoms.at(-1)-slopeMin*gap+1e-8),Math.floor(end+slopeMax*remaining+1e-8));if(low>high){ok=false;break}bottoms.push(low+Math.floor(random()*(high-low+1)))}if(!ok)continue;bottoms.push(end);if(bottoms.some((b,i)=>i&&((bottoms[i-1]-b)/(waters[i]-waters[i-1])<slopeMin-1e-8||(bottoms[i-1]-b)/(waters[i]-waters[i-1])>slopeMax+1e-8)))continue;return {rows:waters.map((water,i)=>({mass:500,water,bottom:bottoms[i]})),adjusted:first!==130};
 }throw Error('当前标稠目标无法按2～4次与经验曲线生成，请调整目标');
}
function makeFineness(base,target,random,decimals,waterway){
 const nominal=finenessNominal(base.screen,waterway),limit=Number(base.screen)===45?.5:.2,c=Number(base.coefficient);if(!(c>=.8&&c<=1.2))throw Error('请先设置0.80～1.20的筛网修正系数');
 const margin=waterway?10**-decimals:.04;
 const rows=[];for(let dm=-3;dm<=3;dm++){const mass=q(nominal+dm/100,2),low=Math.max(0,Math.floor((target-limit/2-margin)*mass/c)),high=Math.ceil((target+limit/2+margin)*mass/c);for(let units=low;units<=high;units++){const retained=units/100;if(retained<=mass)rows.push({mass,retained,value:finenessReading(mass,retained,c,decimals).corrected})}}
 const pairs=[],near=new Set();let nearest=Infinity;
 for(let a=0;a<rows.length;a++)for(let b=a;b<rows.length;b++){const x=rows[a],y=rows[b];if(Math.abs(x.value-y.value)>limit+1e-8)continue;const v=q((x.value+y.value)/2,decimals),distance=Math.abs(v-target);if(distance<nearest-1e-8){nearest=distance;near.clear();near.add(v)}else if(Math.abs(distance-nearest)<1e-8)near.add(v);if(v===target)pairs.push([a,b])}
 if(!pairs.length)throw Error(`细度目标${target.toFixed(decimals)}%在当前名义称样、0.01g精度及系数${c.toFixed(2)}下不可达。相邻可达值：${[...near].slice(0,4).map(v=>v.toFixed(decimals)+'%').join('、')}。原草稿未改动。`);
 const pair=pairs[Math.floor(random()*pairs.length)];if(random()<.5)pair.reverse();const out=pair.map(i=>({mass:rows[i].mass,retained:rows[i].retained}));out.push({...out[0]});return {...base,third:false,rows:out};
}
function makeSoundness(base,target,random,waterway){
 const readings=[];for(let a=TRAINING.soundnessAMin;a<=TRAINING.soundnessCMax;a+=.5)for(let c=Math.max(a,TRAINING.soundnessCMin);c<=TRAINING.soundnessCMax;c+=.5)readings.push({a,c,d:c-a});
 const pairs=[];for(let i=0;i<readings.length;i++)for(let j=i;j<readings.length;j++){const a=readings[i],b=readings[j];if(Math.abs(a.d-b.d)<=TRAINING.soundnessDiffMax&&roundSoundness((a.d+b.d)/2,waterway)===target)pairs.push([i,j])}
 if(!pairs.length)throw Error(`雷氏夹目标与本次培训范围不兼容：A≥10.0、C为10.5～12.0mm、两试件增距差≤1.0mm。可达均值为 ${waterway?'0.0、0.5、1.0、1.5、2.0':'0.0、0.3、0.5、0.8、1.0、1.3、1.5、1.8、2.0'} mm（A/C按0.5mm读数）。`);
 const pair=pairs[Math.floor(random()*pairs.length)];if(random()<.5)pair.reverse();return {...base,rows:pair.map((j,i)=>({id:String(i+1),a:readings[j].a,c:readings[j].c,abnormal:false})),retest:{...base.retest,enabled:false}};
}
function makeDensity(target,random){
 const values=[];for(let delta=170;delta<=240;delta++){const raw=TRAINING.densityMass/(delta/10),value=q(raw,2);const lo=Math.max(Math.round(TRAINING.densityInitialMin*10),180-delta),hi=Math.min(Math.round(TRAINING.densityInitialMax*10),240-delta);if(lo<=hi&&Math.abs(value-target)<=.025)values.push({delta,raw,value,lo,hi})}
 const pairs=[];for(let i=0;i<values.length;i++)for(let j=i;j<values.length;j++)if(Math.abs(values[i].value-values[j].value)<=.020001&&Math.abs(values[i].raw-values[j].raw)<=.020001&&q((values[i].value+values[j].value)/2,2)===target)pairs.push([i,j]);
 if(!pairs.length)throw Error('当前固定60.00g、初读0.3～0.9mL与0.1mL体积分辨率无法精确生成该密度平均值，请调整目标；原草稿未改动。');
 const pair=pairs[Math.floor(random()*pairs.length)];if(random()<.5)pair.reverse();return pair.map(j=>{const {delta,lo,hi}=values[j],v1=lo+Math.floor(random()*(hi-lo+1));return {mass:TRAINING.densityMass,v1:v1/10,v2:(v1+delta)/10,t1:TRAINING.densityTemperature,t2:TRAINING.densityTemperature}});
}
export function generate(base,targets,selection=base.selected,random=Math.random){
 const minimumSettingGap=TRAINING.terminalMinimumGap+1;
 const requested=[...new Set(typeof selection==='string'?[selection]:selection)];if(!requested.length||requested.some(k=>!Object.hasOwn(LABELS,k)))throw Error('请选择有效试验参数');const keys=Object.keys(LABELS).filter(k=>requested.includes(k)),s=clone(base),pick=(a,b)=>a+(b-a)*random();
 for(const k of keys){if(k==='setting'){if(!Number.isInteger(Number(targets.initial))||!Number.isInteger(Number(targets.final))||Number(targets.initial)<30||Number(targets.final)<Number(targets.initial)+minimumSettingGap||Number(targets.final)>1440)throw Error(`初凝/终凝目标须为整数分钟，初凝≥30，终凝至少比初凝晚${minimumSettingGap}min且不超过1440`)}else{const v=Number(targets[k]),d=k==='fineness'?finenessDecimals(s):DECIMALS[k];if(!finite(targets[k])||q(v,d)!==v||v<0||k==='consistency'&&(v<10||v>60)||k==='flow'&&(v<50||v>500)||k==='density'&&(v<2.5||v>3.5)||k==='soundness'&&v>50||k==='fineness'&&v>100||k==='blaine'&&(v<100||v>1000))throw Error(`${LABELS[k]}目标或精度无效`)}
  let accepted=false;for(let attempt=0;attempt<1800;attempt++){
   if(k==='consistency'){s.consistency=makeConsistency(Number(targets[k]),random);syncSettingWater(s)}
   if(k==='setting'){const water=consistencyWater(s);if(!Number.isFinite(water))throw Error('请先填写或生成成功的标准稠度记录，再生成凝结时间');const minute=TRAINING.settingStartMin+Math.floor(random()*(TRAINING.settingStartMax-TRAINING.settingStartMin+1)),date=s.meta.date||String(s.setting.start).split('T')[0];s.setting={...s.setting,start:`${date}T${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`,mass:500,water,rows:settingRows(Number(targets.initial),Number(targets.final),random,s.meta.waterway)}};
   if(k==='flow'){const target=Number(targets[k]),d=pick(.2,TRAINING.flowDiffMax/2-.1),mix=makeMortarMix(random);s.flow={specimen:TRAINING.flowSpecimen,startTime:TRAINING.flowStartTime,...mix,diameters:[q(target+d+pick(-.15,.15),2),q(target-d+pick(-.15,.15),2)],duration:formatFlowDuration(FLOW_DURATION_MIN+Math.floor(random()*(FLOW_DURATION_MAX-FLOW_DURATION_MIN+1)))}};
   if(k==='soundness')s.soundness=makeSoundness(s.soundness,Number(targets[k]),random,s.meta.waterway);
   if(k==='density')s.density=makeDensity(Number(targets[k]),random);
   if(k==='fineness')s.fineness=makeFineness(s.fineness,Number(targets[k]),random,finenessDecimals(s),s.meta.waterway);
   if(k==='blaine'){const target=Number(targets[k]),cal=s.calibration,half=pick(.2,2.5),density=finite(s.blaine[0]?.density)?Number(s.blaine[0].density):3.13;s.blaine=[0,1].map((_,g)=>{const r={density,porosity:s.meta.type==='PO'?.530:.500,temperature:q(TRAINING.blaineTemperatureMin+Math.floor(random()*6)/10,1)};r.mass=q(r.density*Number(cal.volume)*(1-r.porosity),3);r.time=q((Number(cal.time)*((target+(g?half:-half))/blaineFactor(cal,r))**2)*2,0)/2;return r})};
   const o=calculate(s);if(o.issues.some(x=>x.type===k||x.type==='meta'))continue;if(k==='flow'&&(s.flow.diameters[0]-s.flow.diameters[1]>TRAINING.flowDiffMax+1e-8||s.flow.diameters[0]<s.flow.diameters[1]))continue;if(k==='setting'?(o.initial!==Number(targets.initial)||o.final!==Number(targets.final)):o[k+'Mean']!==Number(targets[k]))continue;accepted=true;break;
  }if(!accepted)throw Error(`${LABELS[k]}目标在当前称量/读数精度或标定参数下不能精确生成，请调整目标。原草稿未改动。`);
 }
 if(!s.meta.waterway&&(keys.includes('consistency')||keys.includes('soundness'))){
  s.strengthMix=[makeMortarMix(random),makeMortarMix(random)];
 }
 return s;
}
