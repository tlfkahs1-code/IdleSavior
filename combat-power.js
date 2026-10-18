/* Shared estimate for this game's combat rules. It is not a Diablo II rating. */
(function(root){
'use strict';
const R=typeof module!=='undefined'?require('./loot-rules.js'):root.LootRules;
const C=typeof module!=='undefined'?require('./combat-effects.js'):root.ItemCombat;
const StatGrowth=typeof module!=='undefined'?require('./stat-growth.js'):root.StatGrowth;
const School=typeof module!=='undefined'?require('./school-system.js'):root.School;
const elements=['fire','cold','lightning','poison','holy','dark','arcane'];
const method='combat-power-v1';
const assumptions={enemyResistance:25,enemyCount:3,incomingPeriod:3.5,sustainSeconds:8};
const cap=R.clamp;
function learnedSkills(h,E){
 const source=E.skillDefs[h.job];if(!source)return [];
 const base=source.spells?source.spells.filter(s=>h.level>=s.level).map((s,i)=>E.skill(School?School.inherit(h,{...h,skillCursor:i}):{...h,skillCursor:i})): [E.skill(h)];
 return base.map(sk=>R.skillBonus(h,sk));
}
function calculate(h,E){
 E=E||(typeof module!=='undefined'?require('./engine.js'):root.IdleEngine);
 const combat=C.profile(h,E),a=h.itemEffects?.stats||{},base=E.stats(h),skills=learnedSkills(h,E),s=combat.stats;
const interval=s.skillCooldown,castRate=1/interval,perSkill=castRate/Math.max(1,skills.length),crit=1+s.criticalChance/100*(s.criticalMultiplier-1);
 const targetMultiplier=[0,a.elite_damage||0,a.boss_damage||0].reduce((n,v,i)=>n+[.5,.25,.25][i]*((1-.3)*(1+cap(v,0,200)/100)+.3*(1+cap(v+(a.execute_damage||0),0,200)/100)),0);
 const damage=(n,element)=>C.amount(h,n,element)*(1-cap(assumptions.enemyResistance-cap(a[element+'_penetration'],0,50),0,75)/100)*targetMultiplier;
 const swings=1+s.attackSpeed/100;
 let basic=damage(base.attack*(1+cap(a.basic_attack_damage,0,200)/100),'physical');
 for(const element of elements)basic+=damage(base.attack*cap(a[element+'_infusion'],0,100)/100,element);
 let basicDps=basic*swings*crit,skillDps=0,dotDps=0,healing=0,shielding=0,drain=0,buff=0,control=0;
 const skillDetails=skills.map(sk=>{
  const element=R.element(h,sk),assassin=sk.kind==='assassin'&&sk.rank===4?1.12:1;
  const dealt=damage(Math.round(base.attack*sk.multiplier)*assassin*(1+cap((a.skill_damage||0)+(sk.aoe?a.area_damage||0:0),0,200)/100),element)*crit;
  skillDps+=dealt*perSkill;
  healing+=Math.min(base.hp,Math.round(base.attack*(sk.healing||0)*(1+(a.healing_power||0)/100)*(1+StatGrowth.effects(h).wis)))*perSkill;
  shielding+=Math.round(base.hp*(sk.shield||0)*(1+(a.barrier_power||0)/100)*(1+StatGrowth.effects(h).wis))*perSkill;
  drain+=dealt*(sk.drain||0)*perSkill;
  buff+=(sk.attackBuff||0)*Math.min(1,(sk.buffSeconds||0)*perSkill);
  control+=(sk.curse||0)*Math.min(1,4*perSkill)+(sk.bindSeconds||0)*perSkill/assumptions.enemyCount;
  if(sk.tags.includes('poison_blade'))dotDps+=damage(base.attack*.2,'poison')*Math.min(1,3*perSkill);
  return {id:sk.skillId,name:sk.name,element,bonusLevels:sk.bonusLevels,multiplier:sk.multiplier,healing:sk.healing,shield:sk.shield,damage:Math.round(dealt),castsPerSecond:perSkill,tags:[...sk.tags]};
 });
 // Sample the actual incoming function's dodge/block branches, using fresh local
 // battle objects so evaluation never changes hero combat charges or cooldowns.
 const reference=E.stats({id:h.id,job:h.job,tier:h.tier,level:h.level,statGrowth:h.statGrowth?{...h.statGrowth,allocation:StatGrowth.empty()}:undefined}),raw=Math.max(20,reference.hp*.2);
 const evasion=s.evasion/100,block=s.block/100;
 const incomingHero={...h,itemEffects:{stats:{...a},procs:[]}};
 School?.inherit(h,incomingHero);
 const taken=(element,kind)=>{
  const b={partyHp:[base.hp],partyShield:[0],itemEvents:[],enemies:[]};let cursor=0;
  const rng=()=>kind==='evade'?0:kind==='block'&&cursor++>0?0:1;
  // Without an evasion roll the first RNG call is already the block roll.
  const random=kind==='block'&&evasion===0?()=>0:rng;
  return C.incoming({combatTime:0},b,incomingHero,0,[incomingHero],E,raw*(h.job==='grandmaster'?.4:1),element,random).damage;
 };
 const mix=['physical',...elements].reduce((n,element,i)=>{
  const expected=(1-evasion)*((1-block)*taken(element,'normal')+block*taken(element,'block'));
  return n+(i===0?.5:.5/elements.length)*expected/raw;
 },0);
 const incomingRate=1/assumptions.incomingPeriod;
 const initialDps=basicDps+skillDps+dotDps,killRate=Math.min(1,initialDps/Math.max(1,reference.hp*2));
 let procDps=0,procHeal=0,procShield=0,expose=0,weaken=0;
 const procDetails=(h.itemEffects?.procs||[]).map(p=>{
  const t=p.trigger,e=p.effect,matching=skills.filter(sk=>!t.skill_id||sk.tags.includes(t.skill_id));
  const active=!t.skill_id||matching.length>0,matchingRate=matching.length*perSkill;
  // C.hit fires skill-hit triggers whenever that tick's direct attack hits;
  // a healing skill still accompanies a basic attack on the same tick.
  const events={on_battle_start:killRate/assumptions.enemyCount,on_direct_attack_hit:1,on_critical_hit:s.criticalChance/100,on_skill_cast:matchingRate,on_skill_hit:matchingRate,on_enemy_killed:killRate,on_poisoned_enemy_killed:skills.some(sk=>sk.tags.includes('poison_blade'))?killRate:0,on_damage_taken:incomingRate*(1-evasion),on_block:incomingRate*(1-evasion)*block,on_evade:incomingRate*evasion};
  const chance=cap(t.chance_percent??p.value,0,100)/100,eventRate=active?(events[t.event]||0)*chance:0;
  const rate=eventRate>0?1/(1/eventRate+Math.max(0,(t.internal_cooldown_seconds||1)-1)):0;
  const duration=e.duration_seconds||4,uptime=Math.min(1,rate*duration),targets=e.action==='extra_projectiles'?Math.max(1,e.count||1):Math.min(assumptions.enemyCount,e.targets||e.jump_count||(/area/.test(e.action)?5:1));
  if(['barrier','ally_barrier'].includes(e.action))procShield+=Math.min(base.hp*(e.amount??e.max_health_percent)/100*(1+(a.barrier_power||0)/100),raw*mix*incomingRate*duration)*rate;
  else if(['heal','party_heal'].includes(e.action))procHeal+=Math.min(base.hp,base.hp*e.amount/100*(1+cap(a.healing_power,0,200)/100))*rate;
  else if(e.action==='attack_buff')buff+=cap(e.amount,0,50)/100*uptime;
  else if(e.action==='expose')expose+=cap(e.amount,0,30)/100*uptime*targets/assumptions.enemyCount;
  else if(e.action==='weaken')weaken+=cap(e.amount,0,30)/100*uptime*targets/assumptions.enemyCount;
  else {
   const power=damage(base.attack*(e.power_percent??e.amount??e.each_damage_percent??100)/100,e.element||'physical');
   procDps+=power*targets*(e.action==='damage_over_time'?Math.min(1,(e.duration_seconds||1)*rate):rate);
   if(e.freeze_seconds)control+=e.freeze_seconds*rate*targets/assumptions.enemyCount*.75;
   if(e.slow_pct)control+=cap(e.slow_pct,0,70)/100*Math.min(1,rate*(e.slow_seconds||2))*targets/assumptions.enemyCount;
  }
  return {id:p.id,name:p.name,active,expectedPerSecond:rate,condition:t.skill_id||t.event};
 });
 buff=cap(buff,0,.5);const offensive=(basicDps+skillDps)*(1+buff)+dotDps+procDps;
 const thorns=damage(base.attack*cap(a.thorns,0,200)/100,'physical')*incomingRate*(1-evasion);
 const dps=Math.max(1,(offensive+thorns)*(1+cap(expose,0,.3)));
 const mitigation=Math.max(.02,mix*(1-cap(control+weaken,0,.6))),effectiveHp=base.hp/mitigation;
 const directDps=(basicDps+skillDps)*(1+buff)*(1+cap(expose,0,.3));
 const sustainPerSecond=Math.min(base.hp,base.hp*(s.regeneration/100+(h.job==='grandmaster'?.08:0))+healing+shielding+drain+procHeal+procShield+directDps*s.lifeSteal/100+Math.min(a.life_on_hit||0,base.hp*.03)+Math.min(a.life_on_kill||0,base.hp*.1)*killRate+Math.min(a.heal_on_block||0,base.hp*.05)*incomingRate*(1-evasion)*block);
 const survival=effectiveHp+sustainPerSecond*assumptions.sustainSeconds/mitigation;
 return {total:Math.round(10*Math.sqrt(dps*survival)),dps:Math.round(dps*100)/100,effectiveHp:Math.round(effectiveHp),sustainPerSecond:Math.round(sustainPerSecond*100)/100,stats:{attack:base.attack,hp:base.hp,...s,skillCooldown:interval,castSpeed:cap(a.cast_speed,0,100)},skills:skillDetails,procs:procDetails,sets:combat.sets,method,assumptions:{...assumptions}};
}
const caches=new WeakMap();
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
function profile(h,E){
 E=E||(typeof module!=='undefined'?require('./engine.js'):root.IdleEngine);
 let cache=caches.get(E);if(!cache){cache=new Map();caches.set(E,cache);}
 // Polling replaces hero objects and changes combat charges every second. Only
 // inputs that alter lasting combat strength belong in the bounded cache key.
 const key=JSON.stringify([h.job,h.tier,h.level,h.equipment||null,h.flatAttack||0,h.flatHp||0,h.attackPct||0,h.hpPct||0,h.life||0,h.bonuses||{},h.itemEffects||{},h.sets||[],h.skillRanks||{},h.statGrowth||null,School?.heroFingerprint(h)||null]);
 let result=cache.get(key);if(!result){result=freeze(calculate(h,E));if(cache.size>=256)cache.delete(cache.keys().next().value);cache.set(key,result);}return result;
}
const api={profile,score:(h,E)=>profile(h,E).total,learnedSkills,method,assumptions};
root.CombatPower=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
