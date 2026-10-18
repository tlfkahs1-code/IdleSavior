'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {Economy}=require('./economy.cjs'),Boss=require('./boss-attempts.cjs'),E=require('./engine.js');
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
const owner='local-player',copy=value=>JSON.parse(JSON.stringify(value));
let serial=0;

// Only boundary fixtures below alter test stats/tracks. They are OS-temp DBs.
// No attempt's HP, outcome or completion state is injected for win/loss tests.
function fixture(run,{strength='balanced',five=true}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-boss-phase1-')),file=path.join(dir,'fixture.sqlite');
 let now=1000000,game=new Economy(file,{now:()=>now,rng:()=>.99});
 const context={executionId:randomUUID(),sessionId:'isolated-auth-session'};
 const ctx={get game(){return game;},owner,context,dir,file,get now(){return now;},advance(ms){now+=ms;},
  request(verb,args={},key){return game.action(owner,key||'boss-phase1-'+(++serial)+'-'+randomUUID(),'boss-attempt',{verb,...args},context);},
  state(c=context){return game.get(owner,c);},
  reopen(){game.close();game=new Economy(file,{now:()=>now,rng:()=>.99});}
 };
 try{
  prepareProfessorAccount(game,{advance:seconds=>{now+=seconds*1000;},keyPrefix:'boss-fixture-professor'});
  game.transaction(()=>{
   const s=game.read(owner),first=s.heroes[0],level=strength==='strong'?200:1,tier=strength==='strong'?9:1;
   s.heroes=(five?['warrior','knight','priest','mage','shaman']:['warrior']).map((job,index)=>index===0?{...first,level,tier}:{id:index+1,uuid:randomUUID(),job,level,tier,xp:0,growth:0,cooldown:3,gear:{},skillRanks:{}});
   s.party=s.heroes.map(hero=>hero.id);s.nextId=s.heroes.length+1;s.stage=3;s.best=100;s.map='journey';s.paused=true;s.hold=true;s.battle=null;s.events=[];s.lastTick=now;
   s.adventure.difficulty='hell';for(const track of Object.values(s.adventure.tracks)){track.stage=3;track.cleared=99;}
   game.write(owner,s);
  });
  // Normalize derived equipment/SP fields through the real pre-entry state path.
  // Preserve assertions below still compare every hero field, including cooldown.
  ctx.state();return run(ctx);
 }finally{game.close();assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});}
}
function preserved(game){const s=game.read(owner);return copy({heroes:s.heroes,party:s.party,gold:s.gold,essence:s.essence,materials:s.materials,school:s.school,kills:s.kills,progress:s.progress,stage:s.stage,best:s.best,map:s.map,adventure:s.adventure,hold:s.hold,paused:s.paused,items:game.db.prepare('SELECT * FROM items ORDER BY id').all()});}
function enter(ctx,stage=50,difficulty='normal'){return ctx.request('enter',{stage,difficulty}).bossAttempt;}
function heartbeat(ctx,attemptId){return ctx.request('heartbeat',{attemptId}).bossAttempt;}
function finishNaturally(ctx,run,max=200){
 let current=run;for(let n=0;n<max&&current.status==='ACTIVE';n++){ctx.advance(1000);current=heartbeat(ctx,run.attemptId);}return current;
}
function resultRows(game,id){return game.db.prepare("SELECT * FROM ledger WHERE type='boss_attempt_result' AND operation=?").all('boss-attempt-'+id);}

