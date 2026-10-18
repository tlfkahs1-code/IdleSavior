'use strict';

const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const E=require('./engine.js'),Effects=require('./combat-effects.js');
const copy=v=>JSON.parse(JSON.stringify(v));
function battle(job='warrior',level=70){
 const s=E.fresh();s.heroes=[{id:1,uuid:randomUUID(),job,tier:1,level,xp:0,growth:0,cooldown:0,skillCursor:0,skillRanks:{},flatHp:10000},{id:2,uuid:randomUUID(),job:'knight',tier:1,level:1,cooldown:99,flatHp:10000}];s.party=[1,2];s.stage=100;s.combatTime=0;
 E.tick(s,0,null,()=>.99,{encounterOnly:true});s.battle.enemies.forEach(e=>{e.hp=e.max=1000000;e.nextAttackAt=999;});s.battle.hp=s.battle.max=3000000;s.battle.partyHp=s.battle.partyHp.map(hp=>hp-500);return s;
}
function control(s,id=E.activeSkills(s.heroes[0])[0].skillId){return {reservations:{1:id},castAtMs:{},elapsedMs:0};}
function cast(s,c,skillId=c.reservations[1],elapsedMs=0,targetId=s.battle.enemies[0].key){const h=s.heroes[0];return E.manualSkill(s,{heroId:h.id,heroUuid:h.uuid,skillId,targetId,elapsedMs},c,()=>.99);}

test('auto and manual share skill damage, healing, shields, buffs, curses and binding for every existing job',()=>{
 let compared=0;
 for(const job of Object.keys(E.skillDefs))for(const [index,raw]of E.activeSkills(battle(job,100).heroes[0]).entries()){
  const initial=battle(job,100);initial.heroes[0].skillCursor=index;
  // Neutral resistance isolates the skill component from auto basic damage;
  // the existing mixed-element drain formula uses the combined hit total.
  initial.battle.enemies.forEach(e=>{e.resistances={};});
  const manual=copy(initial),auto=copy(initial),c=control(manual,raw.skillId);
  let packet;E.tick(auto,1,value=>packet=value,()=>.99,{encounterOnly:true});manual.combatTime=1;
  // Manual commands do not run opening regeneration a second time.
  manual.battle.partyHp=[...packet.partyHpAfterOpening];
  manual.battle.partyShield=[...packet.partyShieldAfterOpening];
  const result=cast(manual,c,raw.skillId,1000),a=packet.attacks.find(a=>a.id===1);
  assert.deepEqual(result.attacks[0].skill,a.skill,job+' skill effects');
  assert.deepEqual(manual.battle.partyHp,packet.partyHpAfterAttacks,job+' heal');
  assert.deepEqual(manual.battle.partyShield,packet.partyShieldAfterAttacks,job+' shield');
  assert.equal(manual.heroes[0].cooldown,auto.heroes[0].cooldown,job+' shared cooldown');
  assert.equal(result.attacks[0].swings,0);assert.equal(result.attacks.length,1);compared++;
 }
 assert(compared>=70);
});

test('manual casting does not create a basic attack, elemental infusion swing or an extra engine tick',()=>{
 const s=battle(),h=s.heroes[0],c=control(s);h.itemEffects={stats:{basic_attack_damage:200,fire_infusion:100},procs:[]};
 const time=s.combatTime,result=cast(s,c),atk=result.attacks[0];
 assert.equal(s.combatTime,time);assert.equal(atk.swings,0);assert.equal(atk.manual,true);
 assert.equal(atk.damageComponents.length,1);assert.equal(atk.damageComponents[0].power,atk.skill.damage);
 assert(atk.damageComponents.every(part=>part.element!=='fire'));
 assert.throws(()=>cast(s,c),/쿨타임/);
});

test('upgrade-line reservation suppresses only the effective active and leaves ordinary basic attacks running',()=>{
 const s=battle('warrior'),c=control(s);assert.deepEqual(E.activeSkills(s.heroes[0]).map(x=>x.skillId),['warrior_skill_3']);
 for(let i=1;i<=3;i++){c.elapsedMs=i*1000;let p;E.tick(s,1,event=>p=event,()=>.99,{encounterOnly:true,bossControl:c});assert(!p.attacks[0].skill);assert.equal(p.attacks[0].swings,1);assert(p.attacks[0].damage>0);assert.equal(s.heroes[0].cooldown,0);}
 assert.throws(()=>cast(s,c,'warrior_skill_0',3001),/예약/);
});

