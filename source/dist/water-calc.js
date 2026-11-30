import {finite, mean, roundEven, TRAINING_CONSTRAINTS, sieveCurves, sievePairWithinLimit, descendingMasses, dryingPair, dryingReadings, dryingStable, restoreDryingRecords, dryingAdoptedPath, defaultTiming, randomDryDuration, randomMudSoakDuration, randomClaySoakDuration, randomDensitySoakDuration} from './calc.js';
export {restoreDryingRecords, dryingAdoptedPath, defaultTiming};

const q = roundEven;
export const labels = {
  sieve: '筛分', density: '表观密度', mud: '含泥量', clay: '泥块含量',
  crush: '压碎指标', needle: '针片状',
};
export const keys = Object.keys(labels);
export const bins = ['5.00～10.0', '10.0～16.0', '16.0～20.0', '20.0～25.0', '25.0～31.5', '31.5～40.0'];
const binLower = [5, 10, 16, 20, 25, 31.5];

// JTS 202—2011, Table 4.3.5. Each tuple contains the sieve and its cumulative limits.
export const grades = {
  '5～10': [[16,0,0],[9.5,0,15],[4.75,80,100],[2.36,95,100]],
  '5～16': [[19,0,0],[16,0,10],[9.5,30,60],[4.75,85,100],[2.36,95,100]],
  '5～20': [[26.5,0,0],[19,0,10],[9.5,40,80],[4.75,90,100],[2.36,95,100]],
  '5～25': [[31.5,0,0],[26.5,0,5],[16,30,70],[4.75,90,100],[2.36,95,100]],
  '5～31.5': [[37.5,0,0],[31.5,0,5],[19,15,45],[9.5,70,90],[4.75,90,100],[2.36,95,100]],
  '5～40': [[53,0,0],[37.5,0,5],[19,30,65],[9.5,70,90],[4.75,95,100]],
  '10～20': [[26.5,0,0],[19,0,15],[9.5,85,100],[4.75,95,100]],
  '16～31.5': [[37.5,0,0],[31.5,0,10],[16,85,100],[4.75,95,100]],
  '20～40': [[53,0,0],[37.5,0,10],[19,80,100],[9.5,95,100]],
};

export const rockNames = {sedimentary: '沉积岩（如石灰岩）', deep: '变质岩或深成火成岩（如花岗岩）', volcanic: '喷出火成岩（如玄武岩）'};
export const precision = {density: 0, mud: 1, clay: 1, crush: 1, needle: 0};
export const units = {density: 'kg/m³', mud: '%', clay: '%', crush: '%', needle: '%'};
export const maximumCrushTarget = 10;
export const sampleCoefficient = 0.006;

export function limits({strength, frost, rock}) {
  const result = {density: 2300};
  if (!finite(strength) || Number(strength) <= 0) return result;
  const grade = Number(strength);
  result.needle = grade >= 30 ? 15 : 25;
  if (frost === 'yes') {
    result.mud = grade > 40 ? .5 : .7;
    result.clay = .2;
  } else if (frost === 'no') {
    [result.mud, result.clay] = grade >= 60 ? [.5,.2] : grade >= 30 ? [1,.5] : [2,.7];
  }
  const rockLimits = {sedimentary: [16,10], deep: [20,12], volcanic: [30,13]};
  if (Object.hasOwn(rockLimits, rock) && grade >= 10 && grade <= 60) {
    result.crush = rockLimits[rock][grade >= 40 ? 1 : 0];
  }
  return result;
}

export function sieveTargets(grade) {
  return grade === '5～25' ? [0, 0, 56, 98, 99] : grades[grade].map(([,lo,hi]) => Math.round((lo+hi)/2));
}

export function blankSieve(grade) {
  return {mass: ['', ''], rows: grades[grade].map(() => ['', '']).concat([['', '']])};
}

export function needleBinActive(grade, i) {
  const [min, max] = grade.split('～').map(Number);
  const upper = binLower[i + 1] ?? 40;
  return binLower[i] < max && upper > min;
}

const n = value => finite(value) ? Number(value) : NaN;
const roundedResult = (key, value) => key === 'density' ? q(value / 10, 0) * 10 : q(value, precision[key]);
const massLoss = (before, after) => (n(before) - n(after)) / n(before) * 100;