test('entry binds an existing reachable boss, five UUIDs and difficulty; duplicate entry is blocked',()=>fixture(ctx=>{
 const baseline=preserved(ctx.game),key='boss-entry-idempotency-'+randomUUID(),args={verb:'enter',stage:50,difficulty:'nightmare'};
 const first=ctx.game.action(owner,key,'boss-attempt',args,ctx.context),run=first.bossAttempt;
 assert.equal(run.status,'ACTIVE');assert.equal(run.partySnapshot.length,5);assert.deepEqual(run.partySnapshot.map(hero=>hero.position),['front','front','rear','rear','rear']);
 assert.equal(run.difficulty,'nightmare');assert.equal(run.playerId,owner);assert(run.bossId);assert.equal(run.bossHp,run.bossMaxHp);assert(run.bossHp>0);
 const replay=ctx.game.action(owner,key,'boss-attempt',args,ctx.context);assert.equal(replay.bossAttempt.attemptId,run.attemptId);assert.equal(replay.bossAction.replayed,true);
 assert.throws(()=>ctx.request('enter',{stage:50,difficulty:'normal'}),/도전이 있습니다/);
 assert.equal(ctx.game.db.prepare('SELECT count(*) n FROM boss_attempts').get().n,1);
 assert.throws(()=>ctx.game.action(owner,key,'boss-attempt',{...args,stage:40},ctx.context),/같은 요청 키/);
 assert.deepEqual(preserved(ctx.game),baseline);
}));

test('startup repairs legacy hero UUIDs without changing progress and allows boss entry',()=>fixture(ctx=>{
 ctx.game.transaction(()=>{
  const s=ctx.game.read(owner);
  s.heroes[0].uuid='legacy-identity';
  delete s.heroes[1].uuid;
  s.heroes[3].uuid=s.heroes[2].uuid;
  s.unlockedClasses=s.heroes.map(hero=>hero.job);
  ctx.game.write(owner,s);
 });
 const before=ctx.game.read(owner),withoutUuids=value=>{const result=copy(value);for(const hero of result.heroes)delete hero.uuid;return result;};
 ctx.reopen();
 const after=ctx.game.read(owner),uuids=after.heroes.map(hero=>hero.uuid);
 assert.deepEqual(withoutUuids(after),withoutUuids(before));
 assert(uuids.every(value=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)));
 assert.equal(new Set(uuids).size,uuids.length);
 assert.equal(after.heroes[2].uuid,before.heroes[2].uuid,'an already valid identity stays stable');
 const run=enter(ctx,50);
 assert.equal(run.status,'ACTIVE');assert.equal(run.partySnapshot.length,5);
 assert.deepEqual(run.partySnapshot.map(hero=>hero.heroId),before.party);
}));

test('entry rejects non-boss rounds, unreachable rounds, locked difficulties, fabricated bosses and missing sessions',()=>fixture(ctx=>{
 assert.throws(()=>ctx.request('enter',{stage:3,difficulty:'normal'}),/보스 라운드/);
 assert.throws(()=>ctx.request('enter',{stage:110,difficulty:'normal'}),/도달하지 않은/);
 assert.throws(()=>ctx.request('enter',{stage:50,difficulty:'normal',bossId:'invented-boss'}),/실제 보스/);
 assert.throws(()=>ctx.game.action(owner,'boss-no-session-'+randomUUID(),'boss-attempt',{verb:'enter',stage:50,difficulty:'normal'}),/실행 세션/);
 ctx.game.transaction(()=>{const s=ctx.game.read(owner);s.best=1;for(const row of Object.values(s.adventure.tracks))row.cleared=0;ctx.game.write(owner,s);});
 assert.throws(()=>ctx.request('enter',{stage:5,difficulty:'hell'}),/해금되지 않은/);
 assert.equal(ctx.game.db.prepare('SELECT count(*) n FROM boss_attempts').get().n,0);
}));

test('real five-character engine attacks confirm victory once without ordinary rewards or progress',()=>fixture(ctx=>{
 const baseline=preserved(ctx.game),run=enter(ctx,10),result=finishNaturally(ctx,run);
 assert.equal(result.status,'VICTORY');assert.equal(result.resultReason,'boss_defeated');assert.equal(result.bossHp,0);assert.equal(result.screen,'RESULT');
 assert(result.events.some(event=>event.attacks.some(attack=>attack.damage>0)),'the real engine emitted damaging attacks');
 assert.equal(result.rewardStatus,'NOT_CONNECTED');assert.deepEqual(result.rewards,[]);assert.equal(resultRows(ctx.game,run.attemptId).length,1);
 ctx.advance(3600000);const refreshed=ctx.state({...ctx.context,executionId:randomUUID()}).bossAttempt;
 assert.equal(refreshed.status,'VICTORY');assert.equal(refreshed.finishedAt,result.finishedAt);
 ctx.request('forfeit',{attemptId:run.attemptId});ctx.request('disconnect',{attemptId:run.attemptId});
 assert.throws(()=>ctx.request('claim',{attemptId:run.attemptId}),/명령/);
 assert.throws(()=>ctx.request('result',{attemptId:run.attemptId,winner:'player'}),/인자/);
 assert.equal(resultRows(ctx.game,run.attemptId).length,1);assert.deepEqual(preserved(ctx.game),baseline);
},{strength:'strong'}));

