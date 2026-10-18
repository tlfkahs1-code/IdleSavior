/* Barrier Mage server integration; all SQLite fixtures live in :memory: only. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const D=require('./game-data.js'),rawData=JSON.parse(JSON.stringify(D)),E=require('./engine.js'),Release=require('./class-release.json'),Recruitment=require('./recruitment.cjs'),Tree=require('./skill-tree-data.js'),Growth=require('./stat-growth.js'),Rules=require('./combat-rules.js'),Boss=require('./boss-attempts.cjs'),{Economy}=require('./economy.cjs'),{prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
const job='barrier_mage',owner='local-player',copy=value=>JSON.parse(JSON.stringify(value));
const expected=[
 {name:'룬 탄환',animation:'rune_bolt',level:1,multiplier:1.6},
 {name:'결계 전개',animation:'barrier_circle',level:15,shield:.12,team:true},
 {name:'다중 보호막',animation:'shield_panels',level:30,shield:.20,team:true},
 {name:'결계 공명',animation:'layered_rings',level:35,attackBuff:.12,buffSeconds:5},
 {name:'봉인 수정',animation:'seal_crystals',level:50,multiplier:2.1,aoe:true,curse:.12},
 {name:'수호의 대결계',animation:'guardian_dome',level:60,shield:.30,healing:1.2,team:true,ultimate:true}
];
function isolated(run){
 let now=1000000;const game=new Economy(':memory:',{now:()=>now,rng:()=>.99}),context={executionId:randomUUID(),sessionId:'barrier-mage-memory-only'};
 try{prepareProfessorAccount(game,{advance:seconds=>{now+=seconds*1000;},keyPrefix:'barrier-memory-tutorial'});game.transaction(()=>{const s=game.read(owner);s.paused=true;s.lastTick=now;game.write(owner,s);});return run({game,context,advance:ms=>{now+=ms;}});}finally{game.close();}
}
function battle(index,rank=0){
 const s=E.fresh();s.heroes=['barrier_mage','warrior','knight','priest','mage'].map((id,i)=>({id:i+1,uuid:randomUUID(),job:id,tier:1,level:100,xp:0,growth:0,cooldown:i?99:0,skillCursor:i?0:index,skillRanks:i||!rank?{}:{[job+'_skill_'+index]:rank},flatHp:1000}));
 s.party=s.heroes.map(h=>h.id);s.stage=100;s.combatTime=0;s.paused=false;
 E.tick(s,0,null,()=>.99,{encounterOnly:true});s.battle.enemies.forEach(e=>{e.hp=e.max=1e7;e.nextAttackAt=1e9;e.resistances={};});s.battle.hp=s.battle.max=s.battle.enemies.reduce((n,e)=>n+e.hp,0);
 s.battle.partyHp=s.heroes.map(h=>E.stats(h).hp-500);return s;
}
function manual(s,index,elapsedMs=1000){
 const h=s.heroes[0],skillId=job+'_skill_'+index,control={reservations:{[h.id]:skillId},castAtMs:{},elapsedMs};
 const before=copy(s.battle),cursor=h.skillCursor;
 const packet=E.manualSkill(s,{heroId:h.id,heroUuid:h.uuid,skillId,targetId:s.battle.enemies[0].key,elapsedMs},control,()=>.99);
 assert.equal(h.skillCursor,cursor,'manual cast preserves automatic cursor');assert.equal(packet.attacks[0].manual,true);assert.equal(packet.attacks[0].swings,0,'manual cast does not add a basic attack');assert.equal(s.combatTime,0,'manual command never advances combat time');
 return {packet,attack:packet.attacks[0],before,control};
}
test('new free class preserves every existing class, skill, mission, item and progression definition',()=>{
 const before=JSON.parse(fs.readFileSync(path.join(__dirname,'outputs/barrier-mage-apply-20261018/before-data.json'),'utf8'));
 assert.equal(D.jobs[job].name,'결계술사');assert.equal(D.jobs[job].base,14);assert.equal(D.jobs[job].hp,125);assert.equal(D.jobs[job].acquisition,'mission');
 assert(D.characterPowerPolicy.freeJobs.includes(job),'free character is excluded from the premium power floor');assert(!D.drawPool.includes(job),'mission-only character is not inserted into random draws');assert(Release.released.includes(job));
 for(let tier=1;tier<=9;tier++)assert.equal(E.title({job,tier}),'결계술사');
 for(const [id,definition]of Object.entries(before.jobs))assert.deepEqual(D.jobs[id],definition,'existing job '+id);
 for(const [id,definition]of Object.entries(before.skills))assert.deepEqual(D.skills[id],definition,'existing skills '+id);
 for(const mission of before.recruitMissions)assert.deepEqual(D.recruitMissions.find(row=>row.id===mission.id),mission,'existing mission '+mission.id);
 for(const key of ['drawPool','items','sets','materials','recipes','maps','fusionRecipes','upgradeLevels','specialPromotions','initialClasses','gacha','damageBossRewards'])assert.deepEqual(rawData[key],before[key],'preserved '+key);
 assert.deepEqual(rawData.classLibrary,[...before.classLibrary,job]);assert.deepEqual(Growth.weights[job],[0,5,30,30,35]);const growing={job,level:100,tier:1};Growth.initialize(growing);assert.equal(Growth.issue(growing),'');assert.equal(Growth.status(growing).spent,99);
 const spells=D.skills[job].spells;assert.equal(spells.length,6);assert.equal(D.skills[job].cooldown,8);
 spells.forEach((spell,index)=>{for(const [key,value]of Object.entries(expected[index]))assert.equal(spell[key],value,index+' '+key);});
});
test('all six spells use the same automatic/manual server effect path and one hero cooldown',()=>{
 expected.forEach((spell,index)=>{
  const initial=battle(index),auto=copy(initial),s=copy(initial);let packet;E.tick(auto,1,value=>packet=value,()=>.99,{encounterOnly:true});
  // Match the shared engine opening phase, rather than applying regeneration twice.
  s.combatTime=1;s.battle.partyHp=[...packet.partyHpAfterOpening];s.battle.partyShield=[...packet.partyShieldAfterOpening];
  const h=s.heroes[0],skillId=job+'_skill_'+index,control={reservations:{1:skillId},castAtMs:{},elapsedMs:1000},cursor=h.skillCursor;
  const cast=E.manualSkill(s,{heroId:1,heroUuid:h.uuid,skillId,targetId:s.battle.enemies[0].key,elapsedMs:1000},control,()=>.99);
  assert.deepEqual(cast.attacks[0].skill,packet.attacks.find(a=>a.id===1).skill,spell.name+' equal skill payload');
  assert.deepEqual(s.battle.partyHp,packet.partyHpAfterAttacks,spell.name+' actual HP');assert.deepEqual(s.battle.partyShield,packet.partyShieldAfterAttacks,spell.name+' actual shields');
  assert.equal(h.cooldown,auto.heroes[0].cooldown);assert.equal(h.skillCursor,cursor);assert.equal(auto.heroes[0].skillCursor,cursor+1);assert.equal(cast.attacks[0].swings,0);assert.equal(cast.attacks.length,1);
  assert.throws(()=>E.manualSkill(s,{heroId:1,heroUuid:h.uuid,skillId,targetId:s.battle.enemies[0].key,elapsedMs:1001},control,()=>.99),/쿨타임/);
 });
});
test('real damage, five-person barriers, attack buff, AoE curse and guardian healing change server state',()=>{
 for(let index=0;index<6;index++){
  const s=battle(index),h=s.heroes[0],spell=expected[index],{attack,before}=manual(s,index),effect=attack.skill;
  assert.equal(effect.name,spell.name);assert.equal(h.cooldown,8);assert.equal(effect.animation,spell.animation);
  if(spell.multiplier){assert.equal(effect.damage,Math.round(E.stats(h).attack*spell.multiplier));const struck=s.battle.enemies.filter((enemy,i)=>enemy.hp<before.enemies[i].hp);assert.equal(struck.length,spell.aoe?s.battle.enemies.length:1);}
  else assert.equal(effect.damage,0);
  if(spell.shield){assert.equal(effect.shields.length,5);s.heroes.forEach((hero,i)=>{assert.equal(s.battle.partyShield[i],Math.round(E.stats(hero).hp*spell.shield));assert.equal(effect.shields.find(row=>row.id===hero.id).amount,s.battle.partyShield[i]);});}
  if(spell.attackBuff){assert.equal(effect.buffs.length,5);for(const hero of s.heroes){const applied=Rules.attackBuff(s.battle,hero.id,0);assert.equal(applied.power,.12);assert.equal(applied.until,5);assert.equal(Rules.attackBuff(s.battle,hero.id,5),undefined,'buff expires at server deadline');}}
  if(spell.curse){assert.equal(s.battle.cursePower,.12);assert.equal(s.battle.curseTicks,4);const allEnemies=s.battle.enemies;assert(E.enemyPower(s,s.battle,allEnemies)<E.enemyPower(s,{...s.battle,curseTicks:0},allEnemies),'curse reduces real incoming attack');}
  if(spell.healing){assert.equal(effect.heals.length,5);for(const [i,hero]of s.heroes.entries()){const amount=Math.min(500,Math.round(E.stats(h).attack*1.2));assert.equal(s.battle.partyHp[i]-before.partyHp[i],amount);assert.equal(effect.heals.find(row=>row.id===hero.id).amount,amount);}}
 }
});
test('all active ranks improve real corresponding effects and SP stays separate from stat allocations',()=>{
 for(const [index,spell]of expected.entries()){
  const base=battle(index),trained=battle(index,5),plain=manual(base,index).attack.skill,strong=manual(trained,index).attack.skill;
  assert.equal(strong.trainingRank,5);
  if(spell.multiplier)assert(strong.damage>plain.damage,spell.name+' rank damage');
  if(spell.shield)assert(strong.shields[0].amount>plain.shields[0].amount,spell.name+' rank shield');
  if(spell.attackBuff)assert(strong.buffs[0].power>plain.buffs[0].power,spell.name+' rank buff');
  if(spell.curse)assert(strong.curse>plain.curse,spell.name+' rank curse');
  if(spell.healing)assert(strong.heals[0].amount>plain.heals[0].amount,spell.name+' rank heal');
 }
 const nodes=Tree.definitions(job);assert.equal(nodes.filter(n=>n.kind==='active').length,6);assert.equal(nodes.filter(n=>n.kind==='passive').length,3);
 isolated(({game})=>{
  game.transaction(()=>{const s=game.read(owner);s.heroes[0].level=35;game.write(owner,s);});const mission='recruit-barrier-mage';
  const claimed=game.action(owner,'barrier-sp-claim-character','claim-character',{id:mission}),heroId=claimed.state.heroes.find(h=>h.job===job).id;
  game.transaction(()=>{const s=game.read(owner),hero=s.heroes.find(h=>h.id===heroId);hero.level=100;Growth.sync(hero);game.write(owner,s);});
  const original=copy(game.read(owner).heroes.find(h=>h.id===heroId).statGrowth);
  for(let index=0;index<6;index++){const response=game.action(owner,'barrier-sp-invest-'+index,'skill-invest',{heroId,nodeId:job+'_skill_'+index,expectedRank:0});assert.equal(response.skillProgression.heroes.find(h=>h.heroId===heroId).spent,index+1);}
  const invested=game.read(owner).heroes.find(h=>h.id===heroId);assert.deepEqual(invested.statGrowth,original);assert.equal(Tree.budget(invested).available,93);
  const reset=game.action(owner,'barrier-sp-reset-request','skill-reset',{heroId});assert.equal(reset.skillProgression.heroes.find(h=>h.heroId===heroId).spent,0);assert.deepEqual(reset.state.heroes.find(h=>h.id===heroId).statGrowth,original);
 });
});
test('Lv35 mission is free, acquired once, idempotent, and retired classes stay blocked',()=>isolated(({game})=>{
 const mission=D.recruitMissions.find(m=>m.id==='recruit-barrier-mage');assert.equal(mission.job,job);assert(mission.conditions.some(c=>c.key==='level'&&c.target===35));
 game.transaction(()=>{const s=game.read(owner);s.heroes[0].level=34;game.write(owner,s);});assert.equal(Recruitment.missions(game.read(owner),Release).find(m=>m.id===mission.id).ready,false);
 assert.throws(()=>game.action(owner,'barrier-too-early-level','claim-character',{id:mission.id}),/조건/);
 game.transaction(()=>{const s=game.read(owner);s.heroes[0].level=35;game.write(owner,s);});const before=copy(game.read(owner)),items=game.db.prepare('SELECT * FROM items ORDER BY id').all();
 assert.equal(Recruitment.missions(before,Release).find(m=>m.id===mission.id).ready,true);
 const key='barrier-recruit-idempotent',first=game.action(owner,key,'claim-character',{id:mission.id}),hero=first.state.heroes.find(h=>h.job===job);
 assert(hero&&hero.uuid);assert.equal(hero.level,1);assert.equal(hero.tier,1);assert.equal(hero.source,'mission');assert.equal(first.state.heroes.filter(h=>h.job===job).length,1);assert(first.state.unlockedClasses.includes(job));
 assert.deepEqual(first.state.heroes.find(h=>h.id===before.heroes[0].id),before.heroes[0]);assert.deepEqual(first.state.party,before.party);assert.equal(first.state.gold,before.gold);assert.equal(first.state.essence,before.essence);assert.deepEqual(game.db.prepare('SELECT * FROM items ORDER BY id').all(),items);
 assert.deepEqual(game.action(owner,key,'claim-character',{id:mission.id}),first);assert.throws(()=>game.action(owner,'barrier-no-second-copy','claim-character',{id:mission.id}),/이미/);
 assert.equal(game.db.prepare("SELECT count(*) AS n FROM ledger WHERE type='hero_mission' AND json_extract(payload,'$.job')=?").get(job).n,1);
 game.transaction(()=>{const s=game.read(owner);s.heroes=s.heroes.filter(h=>h.job!==job);s.unlockedClasses=s.unlockedClasses.filter(id=>id!==job);s.retiredClasses=[...(s.retiredClasses||[]),job];game.write(owner,s);});assert.throws(()=>game.action(owner,'barrier-retired-reclaim','claim-character',{id:mission.id}),/영구 종료/);
}));
test('existing boss API accepts all six reservations and applies real manual effects once in memory',()=>{
 for(const [index,spell]of expected.entries())isolated(({game,context})=>{
  game.transaction(()=>{const s=game.read(owner),first=s.heroes[0];s.heroes=[job,'knight','priest','mage','shaman'].map((id,i)=>({...(i?{}:first),id:i+1,uuid:i?randomUUID():first.uuid,job:id,level:100,tier:1,xp:0,growth:0,cooldown:i?99:0,skillCursor:0,gear:{},skillRanks:{}}));s.party=s.heroes.map(h=>h.id);s.nextId=6;s.map='journey';s.stage=3;s.best=100;s.paused=true;s.hold=true;s.battle=null;s.events=[];for(const track of Object.values(s.adventure.tracks)){track.stage=3;track.cleared=99;}game.write(owner,s);});
  game.get(owner,context);const snapshot=copy(game.read(owner)),hero=snapshot.heroes[0],skillId=job+'_skill_'+index,choice={heroId:hero.id,heroUuid:hero.uuid,skillId};
  const enter=game.action(owner,'barrier-boss-entry-'+index,'boss-attempt',{verb:'enter',stage:100,difficulty:'hell',manualSkills:[choice]},context).bossAttempt;
  assert.equal(enter.status,'ACTIVE');assert.equal(enter.partySnapshot.length,5);assert.equal(enter.skillState[0].reservedSkillId,skillId);
  const args={verb:'manual-skill',attemptId:enter.attemptId,...choice,targetId:enter.battle.enemies[0].key},key='barrier-boss-cast-'+index;
  assert.throws(()=>game.action(owner,key+'-wrong-job','boss-attempt',{...args,skillId:'warrior_skill_0'},context),/예약/);
  const first=game.action(owner,key,'boss-attempt',args,context),run=first.bossAttempt,attack=run.events.at(-1).attacks[0];assert.equal(attack.manual,true);assert.equal(attack.swings,0);assert.equal(attack.skill.name,spell.name);assert(run.skillState[0].cooldown>0);assert.equal(run.connectedElapsedMs,0);
  if(spell.shield)assert(run.battle.partyShield.every(n=>n>0));if(spell.multiplier)assert(run.bossHp<enter.bossHp);if(spell.attackBuff)assert.equal(attack.skill.buffs.length,5);
  const sequence=Boss.read(game,owner,run.attemptId).sequence,replayed=game.action(owner,key,'boss-attempt',args,context);assert.equal(replayed.bossAction.replayed,true);assert.equal(replayed.bossAttempt.events.length,run.events.length);assert.equal(replayed.bossAttempt.bossHp,run.bossHp);assert.equal(Boss.read(game,owner,run.attemptId).sequence,sequence);
  assert.throws(()=>game.action(owner,key+'-extra','boss-attempt',args,context),/쿨타임/);const after=copy(game.read(owner));delete after.log;delete snapshot.log;assert.deepEqual(after,snapshot,'boss copy does not mutate saved hero or farming state');
  const terminal=game.action(owner,key+'-forfeit','boss-attempt',{verb:'forfeit',attemptId:run.attemptId},context).bossAttempt;assert.equal(terminal.status,'FORFEIT');assert.throws(()=>game.action(owner,key+'-late','boss-attempt',args,context),/종료|만료/,'ended attempt rejects new manual commands');
 });
});