export function calculate(state) {
  const result = {};
  const sieveFailures = [];
  const criteria = limits(state.meta);
  const maximum = nominalMaximum(state.meta.grade);
  const isMass = (value, zero = false) => finite(value) && (zero ? Number(value) >= 0 : Number(value) > 0);
  const checkDrying = (record, key, i, issues) => {
    const [first, second] = dryingPair(record.checks);
    if (!finite(first) || !finite(second)) issues.push(`第 ${i+1} 组请填写两次烘干称量`);
    else if (!dryingStable(first, second)) issues.push(`第 ${i+1} 组两次质量变化超过 0.1%，未达恒重`);
    const mass = key === 'density' ? record.dry : record.after;
    if (finite(second) && n(second) !== n(mass)) issues.push(`第 ${i+1} 组恒重采用值须与第二次称量一致`);
  };
  const build = (key, singles, issues) => {
    const incomplete = !singles.every(Number.isFinite);
    const value = incomplete ? NaN : roundedResult(key, mean(singles));
    const limit = criteria[key];
    const status = incomplete ? '待填写' : issues.length ? '记录待修正' : limit === undefined
      ? '未设判定条件' : (key === 'density' ? value >= limit : value <= limit) ? '符合' : '不符合';
    return {singles, value, limit, status, issues};
  };

  const sieves = grades[state.meta.grade];
  const sieveIssues = [];
  const groups = state.sieve.mass.map((mass, g) => {
    const before = n(mass);
    const masses = state.sieve.rows.map(row => n(row[g]));
    const total = masses.reduce((sum, value) => sum + value, 0);
    const loss = before - total;
    if (!isMass(mass) || masses.some(value => !isMass(value, true))) sieveIssues.push(`第 ${g+1} 组请填全有效称量`);
    const minimum = specimenMinimum('sieve', maximum);
    if (isMass(mass) && before < minimum) sieveIssues.push(`第 ${g+1} 组筛前质量低于表 7.2.2 的 ${minimum} g`);
    if (before > 0 && Math.abs(loss) > before / 100) sieveIssues.push(`第 ${g+1} 组筛分前后质量差超过 1%，应重新取样试验`);
    let tenths = 0;
    const rows = masses.map((retained, i) => {
      const fraction = q(retained / before * 100, 1);
      tenths += Math.round(fraction * 10);
      const cumulative = Math.min(100, q(tenths / 10, 0));
      return i === sieves.length ? {retained} : {retained, fraction, cumulative, passing: 100 - cumulative};
    });
    return {before, total, loss, lossPercent: q(loss / before * 100, 2), rows};
  });
  const meanCum = sieves.map(([,lo,hi], i) => {
    const value = q(mean(groups.map(group => group.rows[i].cumulative)), 0);
    if (value < lo || value > hi) sieveFailures.push(sieves[i][0]);
    return value;
  });
  result.sieve = {groups, meanCum, issues: sieveIssues, failures: sieveFailures,
    status: sieveIssues.length ? '记录待修正' : sieveFailures.length ? '不符合' : '符合'};

  const densityIssues = [];
  result.density = build('density', state.density.map((r, i) => {
    checkDrying(r, 'density', i, densityIssues);
    const net = n(r.full) - n(r.basket);
    const minimum = specimenMinimum('density', maximum);
    if (isMass(r.dry) && n(r.dry) < minimum) {
      densityIssues.push(`第 ${i+1} 组恒重干质量低于表 7.3.2 的 ${minimum} g`);
    }
    if (!isMass(r.dry) || !isMass(r.full) || !isMass(r.basket, true) ||
        !finite(r.alpha) || !finite(r.t1) || !finite(r.t2) || net <= 0 || net >= n(r.dry)) {
      densityIssues.push(`第 ${i+1} 组请核对水中称量、水温与修正系数`);
      return NaN;
    }
    return roundedResult('density', (n(r.dry) / (n(r.dry) - net) - n(r.alpha)) * 1000);
  }), densityIssues);

  for (const key of ['mud', 'clay', 'crush']) {
    const issues = [];
    const measurements = state[key].map((r, i) => {
      if (key !== 'crush') checkDrying(r, key, i, issues);
      const before = key === 'clay' ? r.retained : r.before;
      if (!isMass(before) || !isMass(r.after, true) || n(r.after) > n(before)) {
        issues.push(`第 ${i+1} 组请核对试验前后质量`);
        return NaN;
      }
      if (key === 'clay' && finite(r.before) && n(r.before) < n(before)) {
        issues.push(`第 ${i+1} 组 5.0 mm 筛余量超过试验前烘干质量`);
      }
      return massLoss(before, r.after);
    });
    if (key !== 'crush') {
      const minimum = specimenMinimum(key, maximum);
      const preparationMasses = state[key].map(r => n(key === 'clay' && !finite(r.before) ? r.retained : r.before));
      if (preparationMasses.every(m => isMass(m)) && preparationMasses[0] + preparationMasses[1] < minimum) {
        const missingClayMass = key === 'clay' && state.clay.some(r => !finite(r.before));
        issues.push(missingClayMass ? `请补填试验前烘干质量，核对两份合计是否达到 ${minimum} g`
          : `两份试样的合计制备质量低于表 7.7.2 的 ${minimum} g`);
      }
    }
    const singles = measurements.map(value => roundedResult(key, value));
    if (key === 'mud' && Math.abs(measurements[0] - measurements[1]) > .2 + 1e-9) {
      issues.push('两次含泥量试验结果相差超过 0.2 个百分点，应重新取样试验');
    }
    result[key] = build(key, singles, issues);
  }

  const needleIssues = [];
  const combined = state.needle.rows.map(r => n(r.needle) + n(r.flake));
  const total = combined.reduce((sum, value) => sum + value, 0);
  if (!isMass(state.needle.mass) || state.needle.rows.some(r => !isMass(r.needle, true) || !isMass(r.flake, true))) {
    needleIssues.push('请填写有效的试样总质量和各档针、片状质量');
  }
  if (total > n(state.needle.mass)) needleIssues.push('针片状质量超过试样总质量');
  const needleMinimum = specimenMinimum('needle', maximum);
  if (isMass(state.needle.mass) && n(state.needle.mass) < needleMinimum) {
    needleIssues.push(`试样总质量低于表 7.9.2-1 的 ${needleMinimum} g`);
  }
  result.needle = {
    ...build('needle', [roundedResult('needle', total / n(state.needle.mass) * 100)], needleIssues),
    total, combined,
  };
  return result;
}

