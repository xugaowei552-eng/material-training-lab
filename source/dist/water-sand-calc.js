import {clone, dryingPair, dryingReadings, dryingStable, finite, mean, roundEven as round, sieveCurves, sievePairWithinLimit, defaultTiming, randomDryDuration, randomMudSoakDuration, randomClaySoakDuration, randomDensitySoakDuration} from './calc.js';
export {defaultTiming};

export const TYPES = {natural:'天然砂', manufactured:'机制砂', mixed:'混合砂'};
export const LABELS = {sieve:'筛分', density:'表观密度', bulk:'堆积密度', mud:'含泥量', clay:'泥块含量', chloride:'氯离子含量', mb:'亚甲蓝值', powder:'石粉含量'};
export const SIEVES = ['4.75','2.36','1.18','0.60','0.30','0.15','筛底'];
export const DECIMALS = {sieve:1, density:0, bulk:0, mud:1, clay:1, chloride:3, mb:1, powder:1};
export const UNITS = {sieve:'',density:'kg/m³',bulk:'kg/m³',mud:'%',clay:'%',chloride:'%',mb:'g/kg',powder:'%'};
export const BOTTLES = [637.1, 626.5, 645.1, 682.1];
export const WASH_MASS = 400, CLAY_MASS = 200, CHLORIDE_MASS = 500, MB_MASS = 200;
export const DENSITY_TEMPERATURE = 23, MB_MAX_ADDITIONS = 6;
export const CUP = .384, VOLUME = 1.013;
export const ALPHA = [.002,.003,.003,.004,.004,.005,.005,.006,.006,.007,.008];
const ZONES = {
  1:[[0,10],[5,35],[35,65],[71,85],[80,95],[90,100]],
  2:[[0,10],[0,25],[10,50],[41,70],[70,92],[90,100]],
  3:[[0,10],[0,15],[0,25],[16,40],[55,85],[90,100]]
};
const GB_BOTTOM = {1:[85,97],2:[80,94],3:[75,94]};
const CLASS_I_RETAINED = [[0,10],[10,15],[10,25],[20,31],[20,30],[5,15],[0,20]];
export const ENGINEERING = {
  frostHigh:['有抗冻要求，＞C40', 2, .5, true],
  frostLow:['有抗冻要求，≤C40', 3, .5, true],
  high:['无抗冻要求，≥C60', 2, .5, false],
  medium:['无抗冻要求，C30～C55', 3, 1, false],
  low:['无抗冻要求，＜C30', 5, 2, true]
};
export const available = type => type === 'natural' ? ['sieve','density','bulk','mud','clay','chloride'] : ['sieve','density','bulk','mb','powder'];
export const basis = meta => meta.basis === 'jts' ? 'JTS 202—2011' : 'GB/T 14684—2022';
export const sieveMass = meta => meta.extraFine ? 250 : 500;
const nearestTen = x => round(x / 10, 0) * 10;
const number = x => finite(x) ? Number(x) : NaN;
const distance = (v, [low, high]) => Math.max(0, low - v, v - high);
const alphaAt = t => ALPHA[t - 15];

export function ranges(meta) {
  const limits = ZONES[meta.zone] ?? ZONES[2];
  if (meta.basis === 'gb' && meta.type !== 'natural') return [[0,5], ...limits.slice(1, -1), GB_BOTTOM[meta.zone] ?? GB_BOTTOM[2]];
  return limits;
}

export function powderLimit(mb, category) {
  if (!Number.isFinite(mb)) return NaN;
  if (category==='I' && mb<=1) return mb<=.5?15:10;
  const limits = mb <= 1 ? [10,15,15] : mb <= 1.4 ? [5,10,15] : [1,3,5];
  return limits[['I','II','III'].indexOf(category)];
}

export function sandClass(fm) {
  if (fm >= 3.1 && fm <= 3.7) return '粗砂';
  if (fm >= 2.3 && fm <= 3.0) return '中砂';
  if (fm >= 1.6 && fm <= 2.2) return '细砂';
  if (fm >= .7 && fm <= 1.5) return '特细砂';
  return '超出粗细分类范围';
}

