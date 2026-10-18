/* Server combat tuning is explicit and can be audited independently of artwork. */
(function(root){
'use strict';
const rules={bossAttackSeconds:3,normalAttackSeconds:1};
function period(enemy){return enemy.attackPeriod??(enemy.boss?rules.bossAttackSeconds:rules.normalAttackSeconds);}
// Snap floating-point noise at integer boundaries; preserve meaningful fractions.
function cooldownSeconds(value){const n=Math.max(1,Number(value)||1),whole=Math.round(n);return Math.abs(n-whole)<1e-9?whole:n;}
function attackBuff(b,heroId,time){
 let sources=b.attackBuffSources?.[heroId];const old=b.attackBuffs?.[heroId];
 if(!sources){if(!old)return undefined;b.attackBuffSources??={};sources=b.attackBuffSources[heroId]={};if(old.until>time&&old.power>0)sources.legacy={power:old.power,until:old.until};}
 for(const [source,effect]of Object.entries(sources))if(effect.until<=time)delete sources[source];
 let power=0,until=0;for(const effect of Object.values(sources)){if(effect.power>power){power=effect.power;until=effect.until;}else if(effect.power===power)until=Math.max(until,effect.until);}
 if(!power){if(b.attackBuffs)delete b.attackBuffs[heroId];return undefined;}
 b.attackBuffs??={};return b.attackBuffs[heroId]={power,until};
}
function addAttackBuff(b,heroId,source,power,duration,time){
 attackBuff(b,heroId,time);b.attackBuffSources??={};b.attackBuffSources[heroId]??={};
 // A weaker cast from the same source has its own expiry. Only a recast of
 // that exact strength refreshes its duration; it cannot borrow a stronger one.
 b.attackBuffSources[heroId][source+':'+power]={source,power,until:time+duration};
 return attackBuff(b,heroId,time);
}
const api={...rules,period,cooldownSeconds,attackBuff,addAttackBuff};root.CombatRules=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
