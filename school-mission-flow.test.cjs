'use strict';
const {completeProfessorTutorialHTTP}=require('./professor-tutorial-test-helper.cjs');
// Professor mission HTTP verification. The main scenario starts from an
// untouched zero-token account and uses only real server combat settlement.
// Every SQLite read/write below belongs to a newly created OS temporary DB.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const School=require('./school-system.js'),Rewards=require('./school-rewards.cjs'),Config=require('./school-config.js'),E=require('./engine.js');
const owner='local-player',missionId='first_school_practice',clone=value=>JSON.parse(JSON.stringify(value));
let groups=0;
async function scenario(name,run){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-school-mission-')),file=path.join(dir,'isolated.sqlite');
 assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));
 let now=1000000,game,server,base,cookie;
 async function start(){
  game=new Economy(file,{now:()=>now,rng:()=>.4});server=createGameServer({game});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});base='http://127.0.0.1:'+server.address().port;
 }
 async function close(){if(!server)return;const current=server;server=undefined;await new Promise((resolve,reject)=>current.close(error=>error?reject(error):resolve()));game=undefined;}
 async function get(fresh=false){
  const response=await fetch(base+'/api/state',{headers:fresh||!cookie?{}:{Cookie:cookie}});assert.equal(response.status,200);
  const header=response.headers.get('set-cookie');if(header)cookie=header.split(';')[0];const result=await response.json();School.bind(result.state);return result;
 }
 async function post(type,args,key){
  const response=await fetch(base+'/api/action',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({key,type,args})});
  return {status:response.status,value:await response.json()};
 }
 async function action(type,args,key){const response=await post(type,args,key);assert.equal(response.status,200,JSON.stringify(response.value));School.bind(response.value.state);return response.value;}
 const itemRows=()=>game.db.prepare('SELECT * FROM items WHERE owner=? ORDER BY id').all(owner).map(row=>({...row}));
 const stored=()=>Object.fromEntries(['accounts','items','ledger','operations'].map(table=>[table,game.db.prepare('SELECT * FROM '+table+' ORDER BY '+(table==='operations'?'owner,key':'id')).all().map(row=>({...row}))]));
 async function rejected(type,args,key,pattern){const before=stored(),response=await post(type,args,key);assert.equal(response.status,400);if(pattern)assert.match(response.value.error,pattern);assert.deepEqual(stored(),before,'rejected mission action atomically preserves account, item rows, ledger and operations');return response;}
 const ctx={get game(){return game;},get base(){return base;},get cookie(){return cookie;},get now(){return now;},get,post,action,rejected,itemRows,stored,
  async advance(seconds){now+=seconds*1000;return get();},async restart(){await close();await start();return get();},
  // Deliberately exposed only for explicitly named boundary scenarios below.
  editBoundary(fn){return game.transaction(()=>{const state=game.read(owner);fn(state);game.write(owner,state);});}};
 try{await start();const pending=await get();assert.equal(pending.state.heroes.length,0);assert.equal(pending.starterSelection.status,'pending');const selected=await action('starter-select',{job:'warrior'},'school-mission-starter-choice');assert.deepEqual(selected.state.heroes.map(hero=>hero.job),['warrior']);await completeProfessorTutorialHTTP(ctx,{initial:selected,keyPrefix:'school-mission-tutorial'});await run(ctx);groups++;}catch(error){error.message=name+': '+error.message;throw error;}
 finally{try{await close();}finally{assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()),'recursive cleanup is confined to the OS temporary directory');fs.rmSync(dir,{recursive:true,force:true});}}
}
function mission(snapshot){const result=snapshot.school.professorMission;assert(result&&result.id===missionId,'server exposes the first school practice professor mission');return result;}
function identity(state){return {heroes:state.heroes.map(h=>({id:h.id,uuid:h.uuid,job:h.job,tier:h.tier,level:h.level,xp:h.xp,gear:clone(h.gear||{}),skillRanks:clone(h.skillRanks||{}),cooldown:h.cooldown,skillCursor:h.skillCursor})),party:clone(state.party),gold:state.gold,essence:state.essence,materials:clone(state.materials),claimed:clone(state.claimed||[]),unlockedClasses:clone(state.unlockedClasses||[]),retiredClasses:clone(state.retiredClasses||[]),fusionHistory:clone(state.fusionHistory||[]),stage:state.stage,best:state.best,map:state.map,combatTime:state.combatTime};}
function upgradeState(snapshot){return {buildings:clone(snapshot.state.school.buildings),research:clone(snapshot.state.school.research),bonuses:clone(snapshot.school.bonuses),acquisition:clone(snapshot.school.acquisition)};}
function bindAndStats(snapshot){School.bind(snapshot.state);return snapshot.state.heroes.map(h=>({id:h.id,stats:E.stats(h),skill:E.skill(h),bonus:School.forHero(h)}));}
const missionArgs=verb=>({id:missionId,verb});
async function replay(ctx,type,args,key,expected){const before=ctx.stored(),result=await ctx.action(type,args,key);assert.deepEqual(result,expected,'same request key returns the original committed result');assert.deepEqual(ctx.stored(),before,'retry does not charge or reward twice');return result;}

