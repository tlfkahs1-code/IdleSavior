'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('./engine');
const R=require('./loot-rules');
const C=require('./combat-effects');
const P=require('./combat-power');
const release=require('./class-release.json');
const elements=['physical','fire','cold','lightning','poison','holy','dark','arcane'];

// Every fixture is local to this process. No Economy instance or saved database
// is opened, and the production character roster is never changed.
function hero(stats={},job='warrior',level=60,procs=[]){
 const h=E.fresh().heroes[0];
 Object.assign(h,{job,level,tier:job==='grandmaster'?10:3,itemEffects:{stats:{...stats},procs:structuredClone(procs)}});
 return h;
}
function proc(id,value=100){assert(R.definitions[id],id+' must be registered');return {...R.definitions[id],value};}
function profile(stats={},job='warrior',level=60,procs=[]){return P.profile(hero(stats,job,level,procs),E);}
function increases(stats,field='total',job='warrior',level=60){
 const plain=profile({},job,level),boosted=profile(stats,job,level);
 assert(boosted[field]>plain[field],JSON.stringify(stats)+' must increase '+job+' '+field);
 assert(boosted.total>plain.total,JSON.stringify(stats)+' must increase '+job+' total');
}
function equalAtCap(statsAtCap,statsOverCap,job='warrior',level=60){
 const capped=profile(statsAtCap,job,level),excess=profile(statsOverCap,job,level);
 for(const field of ['total','dps','effectiveHp','sustainPerSecond'])assert.equal(excess[field],capped[field],JSON.stringify(statsAtCap)+' cap: '+field);
}
function incoming(h,element,raw=1000,rng=()=>1){
 const b={partyHp:[E.stats(h).hp],partyShield:[0],itemEvents:[],enemies:[]};
 return C.incoming({combatTime:0},b,h,0,[h],E,raw,element,rng).damage;
}
function casts(h,seconds=120,rng=()=>1){
 const s=E.fresh();s.heroes=[structuredClone(h)];s.party=[h.id];s.advance=false;s.combatTime=0;
 s.heroes[0].cooldown=0;s.heroes[0].attackCharge=0;
 const enemies=Array.from({length:3},(_,i)=>({key:'power-proof-'+i,hp:1e15,max:1e15,nextAttackAt:Infinity,resistances:Object.fromEntries(elements.map(e=>[e,25]))}));
 s.battle={second:0,enemies,hp:3e15,max:3e15,partyHp:[E.stats(h).hp],partyShield:[0]};
 const trace=[];E.tick(s,seconds,event=>trace.push(event),rng);
 return {count:trace.filter(event=>event.attacks[0]?.skill).length,trace};
}

test('finite shared profile uses actual engine stats and does not mutate the hero',()=>{
 for(const job of release.released){
  const h=hero({attack_flat:17,critical_chance:14,life_steal:3},job,100,[proc('proc_chain_lightning',20)]);
  h.skillCursor=2;h.procCooldowns={chain_lightning:999};h.attackCharge=.6;h.lifeCharge=.4;
  const original=structuredClone(h),p=P.profile(h,E);
  for(const field of ['total','dps','effectiveHp','sustainPerSecond'])assert(Number.isFinite(p[field])&&p[field]>=0,job+' '+field);
  assert(p.total>0&&p.dps>0&&p.effectiveHp>0,job+' has a positive combat estimate');
  assert.equal(p.stats.attack,E.stats(h).attack);assert.equal(p.stats.hp,E.stats(h).hp);
  assert(Array.isArray(p.skills)&&Array.isArray(p.procs)&&p.method);
  assert.equal(P.score(h,E),p.total);assert.equal(P.score(h),p.total);
  assert.deepEqual(h,original,job+' scoring must preserve combat runtime state');
 }
 const sandbox={LootRules:R,ItemCombat:C,IdleEngine:E,StatGrowth:require('./stat-growth.js')};
 vm.runInNewContext(fs.readFileSync(require.resolve('./combat-power'),'utf8'),sandbox);
 assert.equal(sandbox.CombatPower.score(hero()),P.score(hero(),E),'browser and server use the same score');
});

test('flat and percentage attack / health and real attributes improve combat power',()=>{
 for(const stats of [{attack_flat:30},{attack_pct:20},{strength:15},{dexterity:15},{all_attributes:15}])increases(stats,'dps');
 for(const stats of [{health_flat:80},{max_health_pct:20},{vitality:20}])increases(stats,'effectiveHp');
 increases({intelligence:15},'dps','mage');increases({spell_power_pct:20},'dps','mage');
 const h=hero();h.flatAttack=30;h.attackPct=.2;h.flatHp=80;h.hpPct=.2;
 assert(P.score(h,E)>P.score(hero(),E),'existing flat stats and set percentages are included');
});

