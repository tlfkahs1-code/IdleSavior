'use strict';
const {completeProfessorTutorialHTTP}=require('./professor-tutorial-test-helper.cjs');
// Follow-up school missions through real local HTTP and real E.tick settlement.
// The main flow never changes resources, levels, kills, mission receipts, or
// adventure tracks directly. Explicit legacy/boundary fixtures are kept apart.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const School=require('./school-system.js'),E=require('./engine.js'),D=require('./game-data.js'),World=require('./world-progression.js'),Rewards=require('./school-rewards.cjs');
const owner='local-player',clone=value=>JSON.parse(JSON.stringify(value));
const firstId='first_school_practice',recruitId='recruit_companion',fieldId='next_field_practice';let groups=0;
async function scenario(name,run){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-school-continuation-')),file=path.join(dir,'isolated.sqlite');
 assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));let now=1000000,game,server,base,cookie;
 async function start(){game=new Economy(file,{now:()=>now,rng:()=>.4});server=createGameServer({game});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});base='http://127.0.0.1:'+server.address().port;}
 async function close(){if(!server)return;const current=server;server=undefined;await new Promise((resolve,reject)=>current.close(error=>error?reject(error):resolve()));game=undefined;}
 async function get(fresh=false){const response=await fetch(base+'/api/state',{headers:fresh||!cookie?{}:{Cookie:cookie}});assert.equal(response.status,200);const header=response.headers.get('set-cookie');if(header)cookie=header.split(';')[0];const result=await response.json();School.bind(result.state);return result;}
 async function post(type,args,key){const response=await fetch(base+'/api/action',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({key,type,args})});return {status:response.status,value:await response.json()};}
 async function action(type,args,key){const response=await post(type,args,key);assert.equal(response.status,200,JSON.stringify(response.value));School.bind(response.value.state);return response.value;}
 const rows=table=>game.db.prepare('SELECT * FROM '+table+' ORDER BY '+(table==='operations'?'owner,key':'id')).all().map(row=>({...row}));
 const items=()=>rows('items'),stored=()=>Object.fromEntries(['accounts','items','ledger','operations'].map(table=>[table,rows(table)]));
 async function rejected(type,args,key,pattern){const before=stored(),result=await post(type,args,key);assert.equal(result.status,400);if(pattern)assert.match(result.value.error,pattern);assert.deepEqual(stored(),before,'rejection rolls back settlement, currency, item rows, ledger and saved operations');return result;}
 const ctx={get game(){return game;},get now(){return now;},get cookie(){return cookie;},get,post,action,rejected,items,stored,
  async advance(seconds){now+=seconds*1000;return get();},async restart(){await close();await start();return get();},
  editBoundary(fn){return game.transaction(()=>{const state=game.read(owner);fn(state);game.write(owner,state);});}};
 try{await start();const pending=await get();assert.equal(pending.state.heroes.length,0);assert.equal(pending.starterSelection.status,'pending');const selected=await action('starter-select',{job:'warrior'},'school-continuation-starter-choice');assert.deepEqual(selected.state.heroes.map(hero=>hero.job),['warrior']);await completeProfessorTutorialHTTP(ctx,{initial:selected,keyPrefix:'school-continuation-tutorial'});await run(ctx);groups++;}catch(error){error.message=name+': '+error.message;throw error;}
 finally{try{await close();}finally{assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()),'cleanup remains in the OS temporary directory');fs.rmSync(dir,{recursive:true,force:true});}}
}
function missions(snapshot){const values=snapshot.school.professorMissions;assert(Array.isArray(values),'server exposes all three school professor missions');assert.deepEqual(values.map(m=>m.id),[firstId,recruitId,fieldId]);assert.deepEqual(values[0],snapshot.school.professorMission,'the original single first-practice view remains compatible');return values;}
function mission(snapshot,id){const value=missions(snapshot).find(m=>m.id===id);assert(value);return value;}
function identity(state){return {heroes:state.heroes.map(h=>({id:h.id,uuid:h.uuid,job:h.job,tier:h.tier,level:h.level,xp:h.xp,gear:clone(h.gear||{}),skillRanks:clone(h.skillRanks||{}),cooldown:h.cooldown,skillCursor:h.skillCursor})),party:clone(state.party),gold:state.gold,essence:state.essence,materials:clone(state.materials),claimed:clone(state.claimed||[]),unlockedClasses:clone(state.unlockedClasses||[]),retiredClasses:clone(state.retiredClasses||[]),fusionHistory:clone(state.fusionHistory||[]),stage:state.stage,best:state.best,map:state.map,combatTime:state.combatTime};}
function existingSchool(snapshot){return {buildings:clone(snapshot.state.school.buildings),research:clone(snapshot.state.school.research),materials:clone(snapshot.school.materials),bonuses:clone(snapshot.school.bonuses),acquisition:clone(snapshot.school.acquisition)};}
function stats(snapshot){School.bind(snapshot.state);return snapshot.state.heroes.map(h=>({id:h.id,stats:E.stats(h),skill:E.skill(h),bonus:School.forHero(h)}));}
const args=(id,verb)=>({id,verb});
async function replay(ctx,id,verb,key,expected){const before=ctx.stored(),value=await ctx.action('school-mission',args(id,verb),key);assert.deepEqual(value,expected,'stored mission request result is replayed exactly');assert.deepEqual(ctx.stored(),before,'idempotent retry changes no persisted state');}
async function followupAction(ctx,before,id,verb,key){
 const beforeItems=ctx.items(),beforeStats=stats(before),after=await ctx.action('school-mission',args(id,verb),key);
 assert.deepEqual(identity(after.state),identity(before.state),'continuation mission actions preserve UUIDs, growth, gear/SP, party and ordinary currencies/progression');
 assert.deepEqual(existingSchool(after),existingSchool(before),'continuation missions introduce no school material cost, bonus, upgrade or acquisition changes');
 assert.deepEqual(after.recruitMissions,before.recruitMissions,'continuation mission actions preserve ordinary recruitment');
 assert.deepEqual(after.state.battle,before.state.battle,'continuation mission actions preserve battle HP, timing, shields and effects');
 assert.deepEqual(ctx.items(),beforeItems);assert.deepEqual(stats(after),beforeStats);
 assert.equal(after.school.revision,before.school.revision+1);await replay(ctx,id,verb,key,after);return after;
}
function status(snapshot,id,expected){const m=mission(snapshot,id);assert.equal(m.status,expected);if(id!==firstId){assert.deepEqual(m.reward,{});assert.equal(m.canClaim,false);assert.equal(m.claimed,false);}return m;}
const rejectVerb=(ctx,id,verb,key)=>ctx.rejected('school-mission',args(id,verb),key);
async function completeFirstNormally(ctx){
 let value=await ctx.get(true);assert.equal(value.school.materials.academy_token,0);assert.equal(value.state.kills,0);status(value,firstId,'available');
 assert.equal(status(value,recruitId,'locked').canAccept,false);assert.equal(status(value,fieldId,'locked').canAccept,false);
 await rejectVerb(ctx,recruitId,'accept','chain-before-first-recruit');await rejectVerb(ctx,fieldId,'accept','chain-before-first-field');
 await ctx.action('school-mission',args(firstId,'accept'),'chain-first-normal-accept');await ctx.action('hold',{hold:true},'chain-first-normal-repeat');
 for(let elapsed=0;elapsed<360;elapsed++){value=await ctx.advance(10);assert.equal(value.school.materials.academy_token,Math.floor(value.state.kills/Rewards.config.killsPerReward)*Rewards.config.tokensPerReward,'real journey kills are the only source of starter school materials');if(value.school.materials.academy_token>=15)break;}
 assert(value.school.materials.academy_token>=15);assert(value.state.kills>=30);assert.equal(value.state.stage,1);assert.equal(value.state.adventure.difficulty,'normal');
 value=await ctx.action('pause',{paused:true},'chain-first-pause-purchases');const beforeHp=E.stats(value.state.heroes[0]).hp,battle=clone(value.state.battle),wallet=value.school.materials.academy_token;
 value=await ctx.action('school-upgrade',{kind:'building',id:'training_ground',expectedLevel:0},'chain-first-training-building');
 value=await ctx.action('school-upgrade',{kind:'research',id:'health',expectedLevel:0},'chain-first-health-research');
 assert.equal(value.school.materials.academy_token,wallet-15);assert.equal(E.stats(value.state.heroes[0]).hp,Math.round(beforeHp*1.01));assert(E.stats(value.state.heroes[0]).hp>beforeHp);assert.deepEqual(value.state.battle,battle,'first practice building and health research preserve battle HP without free healing');
 status(value,firstId,'ready_to_report');await rejectVerb(ctx,recruitId,'accept','chain-before-first-report-recruit');await rejectVerb(ctx,fieldId,'accept','chain-before-first-report-field');
 value=await ctx.action('school-mission',args(firstId,'report'),'chain-first-normal-report');await rejectVerb(ctx,recruitId,'accept','chain-before-first-claim-recruit');
 value=await ctx.action('school-mission',args(firstId,'claim'),'chain-first-normal-claim');assert.equal(value.school.materials.academy_token,wallet-15+5);status(value,firstId,'claimed');
 return value;
}
function completedFirstBoundary(state){
 // Explicit established-save fixture only. Never used by the normal main flow.
 const school=School.ensure(state);school.buildings={training_ground:3,magic_lab:3};school.research={attack:6,health:6,skill_damage:6};school.materials.academy_token=0;
 school.missions={journeyCompletion:{count:1,lastSequence:1,verifiedCleared:{normal:1}},[firstId]:{accepted:true,reported:true,claimed:true,progress:{journey_completions:1}}};
 state.paused=true;state.hold=true;state.combatSequence=1;
}
function allPublicCompanionsBoundary(state){
 const released=require('./class-release.json').released,jobs=[...new Set(D.recruitMissions.filter(m=>released.includes(m.job)&&D.jobs[m.job]?.acquisition==='mission').map(m=>m.job))],first=clone(state.heroes[0]);
 state.heroes=jobs.map((job,index)=>job===first.job?{...first,id:index+1}:{id:index+1,uuid:'continuation-boundary-'+job,job,tier:1,level:1,xp:0,cooldown:2,growth:0,gear:{},skillRanks:{}});
 state.party=[state.heroes.find(h=>h.job===first.job).id];state.nextId=state.heroes.length+1;state.unlockedClasses=jobs;
}