test('temporary boss preview health scales to party power without changing saved hunting state',()=>fixture(ctx=>{
 const baseline=preserved(ctx.game),run=enter(ctx,50,'nightmare');
 assert.equal(run.healthTuning.mode,'temporary_party_scaled');
 assert.equal(run.healthTuning.attackCycles,Boss.config.previewPartyAttackCycles);
 assert(run.bossMaxHp>=run.healthTuning.partyAttack*Boss.config.previewPartyAttackCycles);
 assert.equal(run.battle.max,run.battle.enemies.reduce((sum,enemy)=>sum+enemy.max,0));
 assert.deepEqual(preserved(ctx.game),baseline);
},{strength:'strong'}));

test('temporary preview scaling also covers the unlocked Corruption boss at the final stage',()=>fixture(ctx=>{
 ctx.game.transaction(()=>{
  const s=ctx.game.read(owner);s.stage=50000;s.best=50000;s.adventure.difficulty='corruption';
  for(const track of Object.values(s.adventure.tracks)){track.stage=50000;track.cleared=49999;}
  ctx.game.write(owner,s);
 });
 const baseline=preserved(ctx.game),run=enter(ctx,50000,'corruption');
 assert.equal(run.status,'ACTIVE');assert.equal(run.difficulty,'corruption');assert.equal(run.stage,50000);
 assert.equal(run.healthTuning.mode,'temporary_party_scaled');
 assert.equal(run.healthTuning.attackCycles,Boss.config.previewPartyAttackCycles);
 assert(run.bossMaxHp>=run.healthTuning.partyAttack*Boss.config.previewPartyAttackCycles);
 const entered=ctx.game.read(owner),party=entered.heroes.filter(hero=>run.partySnapshot.some(member=>member.heroId===hero.id));
 const largestExistingHit=Math.max(...party.flatMap(hero=>E.activeSkills(hero).map(skill=>Math.ceil(E.stats(hero).attack*(skill.multiplier||1)*Math.max(1,skill.hits||1)))));
 assert(run.bossMaxHp>largestExistingHit,'a single existing basic or active skill hit cannot immediately clear the preview boss');
 assert.equal(run.battle.max,run.battle.enemies.reduce((sum,enemy)=>sum+enemy.max,0));
 assert.deepEqual(preserved(ctx.game),baseline);
},{strength:'strong'}));

test('real incoming attacks defeat the temporary party without damaging permanent characters',()=>fixture(ctx=>{
 const baseline=preserved(ctx.game),run=enter(ctx,100),result=finishNaturally(ctx,run);
 assert.equal(result.status,'DEFEAT');assert.equal(result.resultReason,'party_defeated');assert(result.battle.partyHp.every(hp=>hp<=0));
 assert(result.events.some(event=>event.incoming>0));assert.equal(resultRows(ctx.game,run.attemptId).length,1);assert.deepEqual(preserved(ctx.game),baseline);
}));