export function createSample() {
  return {
    meta: {org: '试验检测培训中心', project: '水运碎石练习', part: '模拟培训', date: '', quantity: '混合样', sample: 'TRAIN-SY-0001', record: 'SY-TRAIN-0001', grade: '5～25', rock: '', strength: '', frost: ''},
    sieve: {mass: [5416,5610], rows: [[0,0],[0,0],[3229,2928],[2108,2584],[41,52],[36,42]]},
    density: [
      {dry:2498.9,full:1970.1,basket:400,t1:23,t2:23,alpha:sampleCoefficient,checks:dryingReadings(2498.9,1)},
      {dry:2385.6,full:1903.9,basket:400,t1:23,t2:23,alpha:sampleCoefficient,checks:dryingReadings(2385.6,1)},
    ],
    mud: [{before:6122,after:6092,checks:dryingReadings(6092)},{before:6174,after:6140,checks:dryingReadings(6140)}],
    clay: [{before:'',retained:6210,after:6192,checks:dryingReadings(6192)},{before:'',retained:6164,after:6149,checks:dryingReadings(6149)}],
    crush: [{before:3000,after:2802},{before:3000,after:2838},{before:3000,after:2826}],
    needle: {mass:3412,rows:[
      {needle:48,flake:55},{needle:33,flake:43},{needle:23,flake:17},
      {needle:25,flake:0},{needle:0,flake:0},{needle:0,flake:0}
    ]},
    timing: (({density, mud, clay}) => ({density, mud, clay}))(defaultTiming()),
  };
}

