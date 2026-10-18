'use strict';

const {randomUUID,createHash}=require('node:crypto');
const E=require('./engine.js'),World=require('./world-progression.js'),School=require('./school-system.js');
const Config=require('./boss-attempt-config.cjs');
const Patterns=require('./boss-patterns.cjs');
const HeroIdentity=require('./hero-identity.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
const uuid=HeroIdentity.isUuidV4;
const terminal=status=>['VICTORY','DEFEAT','FORFEIT'].includes(status);
const digest=value=>createHash('sha256').update(value).digest('hex');
const blocked=new Set(['pause','hold','map','adventure-select','equip','unequip','upgrade','sell','auto-equip','deploy','party-formation','fusion','promote','skill-invest','skill-reset','stat-growth','school-upgrade']);

function install(game){
 game.db.exec(`CREATE TABLE IF NOT EXISTS boss_attempts(
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES accounts(id),
  status TEXT NOT NULL CHECK(status IN ('ACTIVE','VICTORY','DEFEAT','FORFEIT')),
  returned_at INTEGER,
  payload TEXT NOT NULL
 );
 CREATE UNIQUE INDEX IF NOT EXISTS boss_attempt_one_pending ON boss_attempts(owner) WHERE returned_at IS NULL;
 CREATE INDEX IF NOT EXISTS boss_attempt_owner ON boss_attempts(owner);`);
 // ACTIVE attempts belong to the previous server process. Never replay their time.
 game.transaction(()=>{
  for(const row of game.db.prepare("SELECT payload FROM boss_attempts WHERE status='ACTIVE'").all()){
   finish(game,JSON.parse(row.payload),'DEFEAT','server_restart',game.now());
  }
 });
}
function read(game,owner,id){
 const row=id?game.db.prepare('SELECT payload FROM boss_attempts WHERE owner=? AND id=?').get(owner,id):
  game.db.prepare('SELECT payload FROM boss_attempts WHERE owner=? ORDER BY rowid DESC LIMIT 1').get(owner);
 return row?JSON.parse(row.payload):null;
}
function pending(game,owner){
 const row=game.db.prepare('SELECT payload FROM boss_attempts WHERE owner=? AND returned_at IS NULL').get(owner);
 return row?JSON.parse(row.payload):null;
}
function writeActive(game,run){
 const changed=game.db.prepare("UPDATE boss_attempts SET payload=? WHERE id=? AND owner=? AND status='ACTIVE'").run(JSON.stringify(run),run.attemptId,run.playerId).changes;
 if(changed!==1)throw Error('이미 종료된 보스 회차입니다. 결과를 확인하세요.');
}
function finish(game,run,status,reason,now){
 if(terminal(run.status))return run;
 run.status=status;run.resultReason=reason;run.finishedAt=now;
 run.rewardStatus='NOT_CONNECTED';run.rewards=[];
 const changed=game.db.prepare("UPDATE boss_attempts SET status=?,payload=? WHERE id=? AND owner=? AND status='ACTIVE'").run(status,JSON.stringify(run),run.attemptId,run.playerId).changes;
 if(changed!==1)return read(game,run.playerId,run.attemptId);
 game.record(run.playerId,null,'boss-attempt-'+run.attemptId,'boss_attempt_result',{attemptId:run.attemptId,status,reason,rewardStatus:run.rewardStatus});
 return run;
}
function session(context){
 if(!uuid(context?.executionId)||typeof context.sessionId!=='string'||!context.sessionId.length||context.sessionId.length>200)throw Error('유효한 게임 실행 세션이 필요합니다.');
 return {executionId:context.executionId,sessionHash:digest(context.sessionId)};
}
function matches(run,context){
 try{const value=session(context);return run.executionId===value.executionId&&run.sessionHash===value.sessionHash;}catch{return false;}
}
function lifecycle(game,owner,context,{observeExecution=false}={}){
 const run=pending(game,owner);if(!run||terminal(run.status))return run;
 const now=game.now();
 // Expiration is checked BEFORE inspecting/replacing an execution or extending its lease.
 if(now>=run.expiresAt)return finish(game,run,'DEFEAT','connection_timeout',run.expiresAt);
 if(observeExecution&&!matches(run,context))return finish(game,run,'DEFEAT','execution_replaced',now);
 return run;
}
function preflight(game,owner,context,options){
 // Separate from a possibly rejected action: rollback of that action must not
 // resurrect an attempt whose connection has already expired.
 if(!pending(game,owner))return null;
 return game.transaction(()=>lifecycle(game,owner,context,options));
}
function sweep(game){
 return game.transaction(()=>{
  let count=0;
  for(const row of game.db.prepare("SELECT payload FROM boss_attempts WHERE status='ACTIVE'").all()){
   const run=JSON.parse(row.payload);if(game.now()>=run.expiresAt){finish(game,run,'DEFEAT','connection_timeout',run.expiresAt);count++;}
  }
  return count;
 });
}
function guard(game,owner,type){
 if(blocked.has(type)&&pending(game,owner))throw Error('보스 도전 결과를 확인하고 일반 사냥으로 복귀한 뒤 변경하세요.');
}
function validateReplay(game,owner,receipt,context){
 const run=receipt&&read(game,owner,receipt.attemptId);
 if(!run)throw Error('보스 도전 요청 기록을 확인하세요.');
 if(!['return','result'].includes(receipt.verb)&&!matches(run,context))throw Error('이 보스전을 시작한 실행 세션이 아닙니다.');
}
function rejectAfterCommit(result){
 if(result.bossAction?.rejected)throw Error(result.message);
 return result;
}
function view(game,owner,id){
 const run=read(game,owner,id);if(!run)return null;
 const boss=run.combat.battle.enemies.find(enemy=>enemy.key===run.bossKey);
 const battle=clone(run.combat.battle),now=game.now();
 return {
  version:Config.version,attemptId:run.attemptId,playerId:run.playerId,bossId:run.bossId,bossName:run.bossName,
  difficulty:run.difficulty,stage:run.stage,status:run.status,screen:run.returnedAt!==null?'RETURNED':terminal(run.status)?'RESULT':'ACTIVE',
  executionId:run.executionId,startedAt:run.startedAt,lastHeartbeatAt:run.lastHeartbeatAt,expiresAt:run.expiresAt,
  finishedAt:run.finishedAt,returnedAt:run.returnedAt,resultReason:run.resultReason,
  connection:terminal(run.status)?'ended':now>=run.expiresAt?'expired':now-run.lastHeartbeatAt>Config.connectedWindowMs?'grace':'connected',
  connectedElapsedMs:run.connectedElapsedMs,bossHp:boss.hp,bossMaxHp:boss.max,
  partySnapshot:clone(run.partySnapshot),heroes:clone(run.combat.heroes),party:[...run.combat.party],battle,
  combatVersion:run.combatVersion||1,
  skillState:run.combat.heroes.map(hero=>({heroId:hero.id,heroUuid:hero.uuid,cooldown:hero.cooldown,skillCursor:hero.skillCursor||0,reservedSkillId:run.control?.reservations[hero.id]||null,cooldownScope:'hero',availableSkills:E.activeSkills(hero).map(sk=>({skillId:sk.skillId,name:sk.name,canInterrupt:sk.multiplier>0||sk.bindSeconds>0}))})),
  // Connection-dependent permissions are separate from the frozen skill state.
  manualState:run.combat.heroes.map(hero=>{
   const lockReason=run.status!=='ACTIVE'?'종료된 보스 회차입니다.':now-run.lastHeartbeatAt>Config.connectedWindowMs?'접속 확인이 필요합니다.':E.manualLockReason(run.combat,hero,run.control,run.connectedElapsedMs+Math.max(0,now-run.lastHeartbeatAt));
   return {heroId:hero.id,canUseManual:!lockReason,lockReason};
  }),
  patternState:Patterns.view(run,now),events:clone(run.events),rewardStatus:run.rewardStatus,rewards:[],canClaim:false,canReturn:terminal(run.status)&&run.returnedAt===null,healthTuning:run.healthTuning||null,
  returnLocation:clone(run.returnLocation),
  timing:{temporary:Config.temporary,heartbeatIntervalMs:Config.heartbeatIntervalMs,connectedWindowMs:Config.connectedWindowMs,timeoutMs:Config.timeoutMs,patterns:Config.patterns}
 };
}
// Read-only preview of existing world bosses. The enter action remains the
// authority for reachability, party validity and the actual encounter.
function catalog(state){
 const world=World.view(state),party=state.party.map(id=>state.heroes.find(hero=>hero.id===id)).filter(Boolean);
 const candidates=[];
 for(const difficulty of World.difficulties){
  const track=world.tracks[difficulty.id],limit=Math.min(World.maxStage,track.cleared+1);
  const highest=Math.floor(limit/5)*5;
  const stages=[5,10,Math.max(5,highest-5),Math.max(5,highest),Math.min(World.maxStage,highest+5)];
  for(const stage of [...new Set(stages)].filter(value=>value<=World.maxStage&&value%5===0).sort((a,b)=>a-b)){
   const region=World.describe(stage,difficulty.id),monster=E.monsterParty(stage,region)[0];
   if(!monster)continue;
   const unlocked=world.difficultyUnlocked[difficulty.id]&&stage<=limit;
   const reason=!world.difficultyUnlocked[difficulty.id]?'최고 라운드 '+difficulty.unlockBest+' 이상 필요':stage>limit?'해당 난이도 '+(stage-1)+'라운드 완료 필요':!party.length?'출전 파티가 필요합니다.':null;
   candidates.push({stage,difficulty:difficulty.id,difficultyName:difficulty.name,bossId:monster.id,bossName:stage>1000?E.zone(stage,region).title.split(' ')[0]+' '+monster.name:monster.name,regionName:region.name,bossKind:region.bossKind,available:unlocked&&party.length>0,reason});
  }
 }
 return {temporary:true,rewardsConnected:false,candidates,party:party.map(hero=>({heroId:hero.id,heroUuid:hero.uuid,name:E.title(hero),job:hero.job,jobName:E.jobs[hero.job]?.name||hero.job,tier:hero.tier,level:hero.level,hp:E.stats(hero).hp,skills:E.activeSkills(hero).map(skill=>({skillId:skill.skillId,name:skill.name,canInterrupt:skill.multiplier>0||skill.bindSeconds>0}))}))};
}
function enter(game,owner,state,args,context){
 if(pending(game,owner))throw Error('진행 중이거나 복귀하지 않은 보스 도전이 있습니다.');
 if(state.map==='damageboss'&&!state.damageBoss?.complete)throw Error('진행 중인 무한룡 도전을 먼저 종료하세요.');
 const identity=session(context),work=clone(state);
 // Only an existing, reachable world boss is used for this foundation.
 // This does not add a school quest, a boss definition or new balance numbers.
 if(!Number.isSafeInteger(args.stage)||typeof args.difficulty!=='string')throw Error('기존 보스 라운드와 난이도를 선택하세요.');
 World.select(work,{stage:args.stage,difficulty:args.difficulty,hold:true});
 if(!World.describe(work.stage,args.difficulty).bossKind)throw Error('기존 보스 라운드만 도전할 수 있습니다.');
 const owned=new Map(work.heroes.map(hero=>[hero.id,hero]));
 if(!work.party.length||work.party.length>E.maxParty||new Set(work.party).size!==work.party.length||work.party.some(id=>!uuid(owned.get(id)?.uuid)))throw Error('보유한 1~5인 파티를 확인하세요.');
 work.heroes=work.party.map(id=>owned.get(id));work.paused=false;work.advance=false;work.events=[];
 School.bind(work);E.tick(work,0,null,game.rng,{encounterOnly:true});
 const boss=work.battle.enemies.find(enemy=>enemy.boss);if(!boss||args.bossId!==undefined&&args.bossId!==boss.id)throw Error('실제 보스 정보를 확인하세요.');
 let healthTuning=null;
 if(Config.temporary&&Number.isSafeInteger(Config.previewPartyAttackCycles)&&Config.previewPartyAttackCycles>0){
  const partyAttack=work.heroes.reduce((sum,hero)=>sum+E.stats(hero).attack,0),targetHp=Math.ceil(partyAttack*Config.previewPartyAttackCycles);
  if(!Number.isSafeInteger(targetHp)||targetHp<=0)throw Error('보스 테스트 체력 범위를 확인하세요.');
  if(targetHp>boss.max){const added=targetHp-boss.max;boss.hp=targetHp;boss.max=targetHp;work.battle.hp+=added;work.battle.max+=added;}
  healthTuning={mode:'temporary_party_scaled',attackCycles:Config.previewPartyAttackCycles,partyAttack,bossHp:boss.max};
 }
 const now=game.now(),run={
  version:Config.version,attemptId:randomUUID(),playerId:owner,...identity,bossId:boss.id,bossName:boss.name,bossKey:boss.key,
  stage:work.stage,difficulty:args.difficulty,status:'ACTIVE',startedAt:now,lastHeartbeatAt:now,expiresAt:now+Config.timeoutMs,
  finishedAt:null,returnedAt:null,resultReason:null,connectedElapsedMs:0,pendingMs:0,sequence:0,
  rewardStatus:'NOT_CONNECTED',rewards:[],events:[],healthTuning,
  partySnapshot:work.heroes.map((hero,index)=>({heroId:hero.id,heroUuid:hero.uuid,job:hero.job,tier:hero.tier,level:hero.level,gear:clone(hero.gear||{}),position:index<2?'front':'rear'})),
  returnLocation:{map:state.map,stage:state.stage,difficulty:state.adventure.difficulty,hold:state.hold===true,paused:state.paused===true},
  combat:work
 };
 run.combatVersion=2;Patterns.initialize(run);
 if(args.manualSkills!==undefined){
  if(!Array.isArray(args.manualSkills)||args.manualSkills.length>work.party.length)throw Error('캐릭터별 수동 예약을 확인하세요.');
  for(const choice of args.manualSkills){
   if(!choice||typeof choice!=='object'||Array.isArray(choice)||Object.keys(choice).some(key=>!['heroId','heroUuid','skillId'].includes(key)))throw Error('수동 예약 인자가 올바르지 않습니다.');
   const hero=work.heroes.find(h=>h.id===choice.heroId&&h.uuid===choice.heroUuid);
   if(!hero||run.control.reservations[hero.id]||!E.activeSkills(hero).some(sk=>sk.skillId===choice.skillId))throw Error('출전 캐릭터의 실제 해금된 스킬을 한 개만 예약하세요.');
   run.control.reservations[hero.id]=choice.skillId;
  }
 }
 game.db.prepare('INSERT INTO boss_attempts(id,owner,status,returned_at,payload) VALUES(?,?,?,NULL,?)').run(run.attemptId,owner,run.status,JSON.stringify(run));
 state.lastTick=now;state.events=[];
 return run;
}
function heartbeat(game,run,context,now){
 if(!matches(run,context))throw Error('이 보스전을 시작한 실행 세션이 아닙니다.');
 if(terminal(run.status))throw Error('종료되거나 만료된 보스 회차는 재개할 수 없습니다.');
 const gap=now-run.lastHeartbeatAt;if(gap<0)throw Error('서버 시각을 확인하세요.');
 // A delayed heartbeat restores the SAME execution, but none of its unknown
 // interval is replayed. HP, skills and combat time were frozen during grace.
 if(gap<=Config.connectedWindowMs){run.connectedElapsedMs+=gap;run.pendingMs+=gap;}
 run.lastHeartbeatAt=now;run.expiresAt=now+Config.timeoutMs;
 School.bind(run.combat);
 while(run.pendingMs>=Config.tickMs){
  run.pendingMs-=Config.tickMs;
  const stepMs=run.connectedElapsedMs-run.pendingMs;if(run.control)run.control.elapsedMs=stepMs;
  let patternNotice;
  const result=E.tick(run.combat,1,event=>{if(patternNotice)event.bossPattern=patternNotice;Patterns.emit(run,event);},game.rng,{encounterOnly:true,bossControl:run.control,
   beforeEnemy:()=>{patternNotice=Patterns.beforeEnemy(run,stepMs,now-run.pendingMs,game.rng);},enemyCanAct:enemy=>Patterns.enemyCanAct(run,enemy,stepMs)});
  if(result?.outcome)return finish(game,run,result.outcome,result.outcome==='VICTORY'?'boss_defeated':'party_defeated',now);
 }
 writeActive(game,run);return run;
}
function perform(game,owner,state,args,context){
 const verbs=['enter','heartbeat','disconnect','forfeit','result','return','manual-skill','guard'];
 if(!args||typeof args!=='object'||Array.isArray(args)||!verbs.includes(args.verb))throw Error('보스 도전 명령을 확인하세요.');
 const allowed=args.verb==='enter'?['verb','stage','difficulty','bossId','manualSkills']:args.verb==='manual-skill'?['verb','attemptId','heroId','heroUuid','skillId','targetId','patternId']:args.verb==='guard'?['verb','attemptId','patternId']:['verb','attemptId'];
 if(Object.keys(args).some(key=>!allowed.includes(key)))throw Error('보스 도전 요청 인자가 올바르지 않습니다.');
 if(args.verb==='enter'){const run=enter(game,owner,state,args,context);return {message:'보스 도전을 시작했습니다.',attemptId:run.attemptId};}
 if(!uuid(args.attemptId))throw Error('보스 회차 식별자가 필요합니다.');
 let run=read(game,owner,args.attemptId);if(!run)throw Error('해당 플레이어의 보스 회차를 찾을 수 없습니다.');
 const commandTime=game.now();
 // Recheck after the action acquired its write lock, before renewing a lease.
 // A rejected late command must still COMMIT the timeout result.
 if(run.status==='ACTIVE'&&commandTime>=run.expiresAt){
  run=finish(game,run,'DEFEAT','connection_timeout',run.expiresAt);
  if(['heartbeat','manual-skill','guard'].includes(args.verb))return {message:'종료되거나 만료된 보스 회차는 재개할 수 없습니다.',attemptId:run.attemptId,rejected:true};
 }
 if(args.verb==='result')return {message:'서버가 기록한 보스 도전 결과입니다.',attemptId:run.attemptId};
 if(args.verb==='return'){
  if(!terminal(run.status))throw Error('보스 도전이 종료된 뒤 일반 사냥으로 복귀하세요.');
  if(run.returnedAt!==null)return {message:'이미 일반 사냥으로 복귀했습니다.',attemptId:run.attemptId};
  const now=game.now();run.returnedAt=now;
  const changed=game.db.prepare('UPDATE boss_attempts SET returned_at=?,payload=? WHERE id=? AND owner=? AND returned_at IS NULL').run(now,JSON.stringify(run),run.attemptId,owner).changes;
  if(changed!==1)throw Error('이미 복귀한 회차입니다.');
  // The account's original map/track was never replaced. Spawn a fresh normal
  // encounter on its next tick, starting accounting only at this return time.
  state.lastTick=now;state.battle=null;state.events=[];
  return {message:'이전 사냥터로 복귀했습니다.',attemptId:run.attemptId};
 }
 const current=pending(game,owner);if(!current||current.attemptId!==run.attemptId)throw Error('현재 유효한 보스 회차가 아닙니다.');
 if(!matches(run,context))throw Error('이 보스전을 시작한 실행 세션이 아닙니다.');
 if(['manual-skill','guard'].includes(args.verb)){
  if(terminal(run.status))throw Error('종료되거나 만료된 보스 회차에는 명령을 내릴 수 없습니다.');
  const elapsedMs=Patterns.elapsed(run,commandTime);
  if(!run.control||!run.patterns)throw Error('이전 버전의 회차입니다. 결과를 확인하고 다시 입장하세요.');
  if(args.verb==='guard'){
   if(!uuid(args.patternId))throw Error('유효한 패턴 식별자가 필요합니다.');
   Patterns.guard(run,args.patternId,commandTime);writeActive(game,run);
   return {message:'이번 광역 공격의 방어 지시를 적용했습니다.',attemptId:run.attemptId};
  }
  if(!Number.isSafeInteger(args.heroId)||!uuid(args.heroUuid)||typeof args.skillId!=='string'||typeof args.targetId!=='string')throw Error('캐릭터·스킬·대상 식별자를 확인하세요.');
  if(args.patternId!==undefined){if(!uuid(args.patternId))throw Error('유효한 패턴 식별자가 필요합니다.');Patterns.responseWindow(run,args.patternId,'B',commandTime);}
  School.bind(run.combat);
  const event=E.manualSkill(run.combat,{...args,elapsedMs},run.control,game.rng);event.bossCommand={verb:'manual-skill',heroId:args.heroId,skillId:args.skillId,targetId:args.targetId,acceptedAt:commandTime,elapsedMs};Patterns.emit(run,event);
  if(args.patternId!==undefined)Patterns.interrupt(run,args.patternId,event.attacks[0],args.targetId,commandTime);
  const bosses=run.combat.battle.enemies.filter(enemy=>enemy.boss);
  if(bosses.every(enemy=>enemy.hp<=0))run=finish(game,run,'VICTORY','boss_defeated',commandTime);
  else writeActive(game,run);
  return {message:'예약한 스킬을 서버에서 발동했습니다.',attemptId:run.attemptId};
 }
 if(args.verb==='heartbeat')run=heartbeat(game,run,context,commandTime);
 else if(!terminal(run.status))run=finish(game,run,args.verb==='forfeit'?'FORFEIT':'DEFEAT',args.verb==='forfeit'?'player_forfeit':'client_exit',commandTime);
 return {message:args.verb==='heartbeat'?'보스 접속 상태를 확인했습니다.':'보스 도전 결과를 확정했습니다.',attemptId:run.attemptId};
}

module.exports={config:Config,install,pending,read,view,catalog,preflight,lifecycle,sweep,guard,validateReplay,rejectAfterCommit,perform};
