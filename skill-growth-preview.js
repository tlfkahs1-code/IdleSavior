/* Pure one-point preview. Uses the same stat, skill and equipment formulas as combat. */
(function(root){
'use strict';
const Tree=typeof module!=='undefined'?require('./skill-tree-data.js'):root.SkillTree,R=typeof module!=='undefined'?require('./loot-rules.js'):root.LootRules,C=typeof module!=='undefined'?require('./combat-effects.js'):root.ItemCombat;
const School=typeof module!=='undefined'?require('./school-system.js'):root.School;
function preview(hero,node,E){
 E=E||(typeof module!=='undefined'?require('./engine.js'):root.IdleEngine);
 if(!hero||!node)return [];
 const after={...hero,skillRanks:{...Tree.ranks(hero),[node.id]:Math.min(node.maxRank,(hero.skillRanks?.[node.id]||0)+1)}};
 School?.inherit(hero,after);
 if(node.kind==='passive'){
  if(node.branch==='guard')return [{label:'최대 체력',before:E.stats(hero).hp,after:E.stats(after).hp,unit:''}];
  if(node.effectPerRank.attackPct)return [{label:'공격력',before:E.stats(hero).attack,after:E.stats(after).attack,unit:''}];
  return [{label:'평균 시전 간격',before:C.profile(hero,E).stats.skillCooldown,after:C.profile(after,E).stats.skillCooldown,unit:'초'}];
 }
 const source=E.skillDefs[hero.job];if(hero.level<node.level)return [];
 const cursor=source.spells?source.spells.slice(0,node.skillIndex).filter(s=>s.level<=hero.level).length:0;
 const beforeUnit={...hero,skillCursor:cursor},afterUnit={...after,skillCursor:cursor};School?.inherit(hero,beforeUnit);School?.inherit(after,afterUnit);
 const before=R.skillBonus(hero,E.skill(beforeUnit)),next=R.skillBonus(after,E.skill(afterUnit));
 const stats=E.stats(hero),rows=[];
 function row(label,key,unit,convert=v=>v){if(before[key]>0)rows.push({label,before:convert(before[key]),after:convert(next[key]),unit});}
 row('스킬 피해 계수','multiplier','배');
 row('치유량','healing','',v=>Math.round(stats.attack*v*(1+(hero.itemEffects?.stats?.healing_power||0)/100)));
 row('보호막 · 대상 최대 체력','shield','%',v=>v*(1+(hero.itemEffects?.stats?.barrier_power||0)/100)*100);
 row('공격 축복','attackBuff','%',v=>v*100);row('적 공격 감소','curse','%',v=>v*100);
 row('피해 흡수','drain','%',v=>v*100);row('부활 체력','revive','%',v=>v*100);row('속박 시간','bindSeconds','초');
 return rows;
}
const api={preview};if(typeof module!=='undefined')module.exports=api;else root.SkillGrowth=api;
})(globalThis);