export function starterTargets(meta) {
  const passing = ranges(meta).map(([lo,hi]) => round(100 - (lo + hi) / 2, 0));
  const cum = passing.map(v => 100 - v);
  return {mode:'fm', passing, sieve:round(fineness(cum), 1), density:2660, bulk:1510, mud:1.3, clay:.5, chloride:.002, mb:1.2, powder:6.4};
}

function fineness(cum) {
  return (cum.slice(1).reduce((sum, x) => sum + x, 0) - 5 * cum[0]) / (100 - cum[0]);
}

function massRecord(before, after) {
  return {before, after, checks:dryingReadings(after, 1, before)};
}

export function mbSteps(volume) {
  if (volume < 5) return [];
  let increments = -1;
  for (let twos = 0; twos < 5; twos++) {
    if (volume >= 5 + 2 * twos && (volume - 2 * twos) % 5 === 0) {
      increments = twos;
      break;
    }
  }
  if (increments < 0) return [];
  const fives = (volume - 2 * increments) / 5;
  const steps = Array.from({length:fives}, (_, i) => ({dose:5, time:1, halo:i === fives - 1}));
  for (let i = 0; i <= increments; i++) {
    for (let minute = 1; minute <= 5; minute++) {
      steps.push({dose:0,time:1,halo:minute < 5 || i === increments});
    }
    if (i < increments) steps.push({dose:2,time:1,halo:true});
  }
  return steps;
}

export function mbAdditions(steps) {
  const additions = [];
  for (const [index, step] of steps.entries()) {
    if (!additions.length || number(step.dose) !== 0) {
      additions.push({index, dose:step.dose, time:step.time, halo:step.halo, checks:[]});
    } else {
      additions.at(-1).checks.push(step);
    }
  }
  return additions.map(addition => {
    const lost = addition.checks.findIndex(check => !check.halo);
    const outcome = !addition.halo ? -1 : lost >= 0 ? lost+1 : addition.checks.length===5 ? 6 : 0;
    const label = outcome===-1 ? '无色晕' : outcome===6 ? '持续 5 min' :
      outcome===0 ? `有色晕，已复查 ${addition.checks.length} min` : `第 ${outcome} min 消失`;
    return {...addition, outcome, label};
  });
}

