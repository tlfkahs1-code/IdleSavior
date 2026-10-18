(function(root){
'use strict';
const R=typeof module!=='undefined'?require('./loot-rules.js'):root.LootRules,Rules=typeof module!=='undefined'?require('./combat-rules.js'):root.CombatRules;
const StatGrowth=typeof module!=='undefined'?require('./stat-growth.js'):root.StatGrowth;
const School=typeof module!=='undefined'?require('./school-system.js'):root.School;
const stat=(h,k)=>h.itemEffects?.stats?.[k]||0,cap=R.clamp;
const elements=['fire','cold','lightning','poison','holy','dark','arcane'];
function amount(h,n,element){return Math.max(0,Math.round(n*StatGrowth.damageFactor(h,element)*(1+cap(stat(h,element+'_damage'),0,300)/100)));}
function damage(enemy,n){const actual=Math.max(0,Math.min(enemy.hp,Math.round(n)));enemy.hp-=actual;return actual;}
function record(b,kind,h,details){b.itemEvents.push({kind,heroId:h?.id,phase:b.itemPhase||'hero',...details});}
function resistance(h,enemy,element){return cap((enemy.resistances?.[element]||0)-cap(stat(h,element+'_penetration'),0,50),0,75)/100;}
function targetMultiplier(s,h,enemy){return (1+cap((enemy.boss?stat(h,'boss_damage'):enemy.elite?stat(h,'elite_damage'):0)+(enemy.hp/Math.max(1,enemy.max)<=.3?stat(h,'execute_damage'):0),0,200)/100)*(1+(enemy.exposedUntil>s.combatTime?enemy.exposedPercent||0:0));}
function dealt(s,h,enemy,n,element){return damage(enemy,n*(1-resistance(h,enemy,element))*targetMultiplier(s,h,enemy));}
function restore(b,h,i,E,value,name){const healed=Math.max(0,Math.min(E.stats(h).hp-b.partyHp[i],Math.round(value)));if(healed>0){b.partyHp[i]+=healed;record(b,'heal',h,{amount:healed,name});}return healed;}
function barrier(b,h,i,health,percent,seconds,time){b.itemShields??=[];const value=Math.round(health*percent/100*(1+stat(h,'barrier_power')/100));if(!b.itemShields[i]||value>b.itemShields[i].amount)b.itemShields[i]={amount:value,until:time+seconds};record(b,'barrier',h,{amount:value,duration:seconds});}
function trigger(s,b,h,proc,active,i,E,rng){
 const t=proc.trigger,e=proc.effect,group=t.cooldown_group||proc.id;h.procCooldowns??={};if((h.procCooldowns[group]||0)>s.combatTime)return;
 if(rng()>=cap(t.chance_percent??proc.value,0,100)/100)return;h.procCooldowns[group]=s.combatTime+(t.internal_cooldown_seconds||1);
 if(e.action==='barrier'||e.action==='ally_barrier'){
  const indices=e.action==='ally_barrier'?active.map((_,j)=>j):[i];for(const j of indices)if(b.partyHp[j]>0)barrier(b,active[j],j,E.stats(active[j]).hp,e.amount??e.max_health_percent,e.duration_seconds||4,s.combatTime);return;
 }
 if(e.action==='heal'||e.action==='party_heal'){for(const j of e.action==='party_heal'?active.map((_,j)=>j):[i])if(b.partyHp[j]>0)restore(b,active[j],j,E,E.stats(active[j]).hp*e.amount/100*(1+cap(stat(h,'healing_power'),0,200)/100),proc.name);return;}
 if(e.action==='attack_buff'){for(const unit of active)Rules.addAttackBuff(b,unit.id,'proc:'+h.id+':'+proc.id,cap(e.amount,0,50)/100,e.duration_seconds||4,s.combatTime);record(b,'buff',h,{name:proc.name,amount:e.amount,duration:e.duration_seconds||4});return;}
 if(e.action==='delayed_area_damage'){b.delayedEffects??=[];b.delayedEffects.push({time:s.combatTime+e.delay_seconds,heroId:h.id,proc:{...proc,effect:{...e,action:'area_damage'}}});return;}
 applyEffect(s,b,h,proc,E);
}
function applyEffect(s,b,h,proc,E){
 const e=proc.effect,alive=b.enemies.filter(x=>x.hp>0),targets=e.action==='extra_projectiles'&&alive.length?Array.from({length:Math.max(1,e.count)},(_,i)=>alive[i%alive.length]):alive.slice(0,e.targets||e.jump_count||(/area/.test(e.action)?5:1)),power=E.stats(h).attack;
 const n=amount(h,power*(e.power_percent??e.amount??e.each_damage_percent??100)/100,e.element||'physical'),hits=[];
 for(const enemy of targets){
  if(e.action==='damage_over_time'){enemy.dots??={};enemy.dots[proc.trigger.cooldown_group||proc.id]={damage:n,remaining:e.duration_seconds,element:e.element,heroId:h.id};}
  else if(e.action==='expose'){enemy.exposedPercent=cap(e.amount,0,30)/100;enemy.exposedUntil=s.combatTime+(e.duration_seconds||4);}
  else if(e.action==='weaken'){enemy.weakenPercent=cap(e.amount,0,30)/100;enemy.weakenUntil=s.combatTime+(e.duration_seconds||4);}
  else hits.push({id:enemy.key,damage:dealt(s,h,enemy,n,e.element||'physical')});
  if(e.freeze_seconds&&!enemy.boss)enemy.frozenUntil=Math.max(enemy.frozenUntil||0,s.combatTime+e.freeze_seconds);
  if(e.slow_pct){enemy.slow=cap(e.slow_pct,0,70)/100;enemy.slowUntil=s.combatTime+(e.slow_seconds||2);}
 }
 if(targets.length)record(b,e.freeze_seconds?'freeze':e.action==='damage_over_time'?'dot':e.action.includes('chain')||e.jump_count?'chain':'wave',h,{name:proc.name,element:e.element,impacts:hits,amount:hits.reduce((n,x)=>n+x.damage,0),targets:targets.map(x=>x.key)});
}
function begin(s,b,active,E,rng=Math.random){
 s.combatTime=(s.combatTime||0)+1;b.itemEvents=[];b.itemShields??=[];b.itemPhase='opening';
 for(let i=0;i<active.length;i++){const h=active[i],max=E.stats(h).hp;if(b.itemShields[i]?.until<=s.combatTime)b.itemShields[i]=null;if(b.partyHp[i]>0&&stat(h,'health_regen')){h.regenCharge=(h.regenCharge||0)+max*cap(stat(h,'health_regen'),0,3)/100;const heal=Math.floor(h.regenCharge);h.regenCharge-=heal;restore(b,h,i,E,heal,'재생');}b.itemStartedHeroes??={};if(b.partyHp[i]>0&&!b.itemStartedHeroes[h.id]){b.itemStartedHeroes[h.id]=true;for(const proc of h.itemEffects?.procs||[])if(proc.trigger.event==='on_battle_start')trigger(s,b,h,proc,active,i,E,rng);}}
 for(const enemy of b.enemies){for(const[k,dot]of Object.entries(enemy.dots||{})){if(enemy.hp>0&&dot.remaining>0){const owner=active.find(h=>h.id===dot.heroId),actual=owner?dealt(s,owner,enemy,dot.damage,dot.element):damage(enemy,dot.damage);record(b,'dot',owner,{element:dot.element,amount:actual,impacts:[{id:enemy.key,damage:actual}]});dot.remaining--;}if(dot.remaining<=0)delete enemy.dots[k];}}
 const remaining=[];for(const d of b.delayedEffects||[]){const h=active.find(x=>x.id===d.heroId);if(d.time<=s.combatTime){if(h)applyEffect(s,b,h,d.proc,E);}else remaining.push(d);}b.delayedEffects=remaining;
}
function hit(s,b,h,atk,active,i,E,rng,options={}){
 const stats=h.itemEffects?.stats||{},critical=cap((stats.critical_chance||0)+(h.bonuses?.crit||0)*100+StatGrowth.effects(h).criticalChance,0,60)>0&&rng()<cap((stats.critical_chance||0)+(h.bonuses?.crit||0)*100+StatGrowth.effects(h).criticalChance,0,60)/100;
 const multiplier=critical?1.5+cap(stats.critical_damage,0,200)/100:1,base=Math.max(0,atk.damage-(atk.skill?.damage||0)),element=R.element(h,atk.skill),skillPower=amount(h,(atk.skill?.damage||0)*(1+cap(stat(h,'skill_damage')+(atk.skill?.aoe?stat(h,'area_damage'):0),0,200)/100),element),parts=[{element:'physical',power:Math.round(amount(h,base*(1+cap(stat(h,'basic_attack_damage'),0,200)/100),'physical')*multiplier)},{element,power:Math.round(skillPower*multiplier)}];
 for(const element of elements){const value=cap(stat(h,element+'_infusion'),0,100);if(value>0)parts.push({element,power:Math.round(amount(h,E.stats(h).attack*(atk.swings??1)*value/100,element)*multiplier)});}
 const alive=b.enemies.filter(x=>x.hp>0);if(options.targetId)alive.sort((a,b)=>Number(b.key===options.targetId)-Number(a.key===options.targetId));
 const before=new Map(alive.map(x=>[x.key,{hp:x.hp,poisoned:!!Object.values(x.dots||{}).find(d=>d.element==='poison')}]));atk.impacts=[];atk.damageComponents=parts.filter(p=>p.power>0).map(p=>({...p}));let left=parts.map(p=>p.power);
 for(let j=0;j<alive.length;j++){
  const enemy=alive[j],shares=parts.map((p,k)=>atk.skill?.aoe?Math.floor(p.power/alive.length)+(j<p.power%alive.length?1:0):left[k]),adjusted=shares.reduce((n,p,k)=>n+p*(1-resistance(h,enemy,parts[k].element)),0)*targetMultiplier(s,h,enemy),actual=damage(enemy,adjusted);if(actual>0)atk.impacts.push({id:enemy.key,damage:actual});if(!atk.skill?.aoe){const consumed=Math.min(1,actual/Math.max(1,Math.round(adjusted)));left=left.map(n=>n*(1-consumed));if(enemy.hp>0||left.reduce((n,v)=>n+v,0)<.5)break;}
 }
 const actual=atk.impacts.reduce((n,x)=>n+x.damage,0);atk.damage=actual;atk.critical=critical;atk.element=element;
 if(actual>0&&atk.skill?.drain){const ratio=skillPower/Math.max(1,parts.reduce((n,p)=>n+p.power/multiplier,0)),healing=Math.max(0,Math.min(E.stats(h).hp-b.partyHp[i],Math.round(actual*ratio*atk.skill.drain)));if(healing){b.partyHp[i]+=healing;atk.skill.heals??=[];atk.skill.heals.push({id:h.id,amount:healing});}}
 const life=cap(stat(h,'life_steal')+(h.life||0)*100,0,8)/100;if(actual>0&&life){h.lifeCharge=(h.lifeCharge||0)+actual*life;const full=Math.floor(h.lifeCharge);h.lifeCharge-=full;const healing=Math.min(E.stats(h).hp-b.partyHp[i],full);b.partyHp[i]+=healing;if(healing)record(b,'heal',h,{name:'흡혈',amount:healing});}
 const killed=alive.some(e=>e.hp<=0),poisonKilled=alive.some(e=>e.hp<=0&&before.get(e.key).poisoned);
 if(actual>0&&stat(h,'life_on_hit'))restore(b,h,i,E,Math.min(stat(h,'life_on_hit'),E.stats(h).hp*.03),'적중 회복');if(killed&&stat(h,'life_on_kill'))restore(b,h,i,E,Math.min(stat(h,'life_on_kill')*alive.filter(e=>e.hp<=0).length,E.stats(h).hp*.1),'처치 회복');
 for(const proc of h.itemEffects?.procs||[]){const t=proc.trigger;if(t.skill_id&&!atk.skill?.tags?.includes(t.skill_id))continue;
  if(t.event==='on_skill_cast'&&atk.skill||t.event==='on_skill_hit'&&atk.skill&&actual>0||t.event==='on_direct_attack_hit'&&actual>0||t.event==='on_critical_hit'&&critical&&actual>0||t.event==='on_enemy_killed'&&killed||t.event==='on_poisoned_enemy_killed'&&poisonKilled)trigger(s,b,h,proc,active,i,E,rng);
 }
 if(atk.skill?.tags?.includes('poison_blade'))for(const enemy of b.enemies.filter(e=>e.hp>0&&atk.impacts.some(x=>x.id===e.key))){enemy.dots??={};enemy.dots.poison_blade={damage:Math.max(1,Math.round(E.stats(h).attack*.2*StatGrowth.damageFactor(h,'poison'))),remaining:3,element:'poison',heroId:h.id};}
}
function incoming(s,b,h,i,active,E,raw,element,rng){
 const evasion=cap(stat(h,'evasion_chance'),0,40)/100,block=cap(stat(h,'block_chance'),0,50)/100,dodged=evasion>0&&rng()<evasion,blocked=!dodged&&block>0&&rng()<block;
 const resistance=cap(stat(h,element+'_resistance')+(element==='physical'?0:stat(h,'all_resistance')),0,75)/100;
 const reduction=cap(stat(h,'damage_reduction'),0,40)/100,defense=stat(h,'defense_pct');let value=dodged?0:Math.max(0,Math.round(raw*(1-reduction)*(1-resistance)*(100/(100+Math.max(0,defense)))*(blocked?1-cap(50+stat(h,'block_reduction'),50,85)/100:1))-Math.min(cap(stat(h,'damage_reduction_flat'),0,E.stats(h).hp*.1),Math.round(raw)));
 if(value>0)for(const proc of h.itemEffects?.procs||[])if(proc.trigger.event==='on_damage_taken')trigger(s,b,h,proc,active,i,E,rng);
 if(dodged||blocked)record(b,dodged?'evade':'block',h,{amount:raw-value});
 if(blocked&&stat(h,'heal_on_block'))restore(b,h,i,E,Math.min(stat(h,'heal_on_block'),E.stats(h).hp*.05),'막기 회복');for(const proc of h.itemEffects?.procs||[])if(blocked&&proc.trigger.event==='on_block'||dodged&&proc.trigger.event==='on_evade')trigger(s,b,h,proc,active,i,E,rng);
 if(!dodged&&value>0&&stat(h,'thorns')){const enemy=b.enemies.find(e=>e.hp>0),actual=enemy?dealt(s,h,enemy,amount(h,E.stats(h).attack*cap(stat(h,'thorns'),0,200)/100,'physical'),'physical'):0;if(actual>0)record(b,'wave',h,{name:'반사',element:'physical',amount:actual,impacts:[{id:enemy.key,damage:actual}]});}
 const itemShield=b.itemShields?.[i];const itemAbsorbed=Math.min(itemShield?.amount||0,value);if(itemShield)itemShield.amount-=itemAbsorbed;value-=itemAbsorbed;
 const absorbed=Math.min(b.partyShield[i],value);b.partyShield[i]-=absorbed;value-=absorbed;
 return {incoming:raw,absorbed:absorbed+itemAbsorbed,damage:Math.min(b.partyHp[i],value),dodged,blocked};
}
// The comparison API reports the same caps and formulas used by combat.
function profile(h,E){
 const a=h.itemEffects?.stats||{},criticalChance=cap((a.critical_chance||0)+(h.bonuses?.crit||0)*100+StatGrowth.effects(h).criticalChance,0,60),criticalMultiplier=1.5+cap(a.critical_damage,0,200)/100,attackSpeed=cap((a.attack_speed||0)+(h.bonuses?.haste||0)*100+StatGrowth.effects(h).attackSpeed,0,100),base=E.stats(h),cooldownReduction=cap(a.cooldown_reduction||0,0,40);
 const source=E.skillDefs[h.job],spells=source.spells?source.spells.filter(s=>h.level>=s.level).map((s,i)=>E.skill(School?School.inherit(h,{...h,skillCursor:i}):{...h,skillCursor:i})): [E.skill(h)],tags=new Set(spells.flatMap(s=>R.skillTags(h,s))),basic=amount(h,base.attack*(1+cap(a.basic_attack_damage,0,200)/100),'physical')+elements.reduce((n,e)=>n+amount(h,base.attack*cap(a[e+'_infusion'],0,100)/100,e),0);
 return {stats:{criticalChance,criticalMultiplier,attackSpeed,lifeSteal:cap((a.life_steal||0)+(h.life||0)*100,0,8),regeneration:cap(a.health_regen||0,0,3),evasion:cap(a.evasion_chance||0,0,40),block:cap(a.block_chance||0,0,50),blockReduction:cap(50+(a.block_reduction||0),50,85),damageReduction:cap(a.damage_reduction||0,0,40),flatReduction:cap(a.damage_reduction_flat,0,base.hp*.1),defenseReduction:100-10000/(100+Math.max(0,a.defense_pct||0)),fireResistance:cap((a.fire_resistance||0)+(a.all_resistance||0),0,75),coldResistance:cap((a.cold_resistance||0)+(a.all_resistance||0),0,75),lightningResistance:cap((a.lightning_resistance||0)+(a.all_resistance||0),0,75),poisonResistance:cap((a.poison_resistance||0)+(a.all_resistance||0),0,75),holyResistance:cap((a.holy_resistance||0)+(a.all_resistance||0),0,75),darkResistance:cap((a.dark_resistance||0)+(a.all_resistance||0),0,75),arcaneResistance:cap((a.arcane_resistance||0)+(a.all_resistance||0),0,75),physicalResistance:cap(a.physical_resistance,0,75),cooldownReduction,skillCooldown:Rules.cooldownSeconds(E.skill(h).cooldown*(1-cooldownReduction/100)/(1+cap(a.cast_speed,0,100)/100)),basicDps:Math.round(basic*(1+attackSpeed/100)*(1+criticalChance/100*(criticalMultiplier-1))),goldFind:cap(a.gold_find,0,200),experienceBonus:cap(a.experience_bonus,0,100),magicItemFind:cap(a.magic_item_find,0,200)},skills:spells.map(sk=>{const s=R.skillBonus(h,sk);return {id:sk.skillId,name:sk.name,bonusLevels:s.bonusLevels,element:R.element(h,s),multiplier:s.multiplier,healing:s.healing,shield:s.shield};}),sets:(h.sets||[]).map(s=>({...s})),procs:(h.itemEffects?.procs||[]).map(p=>({id:p.id,name:p.name,group:p.trigger.cooldown_group||p.id,active:!p.trigger.skill_id||tags.has(p.trigger.skill_id),condition:R.describe({affixes:[{id:p.id,value:p.value}]}).join(''),cooldown:p.trigger.internal_cooldown_seconds||1}))};
}
const api={begin,hit,incoming,stat,amount,profile};if(typeof module!=='undefined')module.exports=api;else root.ItemCombat=api;
})(globalThis);