(async()=>{
 await scenario('zero-token first practice -> existing mage acquisition -> real next field -> restart',async ctx=>{
  let value=await completeFirstNormally(ctx),recruit=status(value,recruitId,'available');status(value,fieldId,'locked');
  assert.equal(recruit.target.missionId,'recruit-mage','ready-first existing recruitment definition selects the mage');assert.equal(recruit.targetMissionId,'recruit-mage');assert.equal(recruit.target.ready,true);assert.equal(recruit.target.owned,false);assert.equal(recruit.target.retired,false);assert.equal(recruit.route.recruitMissionId,'recruit-mage');
  await rejectVerb(ctx,recruitId,'report','chain-recruit-before-accept-report');await rejectVerb(ctx,fieldId,'accept','chain-field-before-recruit-report');
  const recruitAcceptKey='chain-recruit-accept-request';value=await followupAction(ctx,value,recruitId,'accept',recruitAcceptKey);status(value,recruitId,'in_progress');
  await rejectVerb(ctx,recruitId,'accept','chain-recruit-duplicate-accept');await rejectVerb(ctx,recruitId,'report','chain-recruit-before-acquisition');await rejectVerb(ctx,recruitId,'claim','chain-recruit-no-reward-claim');
  await ctx.rejected('school-mission',{...args(recruitId,'accept'),targetMissionId:'recruit-knight'},'chain-recruit-client-target-forgery');
  const beforeRecruit=value,oldItems=ctx.items(),oldHeroIds=value.state.heroes.map(h=>h.uuid),oldParty=clone(value.state.party),beforeSchool=clone(value.state.school);
  value=await ctx.action('claim-character',{id:recruit.route.recruitMissionId},'chain-existing-mage-claim');
  const mage=value.state.heroes.find(h=>h.job==='mage');assert(mage?.uuid);assert(!oldHeroIds.includes(mage.uuid));assert.equal(mage.level,1);assert.equal(mage.source,'mission');assert.deepEqual(value.state.party,oldParty,'ordinary acquisition still leaves the new companion on the bench');
  assert.deepEqual(value.state.school,beforeSchool,'existing character acquisition preserves school state');assert.deepEqual(ctx.items(),oldItems);assert.equal(value.state.gold,beforeRecruit.state.gold);assert.deepEqual(value.state.materials,beforeRecruit.state.materials);
  assert.deepEqual(School.forHero(mage),value.school.bonuses);assert.equal(E.stats(mage).hp,Math.round(E.stats(clone(mage)).hp*1.01));
  status(value,recruitId,'ready_to_report');await ctx.rejected('claim-character',{id:'recruit-mage'},'chain-existing-mage-duplicate',/이미/);
  const recruitReportKey='chain-recruit-report-request',recruitReported=await followupAction(ctx,value,recruitId,'report',recruitReportKey);value=recruitReported;status(value,recruitId,'reported');
  await rejectVerb(ctx,recruitId,'report','chain-recruit-distinct-repeat-report');await rejectVerb(ctx,recruitId,'claim','chain-recruit-report-no-reward');
  const schoolAfterRecruit=clone(value.state.school);value=await ctx.action('deploy',{id:mage.id},'chain-existing-mage-deploy');assert.deepEqual(value.state.school,schoolAfterRecruit);assert.deepEqual(value.state.party,[beforeRecruit.state.heroes[0].id,mage.id]);
  let field=status(value,fieldId,'available');assert.equal(field.target.stage,11);assert.equal(field.target.regionId,'graveyard');assert.equal(field.target.difficultyId,'normal');assert.equal(field.target.canEnter,false);assert.equal(field.progress.requiredCleared,10);assert.equal(field.progressRoute.stage,2);
  const fieldAcceptKey='chain-next-field-accept-request';value=await followupAction(ctx,value,fieldId,'accept',fieldAcceptKey);field=status(value,fieldId,'in_progress');
  const fixedTarget=clone(field.target),fixedRoute=clone(field.route);assert.deepEqual(field.route,{difficulty:'normal',stage:11});
  await rejectVerb(ctx,fieldId,'accept','chain-field-duplicate-accept');await rejectVerb(ctx,fieldId,'report','chain-field-report-before-travel');await rejectVerb(ctx,fieldId,'claim','chain-field-no-reward-claim');
  await ctx.rejected('adventure-select',{difficulty:'normal',stage:11,hold:false},'chain-field-locked-existing-world-route',/도달/);
  await ctx.rejected('school-mission',{...args(fieldId,'accept'),stage:11,difficulty:'normal'},'chain-field-client-target-forgery');
  value=await ctx.action('adventure-select',{difficulty:'normal',stage:2,hold:false},'chain-field-existing-progress-route');assert.equal(value.state.stage,2);assert.equal(value.state.hold,false);assert.equal(value.state.paused,false);
  const clearValues=[],killStart=value.state.kills;let enteredTarget=false;
  for(let seconds=0;seconds<3600;seconds++){
   value=await ctx.advance(1);field=mission(value,fieldId);clearValues.push(value.adventure.cleared);
   assert.equal(field.target.stage,fixedTarget.stage,'accepted target stage stays fixed while travel advances');assert.equal(field.target.regionId,fixedTarget.regionId);assert.deepEqual(field.route,fixedRoute);
   if(value.state.stage===11&&value.adventure.cleared===10&&!enteredTarget){enteredTarget=true;assert.equal(field.target.canEnter,true);assert.equal(field.progress.entryUnlocked,true);assert.equal(field.canReport,false,'entering the new field is not a completion');await rejectVerb(ctx,fieldId,'report','chain-field-entered-but-not-completed');}
   if(field.canReport)break;
  }
  assert(enteredTarget,'actual forest round10 completion unlocks entry to graveyard round1');
  for(let stage=2;stage<=11;stage++)assert(clearValues.includes(stage),'normal engine combat actually clears stage '+stage);
  field=status(value,fieldId,'ready_to_report');assert.equal(field.progress.complete,true);assert.equal(value.adventure.cleared,11);assert.equal(value.state.stage,12);assert(value.state.kills>killStart);assert(value.state.heroes.every(h=>h.level>1),'normal progression grows both acquired heroes');
  assert.equal(value.state.school.missions[fieldId].progress.completed,true,'the economy records the actual accepted target completion');assert.equal(value.state.school.missions.journeyCompletion.verifiedCleared.normal,11);assert.equal(value.state.school.missions[fieldId].progress.sequence,value.state.school.missions.journeyCompletion.lastSequence);
  const completedSchool=clone(value.state.school),rewardLedger=ctx.game.db.prepare("SELECT payload FROM ledger WHERE type='school_mission_reward' ORDER BY id").all().map(row=>JSON.parse(row.payload));
  assert.deepEqual(rewardLedger,[{mission:firstId,amount:5}],'only the original first practice adds a professor token reward');
  for(let read=0;read<3;read++){const same=await ctx.get();assert.deepEqual(same.state.school,completedSchool,'same encounter receipt cannot repeat field completion or reward');status(same,fieldId,'ready_to_report');}
  value=await ctx.action('pause',{paused:true},'chain-field-pause-before-report');const beforeReport=value,reportItems=ctx.items(),reportStats=stats(value),reportIdentity=identity(value.state),reportSchool=existingSchool(value);
  const reportKeys=['chain-field-report-race-a','chain-field-report-race-b'],reports=await Promise.all(reportKeys.map(key=>ctx.post('school-mission',args(fieldId,'report'),key)));
  assert.deepEqual(reports.map(row=>row.status).sort(),[200,400],'distinct concurrent report keys commit once');const winner=reports.findIndex(row=>row.status===200),reported=reports[winner].value;School.bind(reported.state);
  status(reported,fieldId,'reported');assert.deepEqual(identity(reported.state),reportIdentity);assert.deepEqual(existingSchool(reported),reportSchool);assert.deepEqual(ctx.items(),reportItems);assert.deepEqual(stats(reported),reportStats);assert.deepEqual(reported.state.battle,beforeReport.state.battle);assert.deepEqual(reported.recruitMissions,beforeReport.recruitMissions);assert.equal(reported.school.revision,beforeReport.school.revision+1);
  assert.equal(ctx.game.db.prepare("SELECT count(*) AS n FROM ledger WHERE type='school-mission' AND json_extract(payload,'$.args.id')=? AND json_extract(payload,'$.args.verb')='report'").get(fieldId).n,1);
  await replay(ctx,fieldId,'report',reportKeys[winner],reported);await rejectVerb(ctx,fieldId,'report','chain-field-distinct-after-report');await rejectVerb(ctx,fieldId,'claim','chain-field-reported-no-reward');
  const beforeRestart=await ctx.get(),oldCookie=ctx.cookie,oldSchool=clone(beforeRestart.state.school),oldMissions=clone(beforeRestart.school.professorMissions),oldStats=stats(beforeRestart),oldIdentity=identity(beforeRestart.state),oldRecruit=clone(beforeRestart.recruitMissions),persistedItems=ctx.items();
  const afterRestart=await ctx.restart();assert.equal(ctx.cookie,oldCookie);assert.deepEqual(afterRestart.state.school,oldSchool);assert.deepEqual(afterRestart.school.professorMissions,oldMissions);assert.deepEqual(stats(afterRestart),oldStats);assert.deepEqual(identity(afterRestart.state),oldIdentity);assert.deepEqual(afterRestart.recruitMissions,oldRecruit);assert.deepEqual(ctx.items(),persistedItems);
  assert.deepEqual(missions(afterRestart).map(m=>m.status),['claimed','reported','reported']);await replay(ctx,recruitId,'report',recruitReportKey,recruitReported);await replay(ctx,fieldId,'report',reportKeys[winner],reported);
  await rejectVerb(ctx,fieldId,'report','chain-field-restart-distinct-report');await rejectVerb(ctx,recruitId,'report','chain-recruit-restart-distinct-report');
  const fresh=await ctx.get(true);assert.notEqual(ctx.cookie,oldCookie);assert.deepEqual(fresh.state.school,oldSchool);assert.deepEqual(fresh.school.professorMissions,oldMissions);
  const paused=await ctx.advance(60);assert.deepEqual(paused.state.school,oldSchool);assert.deepEqual(ctx.game.db.prepare("SELECT payload FROM ledger WHERE type='school_mission_reward' ORDER BY id").all().map(row=>JSON.parse(row.payload)),rewardLedger);
  assert.equal(ctx.game.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 });
 await scenario('explicit maximum school and all-public-companions native final-region boundary',async ctx=>{
  await ctx.get(true);
  // All existing levels/ownership and the native complete track are fixture
  // facts for the endpoint boundary. They are not claimed as normal-play proof.
  ctx.editBoundary(state=>{completedFirstBoundary(state);allPublicCompanionsBoundary(state);state.stage=World.maxStage;state.best=World.maxStage;
   state.adventure={version:World.version,difficulty:'normal',tracks:Object.fromEntries(World.difficulties.map(d=>[d.id,{stage:d.id==='normal'?World.maxStage:1,cleared:d.id==='normal'?World.maxStage:0}])),travelSerial:0,travel:null};state.lastTick=ctx.now;});
  let value=await ctx.get(),recruit=status(value,recruitId,'available');assert.equal(recruit.allCompleted,true);assert.equal(recruit.target,null);assert.equal(recruit.route,null);
  value=await followupAction(ctx,value,recruitId,'accept','chain-all-owned-recruit-accept');status(value,recruitId,'ready_to_report');value=await followupAction(ctx,value,recruitId,'report','chain-all-owned-recruit-report');
  let field=status(value,fieldId,'available');assert.equal(field.target.stage,World.maxStage);assert.equal(field.target.canEnter,true);assert.equal(field.progress.complete,true,'an explicit native completed track satisfies the endpoint without demanding an impossible next stage');assert.deepEqual(field.route,{difficulty:'normal',stage:World.maxStage});assert.equal(field.progressRoute.stage,World.maxStage);
  value=await followupAction(ctx,value,fieldId,'accept','chain-native-endpoint-field-accept');status(value,fieldId,'ready_to_report');value=await followupAction(ctx,value,fieldId,'report','chain-native-endpoint-field-report');status(value,fieldId,'reported');
  assert.equal(value.school.materials.academy_token,0);assert.deepEqual(value.state.school.buildings,{training_ground:3,magic_lab:3});assert.deepEqual(value.state.school.research,{attack:6,health:6,skill_damage:6});assert.equal(value.state.stage,World.maxStage);assert.equal(value.state.kills,0);
  await ctx.rejected('school-upgrade',{kind:'building',id:'training_ground',expectedLevel:3},'chain-native-max-extra-building',/최대/);await ctx.rejected('school-upgrade',{kind:'research',id:'health',expectedLevel:6},'chain-native-max-extra-research',/최대/);
  await rejectVerb(ctx,fieldId,'claim','chain-native-endpoint-no-reward');const restored=await ctx.restart();assert.deepEqual(restored.state.school,value.state.school);assert.deepEqual(restored.school.professorMissions,value.school.professorMissions);
 });

 await scenario('explicit permanently retired accepted recruitment target boundary',async ctx=>{
  await ctx.get(true);ctx.editBoundary(state=>{completedFirstBoundary(state);state.kills=10;state.lastTick=ctx.now;});
  let value=await ctx.get(),recruit=status(value,recruitId,'available');assert.equal(recruit.targetMissionId,'recruit-mage');
  value=await followupAction(ctx,value,recruitId,'accept','chain-retired-fixed-target-accept');status(value,recruitId,'in_progress');
  // Simulate a separately established permanent retirement in this fixture.
  ctx.editBoundary(state=>{state.retiredClasses=[...new Set([...(state.retiredClasses||[]),'mage'])];});
  value=await ctx.get();recruit=status(value,recruitId,'ready_to_report');assert.equal(recruit.targetMissionId,'recruit-mage','accepted target remains stable when its original class permanently retires');assert.equal(recruit.target.retired,true);assert.equal(recruit.target.owned,false);assert.equal(recruit.target.ready,false);
  await ctx.rejected('claim-character',{id:'recruit-mage'},'chain-retired-no-reacquisition',/영구 종료/);
  value=await followupAction(ctx,value,recruitId,'report','chain-retired-fixed-target-report');status(value,recruitId,'reported');assert(value.state.retiredClasses.includes('mage'));assert(!value.state.heroes.some(h=>h.job==='mage'));assert.equal(value.school.materials.academy_token,0);
  await rejectVerb(ctx,recruitId,'claim','chain-retired-no-reward');
 });

 await scenario('explicit legacy inferred clear is not an actual accepted field completion',async ctx=>{
  await ctx.get(true);
  ctx.editBoundary(state=>{completedFirstBoundary(state);allPublicCompanionsBoundary(state);state.stage=11;state.best=100;delete state.adventure;
   const hero=state.heroes.find(h=>state.party.includes(h.id));hero.level=100;hero.tier=5;state.lastTick=ctx.now;});
  let value=await ctx.get();assert.deepEqual(value.state.adventure.legacy,{stage:11,best:100});assert.equal(value.adventure.cleared,100,'unchanged World migration infers the old progression track');
  value=await followupAction(ctx,value,recruitId,'accept','chain-legacy-all-owned-accept');value=await followupAction(ctx,value,recruitId,'report','chain-legacy-all-owned-report');
  let field=status(value,fieldId,'available');assert.equal(field.target.stage,21);assert.equal(field.target.canEnter,true,'the existing migrated track permits travel according to World rules');assert.equal(field.progress.complete,false,'legacy inferred clear alone is not new field-completion evidence');
  value=await followupAction(ctx,value,fieldId,'accept','chain-legacy-fixed-field-accept');status(value,fieldId,'in_progress');assert.equal(value.state.school.missions[fieldId].progress.completed,false);
  await rejectVerb(ctx,fieldId,'report','chain-legacy-inferred-only-report');
  value=await ctx.action('adventure-select',{difficulty:'normal',stage:21,hold:true},'chain-legacy-existing-world-travel');const oldSequence=value.state.school.missions.journeyCompletion.lastSequence;
  for(let seconds=0;seconds<120;seconds++){value=await ctx.advance(1);if(mission(value,fieldId).canReport)break;}
  field=status(value,fieldId,'ready_to_report');assert.equal(field.progress.complete,true);assert.equal(value.state.stage,21);assert.equal(value.adventure.cleared,100,'new proof does not erase or manufacture old World track progress');
  assert.equal(value.state.school.missions[fieldId].progress.completed,true);assert(value.state.school.missions[fieldId].progress.sequence>oldSequence);assert.equal(value.state.school.missions.journeyCompletion.verifiedCleared.normal,21,'real completion supplies separately stored per-difficulty evidence');
  value=await ctx.action('pause',{paused:true},'chain-legacy-pause-proof');value=await followupAction(ctx,value,fieldId,'report','chain-legacy-real-proof-report');status(value,fieldId,'reported');
  const restored=await ctx.restart();assert.deepEqual(restored.state.school,value.state.school);assert.deepEqual(restored.school.professorMissions,value.school.professorMissions);
 });
 console.log('PASS school continuation:',groups,'isolated HTTP groups; zero-token first practice, ordinary mage recruitment and two-party real stages2..11, single no-reward reports/restart; explicit max/all-owned, retired target, native endpoint and legacy-versus-real completion boundaries');
})().catch(error=>{console.error(error);process.exitCode=1;});