export function sample(type) {
  const meta = {type, basis:type === 'natural' ? 'jts' : 'gb', zone:2, category:'II', engineering:'medium', extraFine:false, totalMud:'',
    org:'试验检测培训中心', project:'水运混凝土用砂模拟培训', part:'新员工练习', sample:'TRAIN-SY-' + ({natural:'TRS',manufactured:'JZS',mixed:'HHS'}[type]),
    record:'SY-TRAIN-0001', date:new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Shanghai'}), quantity:'25 kg', status:'干燥、洁净'};
  const state = {meta, selected:available(type), timing:defaultTiming(), sieve:{groups:[]}, density:[], bulk:[], mud:[massRecord(WASH_MASS,394.4),massRecord(WASH_MASS,395.2)],
    clay:[massRecord(CLAY_MASS,199.2),massRecord(CLAY_MASS,198.8)], powder:[massRecord(WASH_MASS,373.6),massRecord(WASH_MASS,375.2)],
    chloride:{concentration:.01, solution:5.2, blank:1.9, mass:CHLORIDE_MASS}, mb:{mass:MB_MASS, steps:mbSteps(24), preDry:10.10, dry:10}};
  const targets = starterTargets(meta);
  return {state:generate(state, targets, ['sieve','density','bulk']), targets};
}

function inspectSieve(s, out, issue) {
  const groups = s.sieve.groups.map((row, g) => {
    const m = number(row.mass), passing = row.rows.map(number);
    const total = passing.reduce((a,b) => a+b, 0), loss = m - total;
    if (!Number.isInteger(m) || m !== sieveMass(s.meta)) issue('sieve', `第${g+1}组试验质量应为 ${sieveMass(s.meta)} g。`);
    if (passing.some(v => !Number.isInteger(v) || v < 0)) issue('sieve', `第${g+1}组筛余质量应填非负整数克。`);
    if (Math.abs(loss) > m * .01) issue('sieve', `第${g+1}组筛分前后质量差超过 1%，应重新取样。`);
    let cumulative = 0;
    const rows = passing.map((value, i) => {
      const fraction = round(value / m * 100, 1);
      cumulative += fraction;
      return {fraction, cumulative:i < 6 ? round(cumulative,1) : NaN};
    });
    return {rows,total,loss,lossPct:round(loss/m*100,1),fm:round(fineness(rows.slice(0,6).map(x=>x.cumulative)),2)};
  });
  const cumulative = SIEVES.slice(0,6).map((_, i) => round(mean(groups.map(g => g.rows[i].cumulative)), 0));
  const retained = SIEVES.map((_, i) => mean(groups.map(g => g.rows[i].fraction)));
  const values = groups.map(g => g.fm);
  const diff = round(Math.abs(values[0] - values[1]),2);
  if (diff > .2) issue('sieve','两次细度模数差超过 0.20，应重新取样。');
  const deviations = cumulative.map((v,i) => distance(v,ranges(s.meta)[i]));
  const outside = deviations[0] > 0 || deviations[3] > 0 || deviations.filter((_,i)=>i!==0&&i!==3).reduce((a,b)=>a+b,0)>5;
  const fm = round(mean(values),1);
  const classI = s.meta.basis === 'gb' && s.meta.category === 'I';
  const classIFailed = classI && (String(s.meta.zone) !== '2' || fm < 2.3 || fm > 3.2 ||
    retained.some((v,i) => distance(v, CLASS_I_RETAINED[i]) > 0) || (s.meta.type==='natural' && retained[6]>10));
  if (!Number.isFinite(fm)) issue('sieve','当前筛余无法计算细度模数。');
  const status = s.meta.extraFine && s.meta.basis==='gb' ? '按特细砂项目要求判定' : outside || classIFailed ? '不符合' : '符合';
  out.sieve = {groups,cumulative,passing:cumulative.map(v=>100-v),values,value:fm,diff,limit:'0.20',status};
}

function inspectDrying(record, adopted, key, issue, i) {
  const [first, second] = dryingPair(record.checks);
  if (!finite(first) || !finite(second)) issue(key, `第${i+1}组请填写两次烘干称量。`);
  else if (!dryingStable(first, second)) issue(key, `第${i+1}组两次质量变化超过 0.1%，未达恒重。`);
  if (finite(second) && number(second) !== number(adopted)) issue(key, `第${i+1}组恒重采用值须与第二次称量一致。`);
}

function inspectDensity(s,out,issue) {
  const rows = s.density.map((r,i) => {
    inspectDrying(r, r.dry, 'density', issue, i);
    const dry = number(r.dry), bottle = number(r.bottle), denominator = dry+bottle-number(r.full);
    if (!(dry > 0 && bottle > 0 && denominator > 0 && denominator < dry)) issue('density',`第${i+1}组称量关系无效。`);
    const first = number(r.t1), last = number(r.t2);
    if (alphaAt(first) === undefined || alphaAt(last) === undefined || Math.abs(first-last)>2) {
      issue('density',`第${i+1}组水温应在 15～25 ℃，前后温差不超过 2 ℃。`);
    }
    const alpha = alphaAt(last);
    return {alpha,value:nearestTen((dry/denominator-alpha)*1000)};
  });
  const values = rows.map(r=>r.value), value = nearestTen(mean(values)), diff = Math.abs(values[0]-values[1]);
  if (diff>20) issue('density','两次表观密度差超过 20 kg/m³，应重新取样。');
  out.density = {rows,values,value,diff,limit:'20 kg/m³',status:s.meta.basis === 'gb' && !s.meta.extraFine ? value>=2500?'符合':'不符合' : '按项目要求判定'};
}

function inspectBulk(s,out,issue) {
  const raw = s.bulk.map((r,i) => {
    const full = number(r.full);
    if (!(full>CUP)) issue('bulk',`第${i+1}组筒加砂质量应大于空筒质量。`);
    return 1000*(full-CUP)/VOLUME;
  });
  const values = raw.map(v => round(v,0)), value = nearestTen(mean(raw));
  const voids = !out.issues.some(x=>x.key==='density') && out.density.value>value ? round((1-value/out.density.value)*100,0) : NaN;
  out.bulk = {values,value,voids,status:s.meta.basis === 'gb' && !s.meta.extraFine ? value>=1400?'符合':'不符合' : '按项目要求判定'};
}

function inspectWash(s,out,issue,key) {
  const fixed = key === 'clay' ? CLAY_MASS : WASH_MASS;
  const raw = s[key].map((r,i) => {
    const after = number(r.after);
    inspectDrying(r, after, key, issue, i);
    if (number(r.before)!==fixed || !(after>=0 && after<=fixed)) issue(key,`第${i+1}组称量无效，试验前质量应为 ${fixed.toFixed(1)} g。`);
    return (fixed-after)/fixed*100;
  });
  const values = raw.map(v=>round(v,1)), value = round(mean(raw),1), diff = round(Math.abs(values[0]-values[1]),1);
  const limit = key === 'clay' ? undefined : '0.5 个百分点';
  if (limit && (diff>.5 || Math.abs(raw[0]-raw[1])>.5+1e-8)) issue(key,'两次单值相差超过 0.5 个百分点，应重新取样。');
  let status;
  if (key === 'powder') {
    const max = powderLimit(out.mb.value, s.meta.category);
    status = out.issues.some(x=>x.key==='mb') ? '待确认亚甲蓝值' : value<=max?'符合':'不符合';
  } else if (s.meta.basis === 'gb') {
    const max = {I:[1,.2],II:[3,1],III:[5,2]}[s.meta.category][key==='mud'?0:1];
    status = value<=max?'符合':'不符合';
  } else {
    const [,mud,clay,strict] = ENGINEERING[s.meta.engineering];
    const total = number(s.meta.totalMud);
    if (key==='mud' && finite(total) && (total<0 || total>100)) issue(key,'用于判定的总含泥量须在 0～100% 之间。');
    status = key==='mud' ? (finite(total) ? total<=mud?'总含泥量符合':'总含泥量不符合' : '待填写总含泥量') :
      (strict ? value<clay : value<=clay)?'符合':'不符合';
  }
  out[key] = {values,value,diff,limit,status};
}

const chlorideFactor = concentration => concentration * .0355 * 10 / CHLORIDE_MASS * 100;
const chlorideResult = (solution, blank, concentration) => round((solution - blank) * chlorideFactor(concentration), DECIMALS.chloride);

function inspectChloride(s,out,issue) {
  const {solution,blank,concentration,mass} = s.chloride;
  if (!finite(solution) || !finite(blank) || Number(solution)<Number(blank) || !(number(concentration)>0) || number(mass)!==CHLORIDE_MASS) {
    issue('chloride','滴定体积应不小于空白体积，浓度应大于零，试样为 500 g。');
  }
  const value = chlorideResult(number(solution), number(blank), number(concentration));
  const limit = {I:.01,II:.02,III:.06}[s.meta.category];
  out.chloride = {values:[value],value,status:s.meta.basis === 'gb' ? value<=limit?'符合':'不符合' : '按项目要求判定'};
}

function inspectMb(s,out,issue) {
  const {steps,mass,preDry,dry} = s.mb;
  let held = -1, prevHalo = false, valid = steps.length > 0, volume = 0;
  for (const step of steps) {
    const dose = number(step.dose), time = number(step.time);
    if (dose === 5) {
      valid &&= !prevHalo && held !== 5;
    } else if (dose === 2) {
      valid &&= !prevHalo && held === 5;
    } else if (dose === 0) {
      valid &&= prevHalo && held >= 0 && held < 5;
    } else valid = false;
    if (time !== 1) valid = false;
    held = dose === 0 ? held + 1 : (step.halo ? 0 : -1);
    prevHalo = step.halo;
    volume += dose;
  }
  if (number(mass)!==MB_MASS || !valid || held!==5 || !prevHalo) issue('mb','需从加 5 mL 开始，按规定补液并记录色晕连续保持 5 min。');
  const moisture = (number(preDry)-number(dry))/number(dry)*100;
  if (!(number(dry)>0 && moisture>=0)) issue('mb','亚甲蓝粉末烘干前质量应不小于烘干后质量。');
  const value = round(10*volume/number(mass),1);
  out.mb = {value,values:[value],volume,additions:mbAdditions(steps),moisture:round(moisture,1),required:round(10*(1+moisture/100),2),
    status:value<1.4?'以石粉为主':'以泥粉为主'};
}

export function calculate(s) {
  const out = {issues:[]};
  const issue = (key,message) => out.issues.push({key,message});
  inspectSieve(s,out,issue);
  inspectDensity(s,out,issue);
  inspectBulk(s,out,issue);
  if (s.meta.type === 'natural') {
    inspectWash(s,out,issue,'mud');
    inspectWash(s,out,issue,'clay');
    inspectChloride(s,out,issue);
  } else {
    inspectMb(s,out,issue);
    inspectWash(s,out,issue,'powder');
    if (s.meta.category==='I' && out.mb.value>1.4 && mean(out.sieve.groups.map(g => g.rows[5].fraction+g.rows[6].fraction)) > 25) {
      out.sieve.status = '不符合';
    }
  }
  for (const {key} of out.issues) out[key].status = '记录待修正';
  return out;
}

function makeSieve(meta, targets, random, attempt) {
  const mass = sieveMass(meta);
  const range = ranges(meta);
  const requested = Number(targets.sieve);
  const exact = targets.mode==='passing';
  let means;
  if (exact) {
    means = targets.passing.map(v=>100-Number(v));
  } else {
    const low = range.map(([a],i) => a + (i===0 ? 1 : 0));
    const high = range.map(([,b],i) => b - (i===0 ? 1 : 0));
    const first = low[0] + (high[0]-low[0])*random();
    low[0] = high[0] = first;
    for (let i=1;i<6;i++) low[i] = Math.max(low[i], low[i-1]);
    for (let i=4;i>=1;i--) high[i] = Math.min(high[i], high[i+1]);
    const lo=fineness(low), hi=fineness(high);
    const want=requested+(random()-.5)*.07;
    const ratio = Math.max(0,Math.min(1,(want-lo)/(hi-lo)));
    means = low.map((v,i)=>v+(high[i]-v)*ratio);
  }
  const cap = attempt < 200 ? 2.3 : attempt < 240 ? 1 : 0;
  return {groups:sieveCurves(means, range, random, .5, cap).map(curve => {
    const screened = mass - Math.floor(random()*3);
    const cumulative = [...curve.map(v=>Math.min(screened,round(v*mass/100,0))),screened];
    return {mass,rows:cumulative.map((v,i)=>v-(i?cumulative[i-1]:0))};
  })};
}

function generateOne(key, s, targets, random, attempt) {
  const value = Number(targets[key]);
  const pick = (a,b) => a+(b-a)*random();
  if (key==='sieve') return makeSieve(s.meta,targets,random,attempt);
  if (key==='density') {
    const bottles = [...BOTTLES];
    return [0,1].map(i => {
      const dry = random()<.7 ? 300 : round(pick(300.2,300.3),1);
      const bottle = round(bottles.splice(Math.floor(random()*bottles.length),1)[0]+(Math.floor(random()*5)-2)/10,1);
      const full = round(dry+bottle-dry/((value+(i?1:-1)*pick(0,8))/1000+alphaAt(DENSITY_TEMPERATURE)),1);
      return {dry,checks:dryingReadings(dry,1),bottle,full,t1:DENSITY_TEMPERATURE,t2:DENSITY_TEMPERATURE};
    });
  }
  if (key==='bulk') {
    const half = pick(2,16);
    return [-1,1].map(sign => ({full:round(CUP+(value+sign*half)*VOLUME/1000,3)}));
  }
  if (key==='chloride') {
    const blank = round(pick(1.9,2.1),1), concentration = .01;
    const factor = chlorideFactor(concentration), halfStep = .5 * 10 ** -DECIMALS.chloride;
    const start = Math.max(0, Math.floor((value - halfStep) / factor * 10));
    const end = Math.ceil((value + halfStep) / factor * 10);
    const solutions = [];
    for (let i = start; i <= end; i++) {
      const volume = round(blank + i / 10, 1);
      if (chlorideResult(volume, blank, concentration) === value) solutions.push(volume);
    }
    return {blank,concentration,mass:CHLORIDE_MASS,solution:solutions[Math.floor(random()*solutions.length)]};
  }
  const before = key==='clay' ? CLAY_MASS : WASH_MASS;
  const half = Math.min(value,100-value,.22)*pick(.1,.98);
  return [-1,1].map(sign=>massRecord(before,round(before*(1-(value+sign*half)/100),1)));
}

export function generate(base, targets, selected, random=Math.random) {
  if (!selected.length || selected.some(key=>!available(base.meta.type).includes(key))) throw Error('请勾选适用于当前砂种的试验项目。');
  const state = clone(base);
  state.timing = clone(base.timing ?? defaultTiming());
  for (const key of new Set(selected)) {
    const passing = key==='sieve' && targets.mode==='passing';
    const value = number(targets[key]), decimals = DECIMALS[key];
    if (passing) {
      if (targets.passing.length!==6 || targets.passing.some((x,i)=>!finite(x)||!Number.isInteger(Number(x))||x<0||x>100||(i>0&&x>Number(targets.passing[i-1])))) {
        throw Error('请填写随筛孔减小而不增加的 0～100% 整数通过率。');
      }
    } else {
      const [low,high] = {sieve:[.7,4],density:[1500,4000],bulk:[700,2500],mud:[0,100],clay:[0,100],chloride:[0,.2],mb:[.2,1.5],powder:[0,100]}[key];
      if (!(value>=low&&value<=high) || round(value,decimals)!==value || (['density','bulk'].includes(key)&&value%10)) {
        throw Error(`${LABELS[key]}目标须在 ${low}～${high} 之间，${['density','bulk'].includes(key)?'取 10 的整数倍。':`保留 ${decimals} 位小数。`}`);
      }
    }
    if (key==='mb') {
      const volume = round(value * MB_MASS / 10,0);
      const candidates = [volume,volume-1,volume+1]
        .filter(v=>round(10*v/MB_MASS,1)===value)
        .map(mbSteps).filter(steps=>steps.length && mbAdditions(steps).length<=MB_MAX_ADDITIONS);
      if (!candidates.length) throw Error(`按 200 g 试样和规定补液量，${value.toFixed(1)} g/kg 无法在 ${MB_MAX_ADDITIONS} 次加液内生成，请调整目标。`);
      state.mb = {...state.mb,mass:MB_MASS,steps:candidates[Math.floor(random()*candidates.length)]};
      const issue = calculate(state).issues.find(x=>x.key==='mb');
      if (issue) throw Error(issue.message);
      continue;
    }
    let matched = false;
    for (let attempt=0;attempt<250;attempt++) {
      state[key] = generateOne(key,state,targets,random,attempt);
      const result = calculate(state);
      if (result.issues.some(x=>x.key===key)) continue;
      if (key==='sieve') {
        const [first,second] = result.sieve.groups.map(group=>group.rows.slice(0,6).map(r=>r.cumulative));
        if (!sievePairWithinLimit(first,second)) continue;
      }
      matched = passing ? result.sieve.passing.every((v,i)=>v===Number(targets.passing[i])) : result[key].value===value;
      if (matched) break;
    }
    if (!matched) throw Error(`当前条件无法生成指定的${LABELS[key]}结果，请检查目标${key==='sieve'?'、级配区或试样规格':''}。`);
    if (key==='density') state.timing.density = {soak:randomDensitySoakDuration(random), dry:randomDryDuration(random)};
    if (key==='mud') state.timing.mud = {soak:randomMudSoakDuration(random), dry:randomDryDuration(random)};
    if (key==='clay') state.timing.clay = {soak:randomClaySoakDuration(random), dry:randomDryDuration(random)};
    if (key==='powder') state.timing.powder = {soak:randomMudSoakDuration(random), dry:randomDryDuration(random)};
  }
  return state;
}