test('defense and every incoming resistance improve survival on their actual damage path',()=>{
 const normal=hero();
 for(const element of elements){
  const stats={[element+'_resistance']:30},resistant=hero(stats);
  assert(incoming(resistant,element)<incoming(normal,element),element+' resistance mitigates actual incoming damage');
  increases(stats,'effectiveHp');
 }
 for(const stats of [{defense_pct:30},{damage_reduction:20},{damage_reduction_flat:5},{all_resistance:20},{evasion_chance:20},{block_chance:20}])increases(stats,'effectiveHp');
 increases({block_chance:20,block_reduction:20},'effectiveHp');
});

test('attack speed and critical chance / damage use the real offensive caps',()=>{
 increases({attack_speed:20},'dps');increases({critical_chance:20},'dps');
 assert(profile({critical_chance:20,critical_damage:40}).dps>profile({critical_chance:20}).dps);
 assert.equal(profile({critical_damage:200}).total,profile().total,'critical damage needs a critical hit chance');
 equalAtCap({attack_speed:100},{attack_speed:1000});
 equalAtCap({critical_chance:60,critical_damage:200},{critical_chance:1000,critical_damage:1000});
 const h=hero();h.bonuses={haste:.2,crit:.2};assert(P.score(h,E)>P.score(hero(),E),'set haste and critical bonuses participate');
});

test('fractional skill cooldown accumulates across one-second ticks and scoring follows its average',()=>{
 const plain=hero(),smallReduction=hero({cooldown_reduction:1}),faster=hero({cooldown_reduction:20});
 assert(casts(smallReduction,1200).count>casts(plain,1200).count,'small reductions accumulate instead of being discarded every cast');
 assert(P.score(smallReduction,E)>P.score(plain,E),'estimate includes the actual long-run fractional benefit');
 assert(casts(faster).count>casts(plain).count);assert(P.score(faster,E)>P.score(plain,E));
 assert(P.score(hero({cast_speed:1}),E)>P.score(plain,E),'small cast speed also contributes to the average interval');
 increases({cast_speed:20},'dps');
 equalAtCap({cooldown_reduction:40,cast_speed:100},{cooldown_reduction:1000,cast_speed:1000});
});

test('every learned class skill with damage, healing or a shield contributes',()=>{
 let checked=0;
 for(const job of release.released){
  const h=hero({},job,300),known=P.learnedSkills(h,E);
  for(const sk of known){
   if(!(sk.multiplier>0||sk.healing>0||sk.shield>0))continue;
   const boosted=hero({['skill_'+sk.skillId+'_level']:2},job,300);
   assert(P.score(boosted,E)>P.score(h,E),sk.skillId+' learned skill bonus must improve combat power');checked++;
  }
 }
 assert(checked>=40,'the test must cover the released class skill roster');
 increases({skill_all_level:2},'dps');increases({skill_class_warrior_level:2},'dps');
 increases({skill_warrior_skill_0_level:2},'dps','warrior',60);
 equalAtCap({skill_all_level:30},{skill_all_level:1000});
});

test('cyclic skills include all unlocked skills and ignore current cursor / cooldown state',()=>{
 for(const job of release.released.filter(j=>E.skillDefs[j].spells)){
  for(const level of [1,15,60,300]){
   const h=hero({},job,level),p=P.profile(h,E),unlocked=E.skillDefs[job].spells.filter(sk=>level>=sk.level);
   assert.equal(p.skills.length,unlocked.length,job+' Lv.'+level+' includes every unlocked skill');
   assert.deepEqual(p.skills.map(sk=>sk.id),unlocked.map(sk=>job+'_skill_'+E.skillDefs[job].spells.indexOf(sk)));
   for(const cursor of [1,2,99]){
    Object.assign(h,{skillCursor:cursor,cooldown:5,attackCharge:.99,regenCharge:.99,lifeCharge:.99,procCooldowns:{arbitrary:99999}});
    assert.deepEqual(P.profile(h,E),p,job+' power stays stable between cyclic casts');
   }
  }
 }
});

test('other-class and unlearned skill bonuses / signatures do not inflate power',()=>{
 const early=hero({},'warrior',1);
 for(const stats of [{skill_class_mage_level:30},{skill_mage_skill_0_level:30},{skill_warrior_skill_3_level:30}])assert.equal(P.score(hero(stats,'warrior',1),E),P.score(early,E),JSON.stringify(stats));
 const saint=hero({},'saint',15),locked=hero({skill_saint_skill_4_level:30},'saint',15,[proc('unique_saint_oath',1)]);
 assert.equal(P.score(locked,E),P.score(saint,E));
 assert.equal(P.profile(locked,E).procs[0].active,false);assert.equal(P.profile(locked,E).procs[0].expectedPerSecond,0);
 const wrong=hero({},'warrior',300,[proc('unique_saint_oath',1)]);
 assert.equal(P.score(wrong,E),P.score(hero({},'warrior',300),E));
 assert(P.score(hero({},'saint',100,[proc('unique_saint_oath',1)]),E)>P.score(hero({},'saint',100),E),'learned matching signature improves survival');
});