test('GET state is not a heartbeat; grace freezes HP, cooldowns and time, same execution recovers without catch-up',()=>fixture(ctx=>{
 const run=enter(ctx),initial=copy(run.battle),skills=copy(run.skillState);
 ctx.advance(3000);const grace=ctx.state().bossAttempt;assert.equal(grace.connection,'grace');assert.equal(grace.lastHeartbeatAt,run.lastHeartbeatAt);assert.equal(grace.connectedElapsedMs,0);
 assert.deepEqual(grace.battle,initial);assert.deepEqual(grace.skillState,skills);
 const recovered=heartbeat(ctx,run.attemptId);assert.equal(recovered.status,'ACTIVE');assert.equal(recovered.connectedElapsedMs,0);assert.deepEqual(recovered.battle,initial);assert.deepEqual(recovered.skillState,skills);
 ctx.advance(1000);const active=heartbeat(ctx,run.attemptId);assert.equal(active.connectedElapsedMs,1000);assert.equal(active.events.length,1);assert(active.skillState.some((skill,index)=>skill.cooldown!==skills[index].cooldown));
}));

test('exact timeout beats a late heartbeat, survives action rejection and cannot be revived by cached requests',()=>fixture(ctx=>{
 const run=enter(ctx),key='boss-heartbeat-replay-'+randomUUID(),args={verb:'heartbeat',attemptId:run.attemptId};
 ctx.advance(1000);ctx.game.action(owner,key,'boss-attempt',args,ctx.context);
 const last=ctx.state().bossAttempt;ctx.advance(Boss.config.timeoutMs);
 assert.throws(()=>ctx.request('heartbeat',{attemptId:run.attemptId}),/종료되거나 만료/);
 const stored=Boss.read(ctx.game,owner,run.attemptId);assert.equal(stored.status,'DEFEAT');assert.equal(stored.resultReason,'connection_timeout');assert.equal(stored.finishedAt,last.expiresAt);assert.equal(stored.lastHeartbeatAt,last.lastHeartbeatAt);
 const replay=ctx.game.action(owner,key,'boss-attempt',args,ctx.context);assert.equal(replay.bossAttempt.status,'DEFEAT');assert.equal(replay.bossAction.replayed,true);
 assert.equal(resultRows(ctx.game,run.attemptId).length,1);
}));

test('frequent and duplicate heartbeats cannot fast-forward combat or renew a lease by replaying an old key',()=>fixture(ctx=>{
 const run=enter(ctx),key='boss-heartbeat-clock-'+randomUUID(),args={verb:'heartbeat',attemptId:run.attemptId};
 ctx.game.action(owner,key,'boss-attempt',args,ctx.context);
 for(let n=0;n<10;n++)heartbeat(ctx,run.attemptId);
 assert.equal(ctx.state().bossAttempt.connectedElapsedMs,0);assert.equal(ctx.state().bossAttempt.events.length,0);
 for(let n=0;n<20;n++){ctx.advance(50);heartbeat(ctx,run.attemptId);}
 const last=ctx.state().bossAttempt;assert.equal(last.connectedElapsedMs,1000);assert.equal(last.events.length,1);
 ctx.advance(1000);const replay=ctx.game.action(owner,key,'boss-attempt',args,ctx.context).bossAttempt;
 assert.equal(replay.lastHeartbeatAt,last.lastHeartbeatAt);assert.equal(replay.connectedElapsedMs,last.connectedElapsedMs);
}));

test('wrong execution commands are rejected and a refreshed page terminates the old active attempt',()=>fixture(ctx=>{
 const run=enter(ctx),other={...ctx.context,executionId:randomUUID()};
 assert.throws(()=>ctx.game.action(owner,'boss-wrong-execution-'+randomUUID(),'boss-attempt',{verb:'heartbeat',attemptId:run.attemptId},other),/실행 세션/);
 assert.equal(Boss.read(ctx.game,owner,run.attemptId).status,'ACTIVE');
 const refresh=ctx.state(other).bossAttempt;assert.equal(refresh.status,'DEFEAT');assert.equal(refresh.resultReason,'execution_replaced');
 assert.throws(()=>heartbeat(ctx,run.attemptId),/종료되거나 만료/);
 const returned=ctx.game.action(owner,'boss-refreshed-return-'+randomUUID(),'boss-attempt',{verb:'return',attemptId:run.attemptId},other);assert.equal(returned.bossAttempt.screen,'RETURNED');
}));

