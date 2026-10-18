'use strict';
const {completeProfessorTutorial}=require('./professor-tutorial-test-helper.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const School=require('./school-system.js'),E=require('./engine.js'),Power=require('./combat-power.js'),Tree=require('./skill-tree-data.js'),C=require('./combat-effects.js');
const D=require('./loot-rules.js').install(require('./game-data.js')),release=require('./class-release.json');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const owner='local-player',clone=value=>JSON.parse(JSON.stringify(value));let cases=0;

// Every economy, item, fixture grant and HTTP request belongs to an isolated OS
// temporary database. This suite never opens the game's real data directory.
async function fixture(name,run){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-school-integration-')),file=path.join(dir,'fixture.sqlite');let now=1000000,server;
 const context={game:new Economy(file,{now:()=>now,rng:()=>.9}),setNow:value=>{now=value;},reopen(){this.game.close();this.game=new Economy(file,{now:()=>now,rng:()=>.9});},async http(){server=createGameServer({game:this.game});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return 'http://127.0.0.1:'+server.address().port;}};
 try{const pending=context.game.get(owner);assert.equal(pending.state.heroes.length,0);assert.equal(pending.starterSelection.status,'pending');const selected=context.game.action(owner,'school-integration-starter-choice','starter-select',{job:'warrior'});assert.deepEqual(selected.state.heroes.map(hero=>hero.job),['warrior']);completeProfessorTutorial(context.game,{advance:seconds=>{now+=seconds*1000;},keyPrefix:'school-integration-tutorial',initial:selected});edit(context.game,s=>{s.paused=true;s.lastTick=now;});await run(context);cases++;}
 catch(error){error.message=name+': '+error.message;throw error;}
 finally{try{if(server)await new Promise(resolve=>server.close(resolve));else context.game.close();}finally{assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()),'cleanup stays in the OS temporary directory');fs.rmSync(dir,{recursive:true,force:true});}}
}
function edit(game,fn){return game.transaction(()=>{const state=game.read(owner);fn(state);game.write(owner,state);return state;});}
function fund(game,n=1000){edit(game,s=>{School.ensure(s).materials.academy_token=n;});}
function upgrade(game,key,kind,id,expectedLevel){return game.action(owner,'school-'+key,'school-upgrade',{kind,id,expectedLevel});}
function stored(game){return {accounts:game.db.prepare('SELECT * FROM accounts ORDER BY id').all(),items:game.db.prepare('SELECT * FROM items ORDER BY id').all(),ledger:game.db.prepare('SELECT * FROM ledger ORDER BY id').all(),operations:game.db.prepare('SELECT * FROM operations ORDER BY owner,key').all()};}
function failed(game,key,args,pattern){const before=stored(game);assert.throws(()=>game.action(owner,'school-'+key,'school-upgrade',args),pattern);assert.deepEqual(stored(game),before,'failed school action rolls back settlement, currency and records');}
function identity(state){return {heroes:state.heroes.map(h=>({id:h.id,uuid:h.uuid,job:h.job,tier:h.tier,level:h.level,xp:h.xp,gear:clone(h.gear||{}),skillRanks:clone(h.skillRanks||{})})),party:clone(state.party),gold:state.gold,essence:state.essence,materials:clone(state.materials),retiredClasses:clone(state.retiredClasses||[]),fusionHistory:clone(state.fusionHistory||[]),stage:state.stage,best:state.best};}
function noHeroSchoolFields(state){for(const h of state.heroes)assert(!Object.keys(h).some(k=>/school|academy/i.test(k)),'account school modifiers are not persisted on hero '+h.job);}
function fixtureResearch(state,research){const school=School.ensure(state);school.buildings={training_ground:3,magic_lab:3};school.research={attack:0,health:0,skill_damage:0,...research};School.ensure(state);return state;}
function actualEvent(state){let event;E.tick(state,1,value=>{event=value;},()=>.9);assert(event,'battle emits an actual server combat event');return event;}
function combat(job,cursor=0,research={}){const state=E.fresh();state.version=2;state.map='damageboss';state.damageBoss={elapsed:0,damage:0,complete:false};state.paused=false;state.heroes=[{id:1,uuid:'school-combat-actor',job,tier:1,level:100,xp:0,growth:0,cooldown:0,skillCursor:cursor,gear:{},skillRanks:{}}];state.party=[1];fixtureResearch(state,research);E.tick(state,0);state.battle.partyHp[0]=1;return state;}
function row(view,kind,id){const value=view[kind==='building'?'buildings':'research'].find(entry=>entry.id===id);assert(value);return value;}

