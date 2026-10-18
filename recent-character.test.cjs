'use strict';
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),{randomUUID}=require('node:crypto');
const D=require('./game-data'),Install=require('./recent-character-data'),E=require('./engine'),R=require('./recruitment.cjs'),P=require('./progression.cjs'),G=require('./gacha.cjs'),SD=require('./sd-character-motion'),Raphael=require('./raphael-motion'),release=require('./class-release.json');
const jobs=Object.keys(Install.definitions),old={HighPriestData:require('./high-priest-data'),RPGCharacterData:require('./rpg-character-data')};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'backups/recent-packs-20261012/game-data.js'),'utf8'),old);
for(const [job,def]of Object.entries(old.GameData.jobs))assert.equal(JSON.stringify(D.jobs[job]),JSON.stringify(def),'existing class definition changed: '+job);
for(const mission of old.GameData.recruitMissions)assert.equal(JSON.stringify(D.recruitMissions.find(m=>m.id===mission.id)),JSON.stringify(mission),'existing mission changed: '+mission.id);
const installed=Install.install(old.GameData),once=JSON.stringify(installed);Install.install(installed);assert.equal(JSON.stringify(installed),once,'install must be idempotent');
const originalRelease=JSON.parse(fs.readFileSync(path.join(__dirname,'backups/recent-packs-20261012/class-release.json'),'utf8'));assert(originalRelease.released.every(job=>release.released.includes(job)));assert.equal(release.banners.join(),originalRelease.banners.join());
const catalog=G.catalog(release);for(const job of jobs){assert(catalog.classes.some(c=>c.id===job&&c.acquisition==='mission'));assert(catalog.banners.every(b=>!b.pool.includes(job)));}
function fixture(job,cursor){const s=E.fresh();s.version=2;s.stage=10;s.heroes=[job,'warrior'].map((job,i)=>({...E.fresh().heroes[0],id:i+1,job,level:100,tier:1,cooldown:i===0?0:100,skillCursor:i===0?cursor:0,flatHp:5000}));s.party=[1,2];s.battle=null;E.tick(s,0);s.battle.enemies.forEach(e=>{e.hp=e.max=1e9;e.nextAttackAt=1;});s.battle.hp=s.battle.max=s.battle.enemies.reduce((n,e)=>n+e.hp,0);s.battle.partyHp=s.heroes.map(h=>Math.floor(E.stats(h).hp*.5));return s;}
function tick(s){let event;E.tick(s,1,e=>event=e,()=>.99);return event;}
let spellsChecked=0;
for(const job of jobs){
 const definition=Install.definitions[job],spells=D.skills[job].spells,motion=job==='raphael'?Raphael:SD;
 assert.equal(D.jobs[job].acquisition,'mission');assert.equal(D.jobs[job].titles.length,9);assert.equal(P.automaticTier({job,tier:1,level:300}),7);assert.equal(P.status({best:1000,crafted:10},{job,tier:9,level:300}).next,null);assert(release.released.includes(job));
 const sourceActions=Object.keys(motion.clips(job)).filter(name=>name.startsWith('skill_')||name.startsWith('ultimate_'));assert.deepEqual([...spells.map(s=>s.animation)].sort(),sourceActions.sort(),'every authored spell/ultimate must have a runtime definition');
 assert(E.skill({job,level:1,skillCursor:0}).animation,'Lv1 has an unlocked skill');
 const mission=D.recruitMissions.find(m=>m.job===job);assert.equal(mission.id,definition.mission);assert.deepEqual(mission.conditions,[{key:'level',target:definition.level}]);
 for(const level of [definition.level-1,definition.level]){const s=E.fresh();s.heroes[0].level=level;assert.equal(R.missions(s,release).find(m=>m.job===job).ready,level===definition.level);}
 const retired=E.fresh();retired.heroes[0].level=100;retired.retiredClasses=[job];assert.throws(()=>R.validate(retired,release,mission.id),/영구 종료/);
 for(let cursor=0;cursor<spells.length;cursor++){
  const s=fixture(job,cursor),event=tick(s),attack=event.attacks.find(a=>a.job===job),spell=spells[cursor];
  assert.equal(attack.skill.animation,spell.animation);assert.equal(s.heroes[0].skillCursor,cursor+1);assert.equal(motion.action(job,attack),spell.animation);
  assert(attack.impacts.length>0,'existing normal attack remains active');
  if(spell.multiplier)assert(attack.skill.damage>0);if(spell.healing)assert(attack.skill.heals.length>0);if(spell.shield)assert.equal(attack.skill.shields.length,2);if(spell.attackBuff)assert.equal(attack.skill.buffs.length,2);if(spell.bindSeconds)assert.equal(attack.skill.bindings.length,1);
  if(spell.revive){const revived=fixture(job,cursor);revived.battle.partyHp[1]=0;const revivedAttack=tick(revived).attacks.find(a=>a.job===job);assert(revivedAttack.skill.heals.some(h=>h.id===2&&h.revived));assert(revived.battle.partyHp[1]>0);}
  const duration=motion.packetDuration(event,900),copy=JSON.stringify(event),marker=duration*.48,mem=new Map(),visual={...event,start:0,token:cursor+1,duration};
  assert.equal(motion.pose(s.heroes[0],{x:0,y:0},visual,1,marker,mem,{}).frame,motion.impact(job,spell.animation));assert.equal(JSON.stringify(event),copy);
  spellsChecked++;
 }
}
const {Economy}=require('./economy.cjs'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-recent-characters-')),file=path.join(dir,'fixture.sqlite');let game=new Economy(file,{now:()=>fixtureClock,rng:()=>.99});
try{prepareProfessorAccount(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-recent-character'});
 for(const job of jobs){
  const definition=Install.definitions[job],s=game.read('local-player');s.heroes[0].level=definition.level;s.paused=true;game.bonuses('local-player',s);game.write('local-player',s);
  const oldHeroes=JSON.stringify(s.heroes),oldItems=game.snapshot('local-player',s).items,oldGold=s.gold,key=randomUUID(),result=game.action('local-player',key,'claim-character',{id:definition.mission}),added=result.state.heroes.find(h=>h.job===job);
  assert(added?.uuid);assert.equal(added.source,'mission');assert.equal(added.tier,1);assert.equal(added.level,1);assert.equal(JSON.stringify(result.state.heroes.slice(0,-1)),oldHeroes);assert.equal(result.state.gold,oldGold);assert.deepEqual(result.items,oldItems);
  assert.deepEqual(game.action('local-player',key,'claim-character',{id:definition.mission}),result);assert.throws(()=>game.action('local-player',randomUUID(),'claim-character',{id:definition.mission}),/이미/);
  const deployed=game.action('local-player',randomUUID(),'deploy',{id:added.id});assert(deployed.state.party.includes(added.id));assert(deployed.state.party.includes(1));
 }
 const before=game.read('local-player'),savedHeroes=JSON.stringify(before.heroes),savedItems=game.snapshot('local-player',before).items;game.close();game=new Economy(file,{now:()=>fixtureClock,rng:()=>.99});const after=game.read('local-player');assert.equal(JSON.stringify(after.heroes),savedHeroes);assert.deepEqual(game.snapshot('local-player',after).items,savedItems);assert(jobs.every(job=>after.unlockedClasses.includes(job)));
 const missions=game.snapshot('local-player',after).recruitMissions,expected=D.recruitMissions.filter(m=>!release.activeOnly||release.released.includes(m.job));assert.deepEqual(missions.map(m=>m.id).sort(),expected.map(m=>m.id).sort(),'published mission list derives from definitions/release rather than a hard-coded count');
}finally{game.close();assert(path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep),'cleanup must remain in the temporary directory');fs.rmSync(dir,{recursive:true,force:true});}
console.log(`PASS recent classes: ${jobs.length} separate normal 1–9 classes, ${spellsChecked} source animations/server spells and impact phases, unchanged existing definitions/missions, mission thresholds, permanent/idempotent recruitment, hidden-only gacha, deployment, equipment/save/restart preservation and retired-class blocking.`);
