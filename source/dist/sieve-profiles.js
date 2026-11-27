// Default training sieve sets from JTG/T 3650—2020 Table 6.4.3.
export const SIEVE_PROFILES={
  "5～16": {
    "classification": "连续粒级",
    "nominalMaximumSizeMm": 16,
    "topCheckSieveMm": 19,
    "smallestJudgmentSieveMm": 2.36,
    "defaultSelectedSievesDescending": [
      19,
      16,
      9.5,
      4.75,
      2.36,
      "底"
    ],
    "cumulativeRetainedPercentLimits": {
      "19": [
        0,
        0
      ],
      "16": [
        0,
        10
      ],
      "9.5": [
        30,
        60
      ],
      "4.75": [
        85,
        100
      ],
      "2.36": [
        95,
        100
      ]
    },
    "passingPercentLimitsEquivalent": {
      "19": [
        100,
        100
      ],
      "16": [
        90,
        100
      ],
      "9.5": [
        40,
        70
      ],
      "4.75": [
        0,
        15
      ],
      "2.36": [
        0,
        5
      ]
    },
    "sieveMinimumMassPerSpecimenG": 1500,
    "examplesOfOptionalUnboundedSievesMm": [
      13.2
    ]
  },
  "5～20": {
    "classification": "连续粒级",
    "nominalMaximumSizeMm": 19,
    "topCheckSieveMm": 26.5,
    "smallestJudgmentSieveMm": 2.36,
    "defaultSelectedSievesDescending": [
      26.5,
      19,
      9.5,
      4.75,
      2.36,
      "底"
    ],
    "cumulativeRetainedPercentLimits": {
      "26.5": [
        0,
        0
      ],
      "19": [
        0,
        10
      ],
      "9.5": [
        40,
        80
      ],
      "4.75": [
        90,
        100
      ],
      "2.36": [
        95,
        100
      ]
    },
    "passingPercentLimitsEquivalent": {
      "26.5": [
        100,
        100
      ],
      "19": [
        90,
        100
      ],
      "9.5": [
        20,
        60
      ],
      "4.75": [
        0,
        10
      ],
      "2.36": [
        0,
        5
      ]
    },
    "sieveMinimumMassPerSpecimenG": 2000,
    "examplesOfOptionalUnboundedSievesMm": [
      16,
      13.2
    ]
  },
  "5～25": {
    "classification": "连续粒级",
    "nominalMaximumSizeMm": 26.5,
    "topCheckSieveMm": 31.5,
    "smallestJudgmentSieveMm": 2.36,
    "defaultSelectedSievesDescending": [
      31.5,
      26.5,
      16,
      4.75,
      2.36,
      "底"
    ],
    "cumulativeRetainedPercentLimits": {
      "31.5": [
        0,
        0
      ],
      "26.5": [
        0,
        5
      ],
      "16": [
        30,
        70
      ],
      "4.75": [
        90,
        100
      ],
      "2.36": [
        95,
        100
      ]
    },
    "passingPercentLimitsEquivalent": {
      "31.5": [
        100,
        100
      ],
      "26.5": [
        95,
        100
      ],
      "16": [
        30,
        70
      ],
      "4.75": [
        0,
        10
      ],
      "2.36": [
        0,
        5
      ]
    },
    "sieveMinimumMassPerSpecimenG": 4000,
    "examplesOfOptionalUnboundedSievesMm": [
      19,
      13.2,
      9.5
    ]
  },
  "5～31.5": {
    "classification": "连续粒级",
    "nominalMaximumSizeMm": 31.5,
    "topCheckSieveMm": 37.5,
    "smallestJudgmentSieveMm": 2.36,
    "defaultSelectedSievesDescending": [
      37.5,
      31.5,
      19,
      9.5,
      4.75,
      2.36,
      "底"
    ],
    "cumulativeRetainedPercentLimits": {
      "37.5": [
        0,
        0
      ],
      "31.5": [
        0,
        5
      ],
      "19": [
        15,
        45
      ],
      "9.5": [
        70,
        90
      ],
      "4.75": [
        90,
        100
      ],
      "2.36": [
        95,
        100
      ]
    },
    "passingPercentLimitsEquivalent": {
      "37.5": [
        100,
        100
      ],
      "31.5": [
        95,
        100
      ],
      "19": [
        55,
        85
      ],
      "9.5": [
        10,
        30
      ],
      "4.75": [
        0,
        10
      ],
      "2.36": [
        0,
        5
      ]
    },
    "sieveMinimumMassPerSpecimenG": 5000,
    "examplesOfOptionalUnboundedSievesMm": [
      26.5,
      16,
      13.2
    ],
    "userPdfSample": "用户PDF第1页采用37.5、31.5、19、9.5、4.75、2.36、底，恰与推荐默认选择一致；它并未把26.5和16列作必填。"
  },
  "5～40": {
    "classification": "连续粒级",
    "nominalMaximumSizeMm": 37.5,
    "topCheckSieveMm": 53,
    "smallestJudgmentSieveMm": 4.75,
    "defaultSelectedSievesDescending": [
      53,
      37.5,
      19,
      9.5,
      4.75,
      "底"
    ],
    "cumulativeRetainedPercentLimits": {
      "53": [
        0,
        0
      ],
      "37.5": [
        0,
        5
      ],
      "19": [
        30,
        65
      ],
      "9.5": [
        70,
        90
      ],
      "4.75": [
        95,
        100
      ]
    },
    "passingPercentLimitsEquivalent": {
      "53": [
        100,
        100
      ],
      "37.5": [
        95,
        100
      ],
      "19": [
        35,
        70
      ],
      "9.5": [
        10,
        30
      ],
      "4.75": [
        0,
        5
      ]
    },
    "sieveMinimumMassPerSpecimenG": 6500,
    "examplesOfOptionalUnboundedSievesMm": [
      31.5,
      26.5,
      16,
      13.2,
      2.36
    ],
    "note": "2.36mm在本行无判定限值，不应强制采用5~31.5的95~100%要求；5~40表示公称37.5档，不能错用53mm档11000g最小质量。"
  },
  "16～31.5": {
    "classification": "单粒粒级",
    "nominalMaximumSizeMm": 31.5,
    "topCheckSieveMm": 37.5,
    "smallestJudgmentSieveMm": 4.75,
    "defaultSelectedSievesDescending": [
      37.5,
      31.5,
      16,
      4.75,
      "底"
    ],
    "cumulativeRetainedPercentLimits": {
      "37.5": [
        0,
        0
      ],
      "31.5": [
        0,
        10
      ],
      "16": [
        85,
        100
      ],
      "4.75": [
        95,
        100
      ]
    },
    "passingPercentLimitsEquivalent": {
      "37.5": [
        100,
        100
      ],
      "31.5": [
        90,
        100
      ],
      "16": [
        0,
        15
      ],
      "4.75": [
        0,
        5
      ]
    },
    "sieveMinimumMassPerSpecimenG": 5000,
    "examplesOfOptionalUnboundedSievesMm": [
      26.5,
      19,
      13.2,
      9.5,
      2.36
    ],
    "note": "4.75mm是本表该单粒级的明确下限检查筛（累计95~100），虽名称下限16mm，也不能只保留16筛而删除4.75筛。"
  }
};
export const MAX_TO_GRADE={16:'5～16',19:'5～20',26.5:'5～25',31.5:'5～31.5',37.5:'5～40'};
export const LEGACY_SIEVES=[37.5,31.5,26.5,19,16,9.5,4.75,2.36,'底'];
export const GRADES=Object.fromEntries(Object.entries(SIEVE_PROFILES).map(([k,v])=>[k,v.cumulativeRetainedPercentLimits]));
export function sieveProfile(meta){const named=SIEVE_PROFILES[meta.grade];return named&&named.nominalMaximumSizeMm===Number(meta.max)?named:SIEVE_PROFILES[MAX_TO_GRADE[meta.max]]}
export function sieveSizes(s){return s.sieve.sizes??LEGACY_SIEVES}
export function defaultSieveTargets(meta){const p=sieveProfile(meta);return {passing:p.defaultSelectedSievesDescending.slice(0,-1).map(z=>{const [a,b]=p.passingPercentLimitsEquivalent[z];return Math.round((a+b)*5)/10}),allowOutOfRange:false}}
export function resetSieveForProfile(s){const sizes=[...sieveProfile(s.meta).defaultSelectedSievesDescending];s.sieve={sizes,m:['',''],rows:sizes.map(()=>['',''])}}
export function upgradeSieveRecord(s){
 const p=sieveProfile(s.meta);s.meta.grade=MAX_TO_GRADE[s.meta.max]&&SIEVE_PROFILES[s.meta.grade]?.nominalMaximumSizeMm!==Number(s.meta.max)?MAX_TO_GRADE[s.meta.max]:s.meta.grade;
 if(s.sieve.sizes)return s;
 const original=structuredClone(s.sieve),sizes=[...p.defaultSelectedSievesDescending];s.sieveBackup={meta:{max:s.meta.max,grade:s.meta.grade},sieve:{...original,sizes:[...LEGACY_SIEVES]}};
 // Only zero-mass omitted rows may be removed automatically. Never discard a nonzero weighing.
 const removable=LEGACY_SIEVES.every((z,i)=>sizes.includes(z)||original.rows[i].every(v=>v===0));
 const known=sizes.every(z=>LEGACY_SIEVES.includes(z));
 if(known&&removable){s.sieve={...original,sizes,rows:sizes.map(z=>original.rows[LEGACY_SIEVES.indexOf(z)])}}
 else {resetSieveForProfile(s);s.sieveMigrationNote='旧筛组已备份；新筛组含新增筛孔或旧筛孔有称量值，请重新填写或生成筛分。'}
 return s;
}