function contract(snapshot,status){
 const m=mission(snapshot);assert.equal(m.status,status);assert.equal(m.temporary,true);assert.deepEqual(m.reward,{academy_token:5});
 assert.equal(typeof m.professor.id,'string');assert.equal(typeof m.professor.name,'string');assert(m.systemInstruction);
 assert.deepEqual(m.objectives.map(row=>row.id),['journey_completion','training_ground','research']);
 for(const objective of m.objectives){assert.equal(objective.target,1);assert.equal(objective.complete,objective.current>=objective.target);assert.equal(typeof objective.systemInstruction,'string');}
 assert.equal(m.canAccept,m.actions.accept.enabled);assert.equal(m.canReport,m.actions.report.enabled);assert.equal(m.canClaim,m.actions.claim.enabled);
 return m;
}
function unaffected(before,after,ctx,originalItems,originalStats){
 assert.deepEqual(identity(after.state),identity(before.state),'school mission action preserves existing hero growth/UUID/SP/gear, party, ordinary currencies and progression');
 assert.deepEqual(after.recruitMissions,before.recruitMissions,'school professor mission does not change ordinary character recruitment missions');
 assert.deepEqual(upgradeState(after),upgradeState(before),'accept/report/claim do not change existing school levels, bonuses or acquisition progress');
 assert.deepEqual(after.state.battle,before.state.battle,'mission actions preserve ongoing enemy HP, party HP, shields and battle timing');
 assert.deepEqual(ctx.itemRows(),originalItems,'school mission leaves every owned item row/UUID unchanged');
 assert.deepEqual(bindAndStats(after),originalStats,'mission actions preserve all effective combat stats and skills');
}
async function verb(ctx,name,key){return ctx.action('school-mission',missionArgs(name),key);}
async function deniedVerb(ctx,name,key){return ctx.rejected('school-mission',missionArgs(name),key);}