test('authentication session is bound independently of execution ID',()=>fixture(ctx=>{
 const run=enter(ctx),other={...ctx.context,sessionId:'another-auth-session'};
 assert.throws(()=>ctx.game.action(owner,'boss-wrong-auth-'+randomUUID(),'boss-attempt',{verb:'forfeit',attemptId:run.attemptId},other),/실행 세션/);
 assert.equal(ctx.state(other).bossAttempt.resultReason,'execution_replaced');
}));

test('expiration crossing the action write-lock boundary commits defeat before rejecting the command',()=>fixture(ctx=>{
 const run=enter(ctx);ctx.advance(Boss.config.timeoutMs-1);
 const original=ctx.game.transaction;let calls=0;
 ctx.game.transaction=function(fn){if(++calls===2)ctx.advance(1);return original.call(this,fn);};
 try{assert.throws(()=>heartbeat(ctx,run.attemptId),/종료되거나 만료/);}finally{ctx.game.transaction=original;}
 assert.equal(Boss.read(ctx.game,owner,run.attemptId).status,'DEFEAT');assert.equal(resultRows(ctx.game,run.attemptId).length,1);
}));

test('explicit game exit is defeat; forfeit stays separate and terminal results are immutable',()=>fixture(ctx=>{
 const first=enter(ctx);let result=ctx.request('disconnect',{attemptId:first.attemptId}).bossAttempt;
 assert.equal(result.status,'DEFEAT');assert.equal(result.resultReason,'client_exit');
 ctx.request('forfeit',{attemptId:first.attemptId});assert.equal(ctx.state().bossAttempt.resultReason,'client_exit');
 ctx.request('return',{attemptId:first.attemptId});const second=enter(ctx);
 result=ctx.request('forfeit',{attemptId:second.attemptId}).bossAttempt;assert.equal(result.status,'FORFEIT');assert.equal(result.resultReason,'player_forfeit');
 assert.notEqual(first.attemptId,second.attemptId);assert.equal(resultRows(ctx.game,first.attemptId).length,1);assert.equal(resultRows(ctx.game,second.attemptId).length,1);
}));

test('watchdog expires abandoned attempts without requests and restart never replays an unfinished battle',()=>fixture(ctx=>{
 const baseline=preserved(ctx.game),run=enter(ctx);ctx.advance(10001);assert.equal(ctx.game.sweepBossAttempts(),1);assert.equal(ctx.game.sweepBossAttempts(),0);
 assert.equal(Boss.read(ctx.game,owner,run.attemptId).resultReason,'connection_timeout');
 ctx.request('return',{attemptId:run.attemptId});const second=enter(ctx);ctx.advance(500);ctx.reopen();
 const restarted=ctx.state().bossAttempt;assert.equal(restarted.attemptId,second.attemptId);assert.equal(restarted.status,'DEFEAT');assert.equal(restarted.resultReason,'server_restart');
 assert.deepEqual(preserved(ctx.game),baseline);assert.equal(resultRows(ctx.game,second.attemptId).length,1);
}));

test('return preserves route/difficulty, excludes boss and result-wait time, and normal offline settlement still works',()=>fixture(ctx=>{
 ctx.game.transaction(()=>{const s=ctx.game.read(owner);s.paused=false;ctx.game.write(owner,s);});
 const baseline=preserved(ctx.game),first=enter(ctx,10),won=finishNaturally(ctx,first);assert.equal(won.status,'VICTORY');
 ctx.advance(3600000);ctx.state();assert.deepEqual(preserved(ctx.game),baseline);
 const key='boss-return-idempotency-'+randomUUID(),args={verb:'return',attemptId:first.attemptId};
 const back=ctx.game.action(owner,key,'boss-attempt',args,ctx.context);assert.equal(back.state.lastTick,ctx.now);assert.equal(back.state.map,baseline.map);assert.equal(back.state.stage,baseline.stage);assert.equal(back.state.adventure.difficulty,baseline.adventure.difficulty);assert.equal(back.state.kills,baseline.kills);
 const resumedAt=ctx.now;ctx.advance(10000);const offline=ctx.state();assert(offline.state.kills>baseline.kills,'ordinary offline farming resumes only after return');
 const replay=ctx.game.action(owner,key,'boss-attempt',args,ctx.context);assert.equal(replay.bossAttempt.returnedAt,resumedAt);assert.equal(replay.state.kills,offline.state.kills);
},{strength:'strong'}));

