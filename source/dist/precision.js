import {finite,roundEven,MASS_DECIMALS} from './calc.js?v=5';
export {MASS_DECIMALS};
export const RESULT_DECIMALS={density:3,mud:1,clay:1,crush:0,needle:1};
export function inputDecimals(path){if(path.endsWith('.interval'))return 1;if(/\.t[12]$/.test(path))return 0;return MASS_DECIMALS[path.split('.')[0]]??0}
export function formatNumber(value,decimals=1){return finite(value)?roundEven(Number(value),decimals).toFixed(decimals):'—'}
export function formatInput(value,path){if(!finite(value))return '';const n=inputDecimals(path);return roundEven(Number(value),n)===Number(value)?formatNumber(value,n):String(value)}