(async()=>{
 await scenario('untouched zero-token professor mission normal HTTP play-through',async ctx=>{
  let value=await ctx.get(true),m=contract(value,'available');assert.match(ctx.cookie,/^ninth_session=[a-f0-9]{64}$/);
  assert.equal(value.state.kills,0);assert.equal(value.school.materials.academy_token,0);assert.equal(m.accepted,false);assert.equal(m.reported,false);assert.equal(m.claimed,false);
  assert.equal(m.canAccept,true);assert.equal(m.canReport,false);assert.equal(m.canClaim,false);assert(m.objectives.every(row=>!row.complete));
  const initialItems=ctx.itemRows(),initialStats=bindAndStats(value),initialIdentity=identity(value.state);
  await deniedVerb(ctx,'report','professor-before-accept-report');await deniedVerb(ctx,'claim','professor-before-accept-claim');
  await ctx.rejected('school-mission',{...missionArgs('accept'),reward:{academy_token:9999}},'professor-rejected-reward-forgery');
  await ctx.rejected('school-mission',{id:'unknown_professor_mission',verb:'accept'},'professor-rejected-unknown-id');
  const acceptKey='professor-main-accept-request',accepted=await verb(ctx,'accept',acceptKey);m=contract(accepted,'in_progress');
  assert.equal(m.accepted,true);assert.equal(m.reported,false);assert.equal(m.claimed,false);assert.equal(m.currentObjective.id,'journey_completion');
  assert.equal(accepted.school.materials.academy_token,0,'accepting is not a token grant');assert.equal(accepted.school.revision,value.school.revision+1);
  assert.equal(accepted.state.school.missions.first_school_practice.accepted,true);unaffected(value,accepted,ctx,initialItems,initialStats);
  await replay(ctx,'school-mission',missionArgs('accept'),acceptKey,accepted);
  await deniedVerb(ctx,'accept','professor-main-distinct-accept');await deniedVerb(ctx,'report','professor-main-early-report');await deniedVerb(ctx,'claim','professor-main-early-claim');
  value=await ctx.restart();assert.deepEqual(value.state.school,accepted.state.school,'accepted professor mission survives a real server/database restart');assert.deepEqual(identity(value.state),initialIdentity);contract(value,'in_progress');
  await replay(ctx,'school-mission',missionArgs('accept'),acceptKey,accepted);
  value=await ctx.action('hold',{hold:true},'professor-main-normal-repeat');const startingKills=value.state.kills;
  const requiredTokens=Config.buildingCostPerLevel+Config.researchCostPerLevel;let progressed;
  for(let elapsed=0;elapsed<360;elapsed++){
   progressed=await ctx.advance(10);m=mission(progressed);const actualKills=progressed.state.kills-startingKills;
   assert.equal(progressed.school.materials.academy_token,Math.floor(actualKills/Rewards.config.killsPerReward)*Rewards.config.tokensPerReward,'before claim, only existing journey rewards supply school tokens');
   assert.equal(progressed.school.acquisition.progress,actualKills%Rewards.config.killsPerReward);
   if(m.progress.journey_completions>=1&&progressed.school.materials.academy_token>=requiredTokens)break;
  }
  assert(progressed.school.materials.academy_token>=requiredTokens,'real starter combat pays the building and first research cost');assert(progressed.state.kills>startingKills);
  assert.equal(progressed.state.map,'journey');assert.equal(progressed.state.adventure.difficulty,'normal');assert.equal(progressed.state.stage,1);
  m=contract(progressed,'in_progress');assert(m.progress.journey_completions>=1);assert.equal(m.currentObjective.id,'training_ground');assert.equal(m.canReport,false);
  const receipt=progressed.state.school.missions.journeyCompletion;assert(receipt.count>=1);assert(Number.isSafeInteger(receipt.lastSequence));
  const completionSchool=clone(progressed.state.school),completionRecords=ctx.game.db.prepare("SELECT operation,payload FROM ledger WHERE type='school_reward' ORDER BY id").all().map(row=>({...row}));
  for(let read=0;read<3;read++){const same=await ctx.get();assert.deepEqual(same.state.school,completionSchool,'same completion cannot count or reward again');assert.deepEqual(ctx.game.db.prepare("SELECT operation,payload FROM ledger WHERE type='school_reward' ORDER BY id").all().map(row=>({...row})),completionRecords);}
  value=await ctx.action('pause',{paused:true},'professor-main-pause-purchases');
  const earnedTokens=value.school.materials.academy_token,purchaseItems=ctx.itemRows(),purchaseIdentity=identity(value.state),purchaseBattle=clone(value.state.battle),beforeAttack=E.stats(value.state.heroes[0]);
  const built=await ctx.action('school-upgrade',{kind:'building',id:'training_ground',expectedLevel:0},'professor-main-training-building');
  assert.equal(built.school.materials.academy_token,earnedTokens-10);assert.deepEqual(identity(built.state),purchaseIdentity);assert.deepEqual(built.state.battle,purchaseBattle);assert.deepEqual(ctx.itemRows(),purchaseItems);
  m=contract(built,'in_progress');assert.equal(m.progress.training_ground,1);assert.equal(m.currentObjective.id,'research');assert.equal(m.canReport,false);
  await deniedVerb(ctx,'report','professor-main-report-before-research');await deniedVerb(ctx,'claim','professor-main-claim-before-research');
  const researched=await ctx.action('school-upgrade',{kind:'research',id:'attack',expectedLevel:0},'professor-main-first-attack-research');
  assert.equal(researched.school.materials.academy_token,earnedTokens-15);assert.equal(researched.school.bonuses.attackPct,1);assert.deepEqual(identity(researched.state),purchaseIdentity);assert.deepEqual(researched.state.battle,purchaseBattle);assert.deepEqual(ctx.itemRows(),purchaseItems);
  assert.equal(E.stats(researched.state.heroes[0]).attack,Math.round(beforeAttack.attack*1.01),'mission uses existing research bonus and rounding');
  m=contract(researched,'ready_to_report');assert.equal(m.progress.research,1);assert.equal(m.currentObjective,null);assert.equal(m.canReport,true);assert.equal(m.canClaim,false);assert(m.objectives.every(row=>row.complete));
  await deniedVerb(ctx,'claim','professor-main-claim-before-report');
  const beforeReportStats=bindAndStats(researched),reportKey='professor-main-report-request',reported=await verb(ctx,'report',reportKey);m=contract(reported,'reported');
  assert.equal(m.reported,true);assert.equal(m.claimed,false);assert.equal(m.canClaim,true);assert.equal(m.canReport,false);assert.equal(reported.school.materials.academy_token,researched.school.materials.academy_token,'reporting does not pay the completion reward');
  assert.equal(reported.school.revision,researched.school.revision+1);unaffected(researched,reported,ctx,purchaseItems,beforeReportStats);
  await replay(ctx,'school-mission',missionArgs('report'),reportKey,reported);await deniedVerb(ctx,'report','professor-main-distinct-report');
  value=await ctx.restart();assert.deepEqual(value.state.school,reported.state.school,'report survives reconnect before reward claim');contract(value,'reported');
  const beforeClaim=value,claimRequests=['professor-main-claim-race-a','professor-main-claim-race-b'];
  const claims=await Promise.all(claimRequests.map(key=>ctx.post('school-mission',missionArgs('claim'),key)));
  assert.deepEqual(claims.map(row=>row.status).sort(),[200,400],'distinct concurrent claim keys pay one reward');
  const winner=claims.findIndex(row=>row.status===200),claimKey=claimRequests[winner],claimed=claims[winner].value;School.bind(claimed.state);m=contract(claimed,'claimed');
  assert.equal(m.claimed,true);assert.equal(m.reported,true);assert.equal(m.canAccept,false);assert.equal(m.canReport,false);assert.equal(m.canClaim,false);
  assert.equal(claimed.school.materials.academy_token,beforeClaim.school.materials.academy_token+5,'claim supplies exactly the temporary five-token professor reward');
  assert.equal(claimed.school.revision,beforeClaim.school.revision+1);unaffected(beforeClaim,claimed,ctx,purchaseItems,beforeReportStats);
  assert.equal(ctx.game.db.prepare("SELECT count(*) AS n FROM ledger WHERE owner=? AND type='school-mission' AND json_extract(payload,'$.args.verb')='claim'").get(owner).n,1,'one successful claim is recorded');
  assert.deepEqual(ctx.game.db.prepare("SELECT payload FROM ledger WHERE owner=? AND type='school_mission_reward'").all(owner).map(row=>JSON.parse(row.payload)),[{mission:missionId,amount:5}],'one explicit reward ledger entry accounts for the five claimed tokens');
  for(const name of ['accept','report','claim'])await deniedVerb(ctx,name,'professor-main-claimed-distinct-'+name);
  await replay(ctx,'school-mission',missionArgs('claim'),claimKey,claimed);
  await ctx.rejected('school-mission',missionArgs('report'),claimKey,/다른 내용/);
  const beforeRestart=await ctx.get(),finalItems=ctx.itemRows(),finalStats=bindAndStats(beforeRestart),finalIdentity=identity(beforeRestart.state),finalCookie=ctx.cookie;
  const afterRestart=await ctx.restart();assert.equal(ctx.cookie,finalCookie);assert.deepEqual(afterRestart.state.school,beforeRestart.state.school);assert.deepEqual(identity(afterRestart.state),finalIdentity);assert.deepEqual(afterRestart.recruitMissions,beforeRestart.recruitMissions);assert.deepEqual(bindAndStats(afterRestart),finalStats);assert.deepEqual(ctx.itemRows(),finalItems);contract(afterRestart,'claimed');
  await replay(ctx,'school-mission',missionArgs('claim'),claimKey,claimed);await deniedVerb(ctx,'claim','professor-main-restart-distinct-claim');
  const newSession=await ctx.get(true);assert.notEqual(ctx.cookie,finalCookie);assert.deepEqual(newSession.state.school,beforeRestart.state.school,'new isolated cookie observes the persisted claimed account');
  const paused=await ctx.advance(60);assert.deepEqual(paused.state.school,newSession.state.school,'paused time cannot repeat completion or mission reward');
  const knightMission=paused.recruitMissions.find(row=>row.id==='recruit-knight');assert(knightMission?.ready,'the real kill count still satisfies the existing knight recruitment mission');
  const knightSchool=clone(paused.state.school),recruited=await ctx.action('claim-character',{id:knightMission.id},'professor-main-existing-knight-mission');
  assert.deepEqual(recruited.state.school,knightSchool,'ordinary character recruitment preserves completed school mission and bonuses');
  const knight=recruited.state.heroes.find(h=>h.job==='knight');assert(knight?.uuid);assert.deepEqual(School.forHero(knight),recruited.school.bonuses);assert.equal(E.stats(knight).attack,Math.round(E.stats(clone(knight)).attack*1.01));
  await ctx.action('pause',{paused:false},'professor-main-resume-normal-repeat');const repeated=await ctx.advance(10),newKills=repeated.state.kills-recruited.state.kills;contract(repeated,'claimed');
  assert(newKills>0,'normal repeated hunting remains usable after the professor reward is claimed');
  assert.equal(repeated.school.materials.academy_token,recruited.school.materials.academy_token+Math.floor((recruited.school.acquisition.progress+newKills)/Rewards.config.killsPerReward)*Rewards.config.tokensPerReward,'a new normal repeat pays only the existing recurring school reward');
  assert.equal(ctx.game.db.prepare("SELECT count(*) AS n FROM ledger WHERE owner=? AND type='school_mission_reward'").get(owner).n,1,'later normal completions do not repeat the one-time professor reward');
  await deniedVerb(ctx,'claim','professor-main-new-repeat-distinct-claim');
  assert.equal(ctx.game.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 });

 await scenario('explicit preexisting maximum-level legacy boundary, no completion receipt',async ctx=>{
  await ctx.get(true);
  // This fixture represents an old progressed school. It is separate from the
  // untouched main flow; no token or professor reward is injected.
  ctx.editBoundary(state=>{const school=School.ensure(state);school.buildings={training_ground:3,magic_lab:3};school.research={attack:6,health:6,skill_damage:6};school.materials.academy_token=0;delete school.missions;school.acquisition={kills:9,lastReward:{amount:5,sequence:41,revision:2}};state.kills=9999;state.hold=true;state.paused=false;state.lastTick=ctx.now;});
  const old=await ctx.get();let m=contract(old,'available');assert.equal(m.progress.journey_completions,0,'historical kills and old token reward notices cannot invent mission completion receipts');
  const accepted=await verb(ctx,'accept','professor-max-level-accept');m=contract(accepted,'in_progress');assert.equal(m.progress.training_ground,3);assert.equal(m.progress.research,6);assert.equal(m.currentObjective.id,'journey_completion');assert.equal(m.objectives.find(row=>row.id==='training_ground').complete,true);assert.equal(m.objectives.find(row=>row.id==='research').complete,true);
  await deniedVerb(ctx,'report','professor-max-level-premature-report');
  await ctx.rejected('school-upgrade',{kind:'building',id:'training_ground',expectedLevel:3},'professor-max-level-extra-building',/최대/);
  await ctx.rejected('school-upgrade',{kind:'research',id:'attack',expectedLevel:6},'professor-max-level-extra-research',/최대/);
  let completed;for(let seconds=0;seconds<120;seconds++){completed=await ctx.advance(1);if(mission(completed).canReport)break;}
  m=contract(completed,'ready_to_report');assert(m.progress.journey_completions>=1,'a new actual normal battle completion unblocks the old maximum-level school');
  assert.deepEqual(completed.state.school.buildings,accepted.state.school.buildings);assert.deepEqual(completed.state.school.research,accepted.state.school.research);
  const paused=await ctx.action('pause',{paused:true},'professor-max-level-pause'),reported=await verb(ctx,'report','professor-max-level-report'),claimed=await verb(ctx,'claim','professor-max-level-claim');
  assert.equal(reported.school.materials.academy_token,paused.school.materials.academy_token);assert.equal(claimed.school.materials.academy_token,paused.school.materials.academy_token+5);contract(claimed,'claimed');
  assert.deepEqual(claimed.state.school.buildings,{training_ground:3,magic_lab:3});assert.deepEqual(claimed.state.school.research,{attack:6,health:6,skill_damage:6});
 });

 await scenario('valid normal completion before mission acceptance is reusable',async ctx=>{
  await ctx.get(true);await ctx.action('hold',{hold:true},'professor-preaccept-normal-repeat');let normal;
  for(let seconds=0;seconds<120;seconds++){normal=await ctx.advance(1);if(mission(normal).progress.journey_completions>=1)break;}
  const available=contract(normal,'available');assert.equal(available.accepted,false);assert(available.progress.journey_completions>=1);const receipt=clone(normal.state.school.missions.journeyCompletion);
  // Explicit established-level fixture. The completion record itself was
  // earned by real engine settlement before acceptance, and is never injected.
  ctx.editBoundary(state=>{const school=School.ensure(state);school.buildings.training_ground=1;school.research.attack=1;state.paused=true;state.lastTick=ctx.now;});
  const before=await ctx.get(),accepted=await verb(ctx,'accept','professor-preaccept-existing-receipt');contract(accepted,'ready_to_report');
  assert.deepEqual(accepted.state.school.missions.journeyCompletion,receipt);assert.equal(accepted.school.materials.academy_token,before.school.materials.academy_token);assert.equal(accepted.state.kills,before.state.kills,'accepting does not demand another completion when a valid new receipt exists');
  const reported=await verb(ctx,'report','professor-preaccept-report'),claimed=await verb(ctx,'claim','professor-preaccept-claim');contract(reported,'reported');contract(claimed,'claimed');assert.equal(claimed.school.materials.academy_token,before.school.materials.academy_token+5);
 });
 console.log('PASS school professor mission:',groups,'isolated HTTP groups; zero-token accept -> real normal completion/repeat tokens -> building/research -> report -> single claim -> actual restart; premature/forged/duplicate/race/recruit preservation, maximum-level legacy and preaccept receipt boundaries');
})().catch(error=>{console.error(error);process.exitCode=1;});
