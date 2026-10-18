/* Shared presentation and server primary-stat rule; never mutates an item. */
(function(root){'use strict';
function value(base,level=0){let n=Number(base)||0;const step=Math.max(0,Math.min(10,Math.trunc(Number(level)||0)));for(let i=1;i<=step;i++)n=i<=4?n*1.5:i<=8?n*2:n*10;return n;}
function secondary(base,level=0){let n=Number(base)||0;for(let i=1;i<=Math.max(0,Math.min(9,Math.trunc(Number(level)||0)));i++)n*=i<=4?1.2:i<=7?1.5:2;return n;}
function primary(def,level=0){return {attack:value(def?.attack,level),hp:secondary(def?.hp,level)};}
function options(o,level=0,definitions={}){const result={...o};for(const key of ['attack','hp','find','crit','life'])if(typeof o?.[key]==='number')result[key]=(key==='attack'?value:secondary)(o[key],level);result.affixes=(o?.affixes||[]).map(a=>{const d=definitions[a.id];return {...a,value:d&&['proc','signature'].includes(d.category)?a.value:(['attack_pct','attack_flat'].includes(a.id)?value:secondary)(a.value,level)};});return result;}
const api={value,secondary,primary,options,max:10};root.EnhancementRules=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