// JTS/T 236—2019, Tables 7.2.2, 7.3.2, 7.7.2, and 7.9.2-1.
// The wash minimum applies to preparation before splitting into two specimens.
const minimumMassesBySize = {
  10:   {sieve:2000, density:2000, wash:2000, needle:300},
  16:   {sieve:3200, density:2000, wash:2000, needle:1000},
  20:   {sieve:4000, density:2000, wash:6000, needle:2000},
  25:   {sieve:5000, density:2000, wash:6000, needle:3000},
  31.5: {sieve:6300, density:3000, wash:10000, needle:5000},
  40:   {sieve:8000, density:4000, wash:10000, needle:10000},
  63:   {sieve:12600,density:6000, wash:20000, needle:10000},
  80:   {sieve:16000,density:6000, wash:20000, needle:10000},
};

export const specimenMassKeys = ['sieve','density','mud','clay','needle'];
// Per-specimen training allowances in grams. The wash ranges retain the
// supplied record's larger per-specimen weights, using the shared table as a base.
const allowanceBySize = {
  10:   [[50,240],[50,150],[50,250],[100,330],[50,250]],
  16:   [[50,340],[150,250],[250,520],[350,650],[50,450]],
  20:   [[50,440],[250,350],[0,100],[0,150],[50,450]],
  25:   [[350,700],[350,550],[100,350],[150,400],[200,600]],
  31.5: [[100,600],[50,250],[0,300],[100,400],[150,850]],
  40:   [[100,700],[50,250],[300,750],[400,900],[100,800]],
};

export const nominalMaximum = grade => Number(grade.split('～')[1]);
const sortedSizes = table => Object.keys(table).map(Number).sort((a,b) => a-b);
export const specimenMinimumSizes = sortedSizes(minimumMassesBySize);
export const specimenMassSizes = sortedSizes(allowanceBySize);

export function specimenMinimum(key, maximum) {
  return minimumMassesBySize[maximum][key === 'mud' || key === 'clay' ? 'wash' : key];
}

export function specimenMassRange(key, maximum) {
  const minimum = specimenMinimum(key, maximum);
  return allowanceBySize[maximum][specimenMassKeys.indexOf(key)].map(allowance => minimum + allowance);
}

export function defaultTargets(grade) {
  return {sieve: sieveTargets(grade), density:2690, mud:.6, clay:.2, crush:5.9, needle:7};
}