test('economic, unsupported and inapplicable stats cannot increase the combat score',()=>{
 const ordinary=profile();
 for(const id of [...R.unsupportedOptionIds,'gold_find','experience_bonus','magic_item_find','fire_damage','fire_penetration','area_damage','healing_power','barrier_power','intelligence','spell_power_pct']){
  const withStat=profile({[id]:1000});
  for(const field of ['total','dps','effectiveHp','sustainPerSecond'])assert.equal(withStat[field],ordinary[field],id+' does not affect warrior '+field);
 }
});

test('elemental damage only helps matching sources, and infusion / penetration use combat caps',()=>{
 for(const element of elements.filter(e=>e!=='physical')){
  increases({[element+'_infusion']:20},'dps');
  assert(profile({[element+'_infusion']:20,[element+'_damage']:30}).dps>profile({[element+'_infusion']:20}).dps,element+' damage boosts infusion');
  assert(profile({[element+'_infusion']:20,[element+'_penetration']:20}).dps>profile({[element+'_infusion']:20}).dps,element+' penetration boosts matching damage');
  equalAtCap({[element+'_infusion']:100,[element+'_damage']:300,[element+'_penetration']:50},{[element+'_infusion']:1000,[element+'_damage']:1000,[element+'_penetration']:1000});
 }
 increases({physical_damage:20},'dps');increases({physical_penetration:20},'dps');
 equalAtCap({physical_damage:300,basic_attack_damage:200,skill_damage:200},{physical_damage:1000,basic_attack_damage:1000,skill_damage:1000});
 equalAtCap({skill_damage:100,area_damage:100},{skill_damage:100,area_damage:1000},'saint',300);
});

test('mitigation caps never score benefits the actual incoming calculation discards',()=>{
 equalAtCap({damage_reduction:40,evasion_chance:40,block_chance:50,block_reduction:35},{damage_reduction:1000,evasion_chance:1000,block_chance:1000,block_reduction:1000});
 for(const element of elements)equalAtCap({[element+'_resistance']:75},{[element+'_resistance']:1000});
 equalAtCap({all_resistance:75},{all_resistance:1000});
 const hp=E.stats(hero()).hp;
 equalAtCap({damage_reduction_flat:hp*.1},{damage_reduction_flat:hp});
});

test('regeneration, lifesteal, recovery, healing and barriers improve real sustain',()=>{
 for(const stats of [{health_regen:1},{life_steal:4},{life_on_hit:5},{life_on_kill:10},{block_chance:30,heal_on_block:10}])increases(stats,'sustainPerSecond');
 increases({healing_power:20},'sustainPerSecond','priest');increases({barrier_power:20},'sustainPerSecond','knight');
 equalAtCap({health_regen:3,life_steal:8},{health_regen:1000,life_steal:1000});
 const hp=E.stats(hero()).hp;
 equalAtCap({life_on_hit:hp*.03,life_on_kill:hp*.1,block_chance:50,heal_on_block:hp*.05},{life_on_hit:hp,life_on_kill:hp,block_chance:50,heal_on_block:hp});
});

test('actual hit-triggered procs contribute only with a real trigger rate',()=>{
 const base=hero(),withProc=hero({},'warrior',60,[proc('proc_chain_lightning',100)]),noChance=hero({},'warrior',60,[proc('proc_chain_lightning',0)]);
 assert(P.profile(withProc,E).dps>P.profile(base,E).dps);assert(P.score(withProc,E)>P.score(base,E));
 assert.equal(P.score(noChance,E),P.score(base,E),'zero probability has no expected damage');
 const criticalProc=hero({},'warrior',60,[proc('proc_fire_nova',100)]);
 assert.equal(P.score(criticalProc,E),P.score(base,E),'a critical-hit proc needs critical chance');
 const duplicate=R.aggregate([{options:{schema:2,affixes:[{id:'proc_chain_lightning',value:100}]}},{options:{schema:2,affixes:[{id:'proc_chain_lightning',value:100}]}}]);
 assert.equal(duplicate.procs.length,1,'shared cooldown aggregation collapses duplicate effects');
 const duplicateHero=hero();duplicateHero.itemEffects=duplicate;assert.equal(P.score(duplicateHero,E),P.score(withProc,E));
});

test('a healing cast still supplies the actual skill-hit event through its basic attack',()=>{
 const healer=hero({},'priest',60),weakened=hero({},'priest',60,[proc('proc_weaken',100)]);
 const actual=casts(weakened,1,()=>0).trace[0];
 assert.equal(actual.attacks[0].skill.multiplier,0,'fixture uses a pure healing skill');
 assert(actual.attacks[0].damage>0,'the same turn supplies the actual basic attack');
 assert(actual.itemEffects.some(event=>event.name===R.definitions.proc_weaken.name),'the actual engine triggers on_skill_hit');
 assert(P.profile(weakened,E).procs[0].expectedPerSecond>0,'the shared estimate includes that real event');
 assert(P.score(weakened,E)>P.score(healer,E),'its weakening improves expected survival');
});
