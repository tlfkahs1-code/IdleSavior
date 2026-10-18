'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),E=require('./engine.js'),W=require('./world-progression.js'),A=require('./hunting-difficulty-audit.cjs');

test('temporary five-person difficulty settings keep unlocks and step up combat and separate rewards',()=>{
 assert.equal(W.huntingRules.status,'temporary');assert.equal(W.huntingRules.partySize,5);assert.equal(E.maxParty,5);
 assert.deepEqual(W.difficulties.map(d=>d.unlockBest),[1,1,30,60,100]);
 for(const field of ['hp','damage','gold','xp','essence'])for(let i=1;i<W.difficulties.length;i++)assert(W.difficulties[i][field]>W.difficulties[i-1][field],field+' must increase');
 assert.deepEqual(W.combat(5).boss,{gold:1,essence:1});assert.deepEqual(W.combat(10).boss,{gold:3,essence:8});assert.deepEqual(W.combat(6).boss,{gold:1,essence:1});
 assert.equal(W.combat(1).health,38);assert.equal(W.combat(1).attack,6);assert(W.combat(51).health>W.combat(50).health);assert(W.combat(52).health>W.combat(51).health);
 assert(Object.isFrozen(W.huntingRules));assert(Object.isFrozen(W.bossRewards.region));
});

test('the real engine consumes centralized HP, gold, XP and region boss reward values',()=>{
 for(const stage of [4,5,10,30,60,100])for(const d of W.difficulties){
  const s=A.fixture({stage,difficulty:d.id,level:60,tier:4}),tune=W.combat(stage,d.id),desc=W.describe(stage,d.id),region=E.zone(stage,desc);E.tick(s,0);const boss=desc.bossKind==='region',health=Math.round(tune.health*(boss?2.5:1));
  const elite=!boss&&stage%5===0?1.4:1;
  assert.equal(s.battle.enemies[0].max,Math.round(health*region.hp*region.difficulty*tune.hp*(boss?1:.6)*elite));
  const before={gold:s.gold,essence:s.essence,xp:s.heroes[0].xp};s.heroes[0].flatAttack=1e12;s.heroes[0].cooldown=0;E.tick(s,1,undefined,()=>.99);
  assert.equal(s.gold-before.gold,Math.round((12+stage*5)*tune.boss.gold*tune.gold));assert.equal(s.essence-before.essence,Math.round(tune.boss.essence*tune.essence));assert.equal(s.heroes[0].xp-before.xp,(6+stage*2)*tune.xp);
 }
});

test('journey consumes centralized incoming attack curve with the same enemy timing',()=>{
 for(const d of W.difficulties){
  const s=A.fixture({stage:30,difficulty:d.id,level:60,tier:4});s.heroes=s.heroes.slice(0,1);s.party=[1];s.heroes[0].flatHp=1e12;s.heroes[0].attackPct=-1;s.heroes[0].cooldown=1e9;E.tick(s,0);
  for(const enemy of s.battle.enemies)enemy.nextAttackAt=1;
  let event;E.tick(s,1,e=>event=e,()=>.99);const count=s.battle.enemies.length,tune=W.combat(30,d.id),scale=s.battle.enemies.reduce((n,e)=>n+e.damageScale,0)/count;
  assert.equal(event.incoming,Math.round(tune.attack*1.6*(.6+count*.2)*scale));
 }
});

test('five-person normal hunting fixtures clear their first encounter without wiping after early spike smoothing',()=>{
 for(const [stage,level,tier]of [[10,1,1],[30,15,2],[60,35,3],[100,60,4]])for(const seed of [23,51,97]){
  const r=A.encounter({stage,level,tier,difficulty:'normal'},seed);assert.equal(r.party,5);assert(r.clearSeconds>0&&r.clearSeconds<180,'normal first clear at '+stage);assert.equal(r.wipes,0,'normal wipe at '+stage);
 }
});

test('late-stage values stay finite and combat/rewards increase across all difficulties without resetting progress',()=>{
 for(const stage of [500,5000,50000]){
  let previous;
  for(const d of W.difficulties){
   const s=A.fixture({stage,difficulty:d.id,level:300,tier:9}),before={stage:s.stage,best:s.best,track:structuredClone(s.adventure.tracks),heroes:structuredClone(s.heroes)},tune=W.combat(stage,d.id);E.tick(s,0);
   const values={hp:s.battle.max,damage:s.battle.enemies[0].damageScale,gold:(12+stage*5)*tune.boss.gold*tune.gold,xp:(6+stage*2)*tune.xp};
   for(const value of Object.values(values))assert(Number.isFinite(value)&&value>0);if(previous)for(const field of Object.keys(values))assert(values[field]>previous[field]);previous=values;
   assert.equal(s.stage,before.stage);assert.equal(s.best,before.best);assert.deepEqual(s.adventure.tracks,before.track);assert.deepEqual(s.heroes,before.heroes);
   let packet;E.tick(s,1,e=>packet=e,A.seeded(51));assert(packet);assert(Number.isFinite(packet.incoming));assert(Number.isFinite(packet.enemy.hp));assert(packet.partyHpAfter.every(Number.isFinite));
  }
 }
});