export function generate(state, targets, selected, random = Math.random) {
  const next = structuredClone(state);
  next.timing = structuredClone(state.timing ?? (({density, mud, clay}) => ({density, mud, clay}))(defaultTiming()));
  const grade = state.meta.grade;
  const maximum = nominalMaximum(grade);
  const vary = (lo, hi) => lo + (hi-lo)*random();
  const roundedMass = (key, decimals = 0) => q(vary(...specimenMassRange(key, maximum)), decimals);
  const validateTarget = (key, value, lower, upper) => {
    if (!Number.isFinite(value) || value < lower || value > upper || roundedResult(key,value) !== value) {
      throw Error(`${labels[key]}目标须在 ${lower}～${upper} ${units[key]}内，并符合结果位数`);
    }
  };

  for (const key of selected) {
    if (key === 'sieve') {
      const desired = targets.sieve.map(n);
      const profile = grades[grade];
      if (desired.length !== profile.length || desired.some((x,i) => !Number.isInteger(x) || x<0 || x>100 || (i>0 && x<desired[i-1]))) {
        throw Error('累计筛余目标须为 0～100 的整数，并随筛孔变小保持不减');
      }
      for (let attempt = 0; attempt < 100; attempt++) {
        const mass = [roundedMass(key),roundedMass(key)];
        const cap = attempt < 75 ? 2.35 : attempt < 95 ? 1 : 0;
        const curves = sieveCurves(desired, profile.map(([,lo,hi]) => [lo,hi]), random, .9, cap);
        const columns = mass.map((before, g) => {
          const loss = Math.min(4, Math.floor(before * .0004), Math.floor(vary(0,5)));
          let previous = 0;
          const rows = curves[g].map((value) => {
            const cumulative = Math.min(before-loss, Math.round(before * value / 100));
            const retained = cumulative - previous;
            previous = cumulative;
            return retained;
          });
          return rows.concat(before-loss-previous);
        });
        next.sieve = {mass,rows:columns[0].map((value,i) => [value,columns[1][i]])};
        const result = calculate(next).sieve;
        const [first, second] = result.groups.map(g => g.rows.slice(0,-1).map(row => row.cumulative));
        if (result.meanCum.every((x,i) => x===desired[i]) && sievePairWithinLimit(first, second)) break;
      }
      continue;
    }

    const target = n(targets[key]);
    if (key === 'density') {
      validateTarget(key,target,1500,4000);
      const delta = random() < .7 ? 10 : 0;
      next.timing.density = {soak: randomDensitySoakDuration(random), dry: randomDryDuration(random)};
      next.density = [-delta,delta].map(offset => {
        const dry = roundedMass(key,1);
        const basket = q(vary(399.8,400.2),1);
        const full = q(basket + dry * (1 - 1 / ((target+offset)/1000 + sampleCoefficient)),1);
        return {dry,full,basket,t1:23,t2:23,alpha:sampleCoefficient,checks:dryingReadings(dry,1)};
      });
    } else if (key === 'needle') {
      validateTarget(key,target,0,100);
      const floor = TRAINING_CONSTRAINTS.needleNonzeroMin;
      const mass = Math.max(roundedMass(key), target > 0 ? Math.ceil(floor * 100 / target) : 0);
      const total = Math.round(mass*target/100);
      const eligible = bins.map((_,i) => i).filter(i => needleBinActive(grade,i));
      const pairMinimum = 2 * floor + 1;
      const count = total > 0 ? Math.min(eligible.length, Math.max(1, Math.floor(total / pairMinimum))) : 0;
      const rows = bins.map(() => ({needle:0,flake:0}));
      if (count) {
        const weights = Array.from({length:count},(_,rank) => (count-rank)*vary(.9,1.1));
        const masses = descendingMasses(total,weights,Math.min(total,pairMinimum));
        eligible.slice(0,count).forEach((i,rank) => {
          const combined = masses[rank];
          const needle = combined < pairMinimum ? (i < 2 ? 0 : combined) : Math.max(floor, Math.min(combined - floor, Math.round(combined * (i < 2 ? vary(.37,.47) : vary(.56,.68)))));
          rows[i] = {needle,flake:combined-needle};
        });
      }
      next.needle = {mass, rows};
    } else {
      validateTarget(key,target,0,key === 'crush' ? maximumCrushTarget : 100);
      if (key === 'mud') next.timing.mud = {soak: randomMudSoakDuration(random), dry: randomDryDuration(random)};
      if (key === 'clay') next.timing.clay = {soak: randomClaySoakDuration(random), dry: randomDryDuration(random)};
      const step = key === 'crush' ? q(vary(.15,.6),1) : .1;
      const room = Math.min(target, (key === 'crush' ? maximumCrushTarget : 100)-target);
      const delta = Math.min(step,room);
      const offsets = key === 'crush' ? [-delta,0,delta] : [-delta,delta];
      const start = Math.floor(random() * offsets.length);
      next[key] = offsets.map((_, i) => {
        const offset = offsets[(i+start)%offsets.length];
        const mass = key === 'crush' ? (random() < .08 ? 2999 : 3000) : roundedMass(key);
        const idealLoss = mass * (target + offset) / 100;
        // For mud, round towards the target on both sides so integer-gram
        // quantization cannot push a 0.2 percentage-point pair over the limit.
        const roundLoss = key === 'mud' && offset !== 0 ? (offset > 0 ? Math.floor : Math.ceil) : Math.round;
        const loss = roundLoss(idealLoss);
        const after = mass - (key === 'crush' ? Math.min(loss,Math.floor(mass * maximumCrushTarget / 100)) : loss);
        if (key === 'clay') return {before:mass+Math.floor(vary(5,31)),retained:mass,after,checks:dryingReadings(after,0,mass)};
        return key === 'mud' ? {before:mass,after,checks:dryingReadings(after,0,mass)} : {before:mass,after};
      });
    }
  }

  const verified = calculate(next);
  for (const key of selected) {
    const match = key === 'sieve'
      ? verified.sieve.meanCum.every((result,i) => result === n(targets.sieve[i]))
      : verified[key].value === n(targets[key]);
    if (!match || verified[key].issues.length) throw Error(`${labels[key]}在当前规格下未能生成该目标，请重试或调整目标`);
  }
  return next;
}