test('spell reservation preserves ring order and offers one ready tick without a separate skill cooldown',()=>{
 const s=battle('paladin'),h=s.heroes[0],c=control(s,'paladin_skill_1');
 const used=[];let ready;
 for(let i=1;i<=45;i++){
  c.elapsedMs=i*1000;let p;E.tick(s,1,event=>p=event,()=>.99,{encounterOnly:true,bossControl:c});
  const sk=p.attacks[0].skill;if(sk)used.push(sk.skillId);
  if(!ready&&h.skillCursor===2&&h.cooldown===0){ready=i;const cursor=h.skillCursor,result=cast(s,c,'paladin_skill_1',i*1000+100);assert.equal(result.attacks[0].skill.skillId,'paladin_skill_1');assert.equal(h.skillCursor,cursor);assert(h.cooldown>0);}
 }
 assert(ready);assert.deepEqual(used.slice(0,4),['paladin_skill_0','paladin_skill_2','paladin_skill_3','paladin_skill_4']);assert(!used.includes('paladin_skill_1'));
});

test('a manual command just before heartbeat does not instantly lose a full cooldown tick',()=>{
 const s=battle('paladin'),c=control(s),h=s.heroes[0];
 cast(s,c,c.reservations[1],999);const initial=h.cooldown;
 c.elapsedMs=1000;E.tick(s,1,null,()=>.99,{encounterOnly:true,bossControl:c});
 assert(Math.abs(h.cooldown-(initial-.001))<1e-9);
 assert.throws(()=>cast(s,c,c.reservations[1],1000),/쿨타임/);
 c.elapsedMs=2000;E.tick(s,1,null,()=>.99,{encounterOnly:true,bossControl:c});assert(Math.abs(h.cooldown-(initial-1.001))<1e-9);
});

test('manual validation refuses dead, restricted, unreserved, locked, wrong identity and dead/missing targets',()=>{
 const s=battle('paladin',1),c=control(s),h=s.heroes[0];
 const request={heroId:h.id,heroUuid:h.uuid,skillId:c.reservations[1],targetId:s.battle.enemies[0].key,elapsedMs:1};
 assert.throws(()=>E.manualSkill(s,{...request,heroUuid:randomUUID()},c),/캐릭터/);
 assert.throws(()=>E.manualSkill(s,{...request,skillId:'paladin_skill_4'},c),/예약/);
 assert.throws(()=>E.manualSkill(s,{...request,targetId:'fabricated'},c),/대상/);
 s.battle.enemies[0].hp=0;assert.throws(()=>E.manualSkill(s,request,c),/대상/);s.battle.enemies[0].hp=1000;
 s.battle.actionRestrictions={1:{silenced:true}};assert.throws(()=>E.manualSkill(s,request,c),/행동 제한/);delete s.battle.actionRestrictions;
 h.stunnedUntil=10;assert.throws(()=>E.manualSkill(s,request,c),/행동 제한/);delete h.stunnedUntil;
 s.battle.partyHp[0]=0;assert.throws(()=>E.manualSkill(s,request,c),/전투불능/);
});

test('manual target selection affects actual damage and binding without reordering the permanent enemy list',()=>{
 const s=battle('high_priest',70),sk=E.activeSkills(s.heroes[0]).find(x=>x.bindSeconds),c=control(s,sk.skillId),target=s.battle.enemies[1];
 const order=s.battle.enemies.map(e=>e.key);cast(s,c,sk.skillId,1,target.key);
 assert(s.battle.enemies[1].frozenUntil>s.combatTime);assert(!s.battle.enemies[0].frozenUntil);assert.deepEqual(s.battle.enemies.map(e=>e.key),order);
});

test('pattern AoE uses existing incoming calculation for each living member including both shield types',()=>{
 const s=battle(),b=s.battle;const initial=copy(s);b.partyShield=[120,50];b.itemShields=[{amount:80,until:20},{amount:30,until:20}];
 s.heroes[0].itemEffects={stats:{damage_reduction:20,physical_resistance:15},procs:[]};
 const expected=copy(s),active=expected.heroes;
 const results=active.map((h,i)=>{const r=Effects.incoming(expected,expected.battle,h,i,active,E,500,'physical',()=>.99);expected.battle.partyHp[i]-=r.damage;return r;});
 const impacts=E.partyDamage(s,500,'physical',()=>.99);assert.deepEqual(b.partyHp,expected.battle.partyHp);assert.deepEqual(b.partyShield,expected.battle.partyShield);assert.deepEqual(b.itemShields,expected.battle.itemShields);assert.equal(impacts[0].absorbed,results[0].absorbed);assert(b.partyHp[0]<initial.battle.partyHp[0]);
});