(async()=>{
 await fixture('legacy save migration and zero-resource default',async context=>{
  let game=context.game;
  edit(game,s=>{s.heroes[0].uuid='legacy-preserved-uuid';s.heroes[0].level=40;s.heroes[0].tier=4;s.heroes[0].xp=123;s.heroes[0].skillRanks={warrior_passive_attack:2};s.gold=4321;s.essence=77;s.materials={shard:9,sunstone:8,essence:7};s.retiredClasses=['rogue'];s.stage=19;s.best=25;});
  // Modern write() migrates eagerly. Construct the legacy fixture directly in
  // this temporary DB so constructor/read migration is actually exercised.
  game.transaction(()=>{const old=JSON.parse(game.db.prepare('SELECT state FROM accounts WHERE id=?').get(owner).state);delete old.school;game.db.prepare('UPDATE accounts SET state=? WHERE id=?').run(JSON.stringify(old),owner);});
  const raw=JSON.parse(game.db.prepare('SELECT state FROM accounts WHERE id=?').get(owner).state),original=identity(raw);
  assert.equal(raw.school,undefined,'fixture is genuinely a save without the new school field');context.reopen();game=context.game;
  const result=game.get(owner);assert.deepEqual(identity(result.state),original,'old progress, UUIDs, gear and retirements survive migration');
  assert.deepEqual(result.state.school,{version:1,revision:0,buildings:{training_ground:0,magic_lab:0},research:{attack:0,health:0,skill_damage:0},materials:{academy_token:0},bonuses:{attackPct:0,hpPct:0,skillDamagePct:0}});
  assert.equal(result.school.version,1);assert.equal(result.school.materials.academy_token,0);assert.equal(row(result.school,'building','training_ground').canUpgrade,false);
  const h=result.state.heroes[0],baseline=E.stats(clone(h));assert.deepEqual(E.stats(h),baseline,'zero research preserves existing equipment and SP stats');
  failed(game,'legacy-no-funds',{kind:'building',id:'training_ground',expectedLevel:0},/증표/);
  const before=stored(game);assert.throws(()=>game.action(owner,'school-forbidden-grant','school-grant',{academy_token:1000}));assert.deepEqual(stored(game),before,'there is no client-facing token grant action');noHeroSchoolFields(result.state);
 });

 await fixture('authoritative instant upgrade, costs, limits and retry',async ({game})=>{
  fund(game);edit(game,s=>{s.paused=false;E.tick(s,0);s.paused=true;s.battle.enemies[0].hp=Math.max(1,Math.floor(s.battle.enemies[0].max/2));s.battle.hp=s.battle.enemies.reduce((sum,enemy)=>sum+enemy.hp,0);s.battle.partyHp[0]=Math.max(1,Math.floor(s.battle.partyHp[0]/4));s.battle.partyShield[0]=3;s.battle.second=7;s.battle.hit=4;s.events=[{fixture:'old-event'}];});
  const original=game.read(owner),originalIdentity=identity(original),oldBattle=clone(original.battle);
  failed(game,'research-locked',{kind:'research',id:'attack',expectedLevel:0},/건물/);
  const invalid=[{}, {kind:'building',id:'missing',expectedLevel:0},{kind:'building',id:'training_ground',expectedLevel:'0'},{kind:'building',id:'training_ground',expectedLevel:.5},{kind:'building',id:'training_ground',expectedLevel:-1},{kind:'research',id:'__proto__',expectedLevel:0},{kind:'building',id:'training_ground',expectedLevel:0,cost:0},{kind:'building',id:'training_ground',expectedLevel:0,materials:{academy_token:99999}}];
  for(const [i,args]of invalid.entries())failed(game,'invalid-'+i,args);
  let result=upgrade(game,'building-once','building','training_ground',0);
  assert.equal(result.state.school.buildings.training_ground,1);assert.equal(result.state.school.materials.academy_token,990);assert.equal(result.state.school.revision,1);assert.deepEqual(result.state.battle,oldBattle,'building upgrades preserve the existing battle');assert.equal(row(result.school,'research','attack').canUpgrade,true);
  const persisted=stored(game);assert.deepEqual(upgrade(game,'building-once','building','training_ground',0),result);assert.deepEqual(stored(game),persisted,'same request charges and records only once');
  assert.throws(()=>upgrade(game,'building-once','building','training_ground',1),/요청 키/);failed(game,'stale-building',{kind:'building',id:'training_ground',expectedLevel:0},/변경/);
  result=upgrade(game,'attack-rank-one','research','attack',0);assert.equal(result.state.school.materials.academy_token,985);assert.equal(result.state.school.revision,2);assert.deepEqual(result.state.battle,oldBattle,'research preserves damaged enemies, party HP, shields and combat timing');assert.equal(result.state.school.bonuses.attackPct,1);assert.deepEqual(identity(result.state),originalIdentity);
  const researchRetry=upgrade(game,'attack-rank-one','research','attack',0);assert.deepEqual(researchRetry,result);assert.deepEqual(School.forHero(researchRetry.state.heroes[0]),School.forHero(result.state.heroes[0]),'a persisted idempotent response rebinds its shared account context');assert.deepEqual(E.stats(researchRetry.state.heroes[0]),E.stats(result.state.heroes[0]));
  const hpBefore=E.stats(result.state.heroes[0]).hp;result=upgrade(game,'health-preserves-combat','research','health',0);assert(E.stats(result.state.heroes[0]).hp>hpBefore,'health research immediately increases actual maximum HP');assert.deepEqual(result.state.battle,oldBattle,'health research gives no free healing and resets no enemies');
  upgrade(game,'attack-rank-two','research','attack',1);failed(game,'building-research-cap',{kind:'research',id:'attack',expectedLevel:2},/건물/);
  upgrade(game,'training-level-two','building','training_ground',1);upgrade(game,'training-level-three','building','training_ground',2);
  for(let rank=2;rank<6;rank++)upgrade(game,'attack-rank-'+(rank+1),'research','attack',rank);
  failed(game,'max-building',{kind:'building',id:'training_ground',expectedLevel:3},/최대/);failed(game,'max-research',{kind:'research',id:'attack',expectedLevel:6},/최대/);
  assert.equal(game.read(owner).school.materials.academy_token,1000-60-105-5,'only the configured next-level token costs were charged');
  edit(game,s=>{s.school.materials.academy_token=0;});failed(game,'insufficient-after-progress',{kind:'research',id:'health',expectedLevel:1},/증표/);
  edit(game,s=>{s.map='damageboss';s.damageBoss={elapsed:0,damage:0,complete:false};});failed(game,'challenge-building',{kind:'building',id:'magic_lab',expectedLevel:0},/60초/);failed(game,'challenge-research',{kind:'research',id:'health',expectedLevel:1},/60초/);
  const challengeView=game.get(owner).school;for(const status of [...challengeView.buildings,...challengeView.research]){assert.equal(status.canUpgrade,false);assert.match(status.reason,/60초/);}
  edit(game,s=>{s.damageBoss.complete=true;s.school.materials.academy_token=10;});const completedView=game.get(owner).school;assert.equal(row(completedView,'building','magic_lab').canUpgrade,true);result=upgrade(game,'challenge-completed-building','building','magic_lab',0);assert.equal(result.state.school.buildings.magic_lab,1,'school upgrade resumes once the real challenge is complete');
 });

 await fixture('all classes, party and bench share one nonaccumulating modifier',async ({game})=>{
  edit(game,s=>{const first=s.heroes[0];s.heroes=release.released.map((job,i)=>({id:i+1,uuid:'school-class-'+job,job,tier:job==='grandmaster'?10:3,level:100,xp:44,growth:0,cooldown:2,gear:i===0?clone(first.gear):{},skillRanks:{[job+'_passive_attack']:3,[job+'_passive_vitality']:2}}));s.party=s.heroes.slice(0,E.maxParty).map(h=>h.id);s.nextId=s.heroes.length+1;School.ensure(s).materials.academy_token=1000;});
  let result=game.get(owner);const preserved=identity(result.state),base=new Map(result.state.heroes.map(h=>[h.id,E.stats(clone(h))]));
  upgrade(game,'roster-training','building','training_ground',0);upgrade(game,'roster-attack','research','attack',0);upgrade(game,'roster-health','research','health',0);upgrade(game,'roster-lab','building','magic_lab',0);result=upgrade(game,'roster-skill','research','skill_damage',0);
  assert(result.state.heroes.length>result.state.party.length,'fixture includes actual bench heroes');
  for(const h of result.state.heroes){assert.deepEqual(E.stats(h),{attack:Math.round(base.get(h.id).attack*1.01),hp:Math.round(base.get(h.id).hp*1.01)},h.job+' receives the same final additive research percent');assert.deepEqual(School.forHero(h),{attackPct:1,hpPct:1,skillDamagePct:1});assert.equal(Tree.status(h).spent,5,'school does not consume individual SP');}
  assert.deepEqual(identity(result.state),preserved);noHeroSchoolFields(result.state);const expected=result.state.heroes.map(h=>E.stats(h));
  const local=game.read(owner);for(let repeat=0;repeat<10;repeat++){game.bonuses(owner,local);assert.deepEqual(local.heroes.map(h=>E.stats(h)),expected,'repeated bonus rebuilding never accumulates school effects');}
  for(let repeat=0;repeat<4;repeat++){const again=game.get(owner);assert.deepEqual(again.state.heroes.map(h=>E.stats(h)),expected,'repeated settlement and state reads never accumulate');assert.equal(again.state.school.materials.academy_token,result.state.school.materials.academy_token);noHeroSchoolFields(again.state);}
 });

 // Exercise real deterministic engine verdicts, rather than testing display labels.
 for(const job of release.released){const bound=combat(job),unbound=structuredClone(bound);delete unbound.school;assert.deepEqual(actualEvent(bound),actualEvent(unbound),job+' zero research preserves the complete existing combat event');}
 const baseAttack=actualEvent(combat('warrior')).attacks[0],trainedAttack=actualEvent(combat('warrior',0,{skill_damage:3})).attacks[0];
 assert(trainedAttack.skill.damage>baseAttack.skill.damage,'skill-damage research increases actual cast damage');assert(trainedAttack.damage>baseAttack.damage,'research affects actual damage applied to the target');assert.deepEqual(trainedAttack.damageComponents[0],baseAttack.damageComponents[0],'skill research leaves the normal-attack component unchanged');
 const basicBefore=combat('warrior'),basicAfter=combat('warrior',0,{skill_damage:3});basicBefore.heroes[0].cooldown=basicAfter.heroes[0].cooldown=5;assert.deepEqual(actualEvent(basicAfter),actualEvent(basicBefore),'skill-only research does not strengthen a noncasting basic attack');
 for(const [job,cursor,field]of [['priest',0,'heals'],['paladin',2,'shields'],['high_priest',2,'buffs']]){const a=actualEvent(combat(job,cursor)).attacks[0].skill,b=actualEvent(combat(job,cursor,{skill_damage:3})).attacks[0].skill;assert(a[field]?.length,job+' fixture triggers the real '+field+' skill');assert.deepEqual(b[field],a[field],'skill-damage research does not change '+field);}
 cases++;

 const cachedState=fixtureResearch({heroes:[{id:1,job:'paladin',tier:1,level:100,gear:{},skillRanks:{}}]},{}),cachedHero=cachedState.heroes[0],zeroProfile=Power.profile(cachedHero,E),rawHero=clone(cachedHero);
 assert.deepEqual(zeroProfile,Power.profile(rawHero,E),'bound zero-school and unbound solo profile agree');cachedState.school.materials.academy_token=100;
 School.upgrade(cachedState,{kind:'research',id:'attack',expectedLevel:0});assert(Power.score(cachedHero,E)>zeroProfile.total,'same hero reference invalidates the power cache after attack research');
 const beforeHealth=Power.score(cachedHero,E);School.upgrade(cachedState,{kind:'research',id:'health',expectedLevel:0});assert(Power.score(cachedHero,E)>beforeHealth,'health research reaches the survivability rating');
 const beforeSkill=Power.score(cachedHero,E),beforeSkills=Power.learnedSkills(cachedHero,E);School.upgrade(cachedState,{kind:'research',id:'skill_damage',expectedLevel:0});assert(Power.score(cachedHero,E)>beforeSkill,'skill research reaches the rating and cache');
 assert(Power.learnedSkills(cachedHero,E).some((sk,i)=>sk.multiplier>beforeSkills[i].multiplier),'rating evaluates school-enhanced learned skills');assert.deepEqual(Power.profile(rawHero,E),zeroProfile,'school context never leaks to another unbound hero');
 const sameContext=School.inherit(cachedHero,clone(cachedHero));assert.deepEqual(E.stats(sameContext),E.stats(cachedHero));assert.equal(Power.score(sameContext,E),Power.score(cachedHero,E),'cloned solo calculations inherit explicit account context');cases++;

 // Rating also creates a separate defender clone. A normal power increase can
 // pass even when that clone loses the account's HP-dependent reduction cap.
 const defenseState=fixtureResearch({heroes:[{id:73,uuid:'school-defense-context',job:'warrior',tier:4,level:123,gear:{},skillRanks:{},itemEffects:{stats:{damage_reduction_flat:1000000},procs:[]}}]},{health:6}),defenseHero=defenseState.heroes[0],researchedHp=E.stats(defenseHero).hp,plainHp=E.stats(clone(defenseHero)).hp;
 assert.equal(researchedHp,Math.round(plainHp*1.06));const rawIncoming=Math.max(20,E.stats({id:defenseHero.id,job:defenseHero.job,tier:defenseHero.tier,level:defenseHero.level}).hp*.2),expectedTaken=Math.max(0,Math.round(rawIncoming)-Math.min(researchedHp*.1,Math.round(rawIncoming)));
 const battleProbe=()=>({partyHp:[researchedHp],partyShield:[0],itemEvents:[],enemies:[]}),unboundDefender=clone(defenseHero),lostContext=C.incoming({combatTime:0},battleProbe(),unboundDefender,0,[unboundDefender],E,rawIncoming,'physical',()=>1);
 assert.notEqual(lostContext.damage,expectedTaken,'fixture exposes the old missing-context defender bug, rather than merely observing a higher rating');
 const originalIncoming=C.incoming,defenseBefore=clone(defenseHero);let defenderCalls=0;
 try{
  C.incoming=function(state,battle,hero,index,active,engine,raw,element,rng){
   defenderCalls++;assert.notEqual(hero,defenseHero,'rating samples its isolated defender clone');assert.equal(School.forHero(hero).hpPct,6,'rating defender keeps the account research context');assert.equal(engine.stats(hero).hp,researchedHp,'flat reduction uses the actual researched maximum HP');
   const result=originalIncoming(state,battle,hero,index,active,engine,raw,element,rng);assert.equal(result.damage,expectedTaken,'actual incoming verdict caps flat reduction at researched HP * 10%');return result;
  };
  Power.profile(defenseHero,E);assert(defenderCalls>0,'fresh rating actually exercises the incoming verdict, not a cached result');
 }finally{C.incoming=originalIncoming;}
 assert.equal(C.incoming,originalIncoming);assert.deepEqual(defenseHero,defenseBefore,'rating samples never modify the actual hero');cases++;

 await fixture('new mission and hidden heroes, fusion and retirement',async ({game})=>{
  edit(game,s=>{s.kills=30;s.progress.bosses=1;s.gold=2000;fixtureResearch(s,{attack:2,health:2,skill_damage:2});});
  let result=game.action(owner,'school-new-knight-mission','claim-character',{id:'recruit-knight'});const knight=result.state.heroes.find(h=>h.job==='knight');assert(knight?.uuid);assert.equal(knight.level,1);
  result=game.action(owner,'school-new-priest-mission','claim-character',{id:'recruit-priest'});
  result=game.action(owner,'school-new-hidden-summon','summon',{banner:'hidden',count:1});const hidden=result.state.heroes.find(h=>D.jobs[h.job].acquisition==='hidden');assert(hidden?.uuid);assert.equal(hidden.level,1);assert.equal(result.state.gold,1760,'research adds no hidden summoning price or paid entitlement');
  for(const h of result.state.heroes){const base=E.stats(clone(h));assert.deepEqual(E.stats(h),{attack:Math.round(base.attack*1.02),hp:Math.round(base.hp*1.02)},'newly acquired '+h.job+' inherits existing account research');}
  const retiredJobs=['warrior','knight','priest'],equipment=Object.values(result.state.heroes.find(h=>h.job==='warrior').gear);
  edit(game,s=>{for(const h of s.heroes)if(retiredJobs.includes(h.job)){h.tier=9;h.level=100;}s.party=s.heroes.map(h=>h.id).slice(0,E.maxParty);});
  const beforeFusion=game.read(owner).school;result=game.action(owner,'school-fusion-real-recipe','fusion',{id:D.fusionRecipes[0].id});const dragon=result.state.heroes.find(h=>h.job==='grandmaster');assert(dragon?.uuid);assert.equal(dragon.tier,10);assert.equal(dragon.level,100);assert.deepEqual(dragon.gear,{});assert.deepEqual(result.state.school,beforeFusion);
  const base=E.stats(clone(dragon));assert.deepEqual(E.stats(dragon),{attack:Math.round(base.attack*1.02),hp:Math.round(base.hp*1.02)},'fusion output receives research once after its class passive');
  for(const job of retiredJobs){assert(result.state.retiredClasses.includes(job));assert(!result.state.heroes.some(h=>h.job===job));}for(const id of equipment){assert.equal(game.item(owner,id).state,'inventory');assert.equal(game.item(owner,id).bound,1);}
  const before=stored(game);assert.throws(()=>game.action(owner,'school-no-retired-recruit','claim-character',{id:'recruit-knight'}),/영구 종료/);assert.deepEqual(stored(game),before);noHeroSchoolFields(result.state);
 });

 await fixture('equipment comparison, automatic gear, stale research quote',async ({game})=>{
  edit(game,s=>{s.heroes[0].level=60;s.heroes[0].skillRanks={warrior_passive_attack:3};fixtureResearch(s,{attack:1,health:1,skill_damage:1});s.school.materials.academy_token=100;});
  const incoming=game.createItem(owner,'iron_blade','school-equipment-fixture',false);game.db.prepare('UPDATE items SET enhance=10,options=? WHERE id=?').run(JSON.stringify({schema:2,affixes:[{id:'attack_pct',value:15},{id:'skill_damage',value:20}]}),incoming.id);
  let snapshot=game.get(owner),h=snapshot.state.heroes[0],before=stored(game),comparison=game.compare(owner,incoming.id,h.id);
  assert.deepEqual(stored(game),before,'equipment comparison is still read-only');assert.equal(comparison.beforePower.total,Power.score(h,E));assert.deepEqual(comparison.before,E.stats(h));assert(comparison.afterPower.total>comparison.beforePower.total);
  const quote=game.quote(owner,{mode:'auto-equip',heroId:h.id});assert(quote.changes.some(change=>change.incoming.id===incoming.id));assert.equal(quote.beforePower.total,comparison.beforePower.total);assert.equal(quote.afterPower.total,comparison.afterPower.total,'candidate clones retain the same account research as equipment compare');
  upgrade(game,'invalidate-equipment-quote','research','attack',1);before=stored(game);assert.throws(()=>game.action(owner,'school-old-auto-quote-rejected','auto-equip',{quoteId:quote.id}),/바뀌|변경/);assert.deepEqual(stored(game),before,'research-stale recommendation changes no item or currency');assert.equal(game.item(owner,incoming.id).state,'inventory');
  const fresh=game.quote(owner,{mode:'auto-equip',heroId:h.id});snapshot=game.action(owner,'school-fresh-auto-quote-apply','auto-equip',{quoteId:fresh.id});h=snapshot.state.heroes[0];assert.equal(h.gear.weapon,incoming.id);assert.equal(Power.score(h,E),fresh.afterPower.total,'applied recommendation matches the actual researched hero');assert.equal(game.item(owner,incoming.id).bound,1);
  comparison=game.compare(owner,incoming.id,h.id);assert.deepEqual(comparison.before,comparison.after);assert.equal(comparison.beforePower.total,comparison.afterPower.total);assert.equal(comparison.afterPower.total,fresh.afterPower.total);
 });

 await fixture('reconnect retains research, materials and ordinary progression',async context=>{
  let game=context.game;fund(game);edit(game,s=>{s.heroes[0].level=60;s.heroes[0].skillRanks={warrior_skill_0:2,warrior_passive_attack:1};s.retiredClasses=['rogue'];s.materials={shard:12,essence:34,sunstone:56};});
  upgrade(game,'persist-training','building','training_ground',0);upgrade(game,'persist-lab','building','magic_lab',0);upgrade(game,'persist-attack','research','attack',0);upgrade(game,'persist-health','research','health',0);upgrade(game,'persist-skill','research','skill_damage',0);
  const before=game.get(owner),ids=identity(before.state),stats=E.stats(before.state.heroes[0]),power=Power.score(before.state.heroes[0],E),skill=E.skill(before.state.heroes[0]);context.reopen();game=context.game;
  const after=game.get(owner);assert.deepEqual(after.state.school,before.state.school);assert.deepEqual(identity(after.state),ids);assert.deepEqual(E.stats(after.state.heroes[0]),stats);assert.equal(Power.score(after.state.heroes[0],E),power);assert.deepEqual(E.skill(after.state.heroes[0]),skill);assert.deepEqual(after.school,{...School.view(after.state),acquisition:require('./school-rewards.cjs').view(after.state),professorMission:require('./school-missions.cjs').view(after.state),professorMissions:require('./school-missions.cjs').chainView(after.state,game.releaseConfig)});noHeroSchoolFields(after.state);
 });

 await fixture('HTTP authority and duplicate request retries',async context=>{
  const game=context.game;fund(game);upgrade(game,'http-training-fixture','building','training_ground',0);const base=await context.http();
  const body={key:'school-http-duplicate-request',type:'school-upgrade',args:{kind:'research',id:'attack',expectedLevel:0}},headers={'Origin':base,'Content-Type':'application/json'};
  assert.equal((await fetch(base+'/api/action',{method:'POST',headers,body:JSON.stringify(body)})).status,401);
  const initial=await fetch(base+'/api/state'),cookie=initial.headers.get('set-cookie').split(';')[0],state=await initial.json();assert.equal(initial.status,200);assert.equal(state.school.bonuses.attackPct,0);
  const post=(payload,origin=base)=>fetch(base+'/api/action',{method:'POST',headers:{...headers,Cookie:cookie,Origin:origin},body:JSON.stringify(payload)});
  const before=stored(game);assert.equal((await post(body,'https://invalid.example')).status,403);assert.equal((await post({...body,key:'school-http-invalid-cost',args:{...body.args,cost:0}})).status,400);assert.deepEqual(stored(game),before,'invalid HTTP attempts preserve authoritative state');
  const responses=await Promise.all([post(body),post(body)]);assert(responses.every(response=>response.status===200));const values=await Promise.all(responses.map(response=>response.json()));assert.deepEqual(values[0],values[1],'concurrent transport retry returns the stored original response');
  assert.equal(values[0].state.school.research.attack,1);assert.equal(values[0].state.school.materials.academy_token,985);assert.equal(game.db.prepare('SELECT count(*) AS n FROM operations WHERE owner=? AND key=?').get(owner,body.key).n,1);assert.equal(game.db.prepare("SELECT count(*) AS n FROM ledger WHERE owner=? AND operation=? AND type='school-upgrade'").get(owner,body.key).n,1);
  const retryBefore=stored(game);assert.equal((await post({...body,args:{...body.args,expectedLevel:1}})).status,400);assert.equal((await post({...body,key:'school-http-stale-new-key'})).status,400);assert.deepEqual(stored(game),retryBefore);
  assert.equal((await fetch(base+'/api/school-grant',{method:'POST',headers:{...headers,Cookie:cookie},body:JSON.stringify({academy_token:1000})})).status,404,'no HTTP grant endpoint exists');
  const loaded=await(await fetch(base+'/api/state',{headers:{Cookie:cookie}})).json();School.bind(loaded.state);assert.deepEqual(School.forHero(loaded.state.heroes[0]),loaded.school.bonuses,'serialized snapshot can bind the same shared browser context');assert.equal(loaded.state.school.research.attack,1);assert.equal(loaded.state.school.materials.academy_token,985);
  const competing={type:'school-upgrade',args:{kind:'research',id:'health',expectedLevel:0}},competingResponses=await Promise.all([post({...competing,key:'school-http-distinct-first'}),post({...competing,key:'school-http-distinct-second'})]);
  assert.deepEqual(competingResponses.map(response=>response.status).sort(),[200,400],'distinct requests for the same expected level cannot both spend or upgrade');assert.equal(game.read(owner).school.research.health,1);assert.equal(game.read(owner).school.materials.academy_token,980);assert.equal(game.db.prepare("SELECT count(*) AS n FROM ledger WHERE owner=? AND operation IN (?,?) AND type='school-upgrade'").get(owner,'school-http-distinct-first','school-http-distinct-second').n,1);
  // Wallet injection is restricted to this explicit race fixture. Ordinary
  // acquisition is covered separately from the untouched zero-token starter.
  edit(game,s=>{s.school.materials.academy_token=20;});const walletResponses=await Promise.all([post({key:'school-http-wallet-training',type:'school-upgrade',args:{kind:'building',id:'training_ground',expectedLevel:1}}),post({key:'school-http-wallet-magic-lab',type:'school-upgrade',args:{kind:'building',id:'magic_lab',expectedLevel:0}})]);
  assert.deepEqual(walletResponses.map(response=>response.status).sort(),[200,400],'two competing facilities cannot spend the same insufficient wallet');const walletState=game.read(owner);assert([0,10].includes(walletState.school.materials.academy_token));assert.equal((walletState.school.buildings.training_ground===2?1:0)+(walletState.school.buildings.magic_lab===1?1:0),1);assert.equal(game.db.prepare("SELECT count(*) AS n FROM ledger WHERE owner=? AND operation IN (?,?) AND type='school-upgrade'").get(owner,'school-http-wallet-training','school-http-wallet-magic-lab').n,1);
 });
 console.log('PASS school integration:',cases,'groups; legacy migration, strict server costs/caps, instant upgrades, atomic retries, challenge lock, 13-class party/bench effects, no accumulation, real skill-only damage, rating/cache/context and researched-HP defender cap, new acquisition and fusion, gear compare/auto/stale quotes, reconnect and isolated HTTP authority');
})().catch(error=>{console.error(error);process.exitCode=1;});