test('old attempts and old request replays cannot overwrite the next attempt or reset its clock',()=>fixture(ctx=>{
 const key='boss-old-entry-'+randomUUID(),args={verb:'enter',stage:50,difficulty:'normal'},first=ctx.game.action(owner,key,'boss-attempt',args,ctx.context).bossAttempt;
 ctx.request('forfeit',{attemptId:first.attemptId});ctx.request('return',{attemptId:first.attemptId});const second=enter(ctx);ctx.advance(500);
 assert.throws(()=>ctx.request('heartbeat',{attemptId:first.attemptId}),/현재 유효한/);
 ctx.request('return',{attemptId:first.attemptId});const replay=ctx.game.action(owner,key,'boss-attempt',args,ctx.context);
 assert.equal(replay.bossAttempt.attemptId,second.attemptId);assert.equal(replay.bossAttempt.status,'ACTIVE');assert.equal(replay.bossAttemptResult.attemptId,first.attemptId);assert.equal(replay.bossAttempt.lastHeartbeatAt,second.lastHeartbeatAt);
 assert.equal(Boss.view(ctx.game,'unrelated-player',second.attemptId),null);
}));

test('server blocks battle-changing actions and quotes but leaves information reads available',()=>fixture(ctx=>{
 const baseline=preserved(ctx.game),run=enter(ctx);
 for(const type of ['pause','hold','map','adventure-select','equip','unequip','upgrade','sell','auto-equip','deploy','party-formation','fusion','promote','skill-invest','skill-reset','school-upgrade']){
  assert.throws(()=>ctx.game.action(owner,'boss-block-'+type+'-'+randomUUID(),type,{},ctx.context),/보스 도전 결과/);
 }
 for(const mode of ['upgrade','auto-equip','sell'])assert.throws(()=>ctx.game.quote(owner,{mode}),/보스 도전 결과/);
 assert(ctx.game.skills(owner).heroes.length===5);assert(ctx.game.inventory(owner,{}).items);assert(ctx.game.compare(owner,baseline.items[0].id,baseline.heroes[0].id).before);
 assert.deepEqual(preserved(ctx.game),baseline);assert.equal(ctx.state().bossAttempt.attemptId,run.attemptId);
}));

test('result and ledger commit atomically; an injected storage failure can be retried safely',()=>fixture(ctx=>{
 const run=enter(ctx,10),args={verb:'heartbeat',attemptId:run.attemptId};let key=null;
 const original=ctx.game.record;ctx.game.record=function(...args){if(args[3]==='boss_attempt_result')throw Error('injected-result-storage-failure');return original.apply(this,args);};
 let failure;
 for(let i=0;i<200&&!failure;i++){
  ctx.advance(1000);const candidateKey='boss-atomic-heartbeat-'+randomUUID();
  try{ctx.game.action(owner,candidateKey,'boss-attempt',args,ctx.context);}catch(error){key=candidateKey;failure=error;}
 }
 assert.match(failure?.message||'',/injected-result-storage/);
 assert.equal(Boss.read(ctx.game,owner,run.attemptId).status,'ACTIVE');assert.equal(resultRows(ctx.game,run.attemptId).length,0);assert.equal(ctx.game.db.prepare('SELECT count(*) n FROM operations WHERE key=?').get(key).n,0);
 ctx.game.record=original;const result=ctx.game.action(owner,key,'boss-attempt',args,ctx.context);assert.equal(result.bossAttempt.status,'VICTORY');assert.equal(resultRows(ctx.game,run.attemptId).length,1);
 ctx.reopen();assert.equal(ctx.state().bossAttempt.status,'VICTORY');
},{strength:'strong'}));

