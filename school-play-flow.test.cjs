'use strict';
const {completeProfessorTutorialHTTP}=require('./professor-tutorial-test-helper.cjs');
// A normal HTTP play-through. Only elapsed time is controlled; the flow never
// edits account resources, kills, heroes, gear, progression, or reward records.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const School=require('./school-system.js'),Rewards=require('./school-rewards.cjs'),Config=require('./school-config.js');
const E=require('./engine.js'),D=require('./game-data.js'),Power=require('./combat-power.js'),Combat=require('./combat-effects.js');
const owner='local-player',clone=value=>JSON.parse(JSON.stringify(value));
const reportFile=path.resolve(__dirname,'../ui-polish/school-playflow-audit-20261013.json');
const report={feature:'school normal server play flow',date:'2026-10-13',status:'running',
 isolation:{database:'new OS temporary SQLite file',server:'127.0.0.1 ephemeral port',cookie:'fresh local test session',liveDatabaseOpened:false,liveServerRequested:false,mainFlowFixtureGrants:false},
 acquisition:{...Rewards.config,source:'school-reward-config.cjs',path:'existing server settlement -> actual journey kills -> school-rewards.award',newAcquisitionPathAdded:false},
 evidence:{http:'actual local Node HTTP server and fetch requests',browser:{executed:false,reason:'This test is HTTP-only; native browser/CUA execution is unavailable in the current verification session.'},inertDom:{executedByThisTest:false,separateSuite:'school-ui.test.cjs'}},
 sourceAudit:{read:['AGENTS.md','docs/ROADMAP.md','docs/ARCHITECTURE.md','docs/GAME_DESIGN.md','docs/COMBAT_TRAINING_2026-10-12.md','docs/COMPANION_EQUIPMENT_2026-10-12.md','../ui-polish/school-mvp-audit-20261013.json'],
 priorAudit:'Prior MVP audit describes fixture tokens and historical browser checks. Neither is counted as current zero-token normal-play evidence.',
 currentRules:'Five active party members; independent account school material; two buildings and three research lines; immediate upgrades; no new dungeon/mission payout invented.'},
 checkpoints:[],separateBoundaryCoverage:['school-rules.test.cjs: input, gate and level-cap boundaries','school-rewards.test.cjs: legacy/future acquisition and partial progress','school-integration.test.cjs: all released classes, bench, new/fusion, migration, challenge lock, stale quote, atomic concurrency'],
 limitations:['HTTP tests do not verify screen layout, pointer/keyboard behavior, rendering, or browser console.','Temporary acquisition/cost balance is not long-duration economy validation.']};
let now=1000000,game,server,base,cookie,dir,file,requests=0;
const items=()=>game.db.prepare('SELECT * FROM items WHERE owner=? ORDER BY id').all(owner).map(row=>({...row}));
const stored=()=>({accounts:game.db.prepare('SELECT * FROM accounts ORDER BY id').all().map(row=>({...row})),items:items(),ledger:game.db.prepare('SELECT * FROM ledger ORDER BY id').all().map(row=>({...row})),operations:game.db.prepare('SELECT * FROM operations ORDER BY owner,key').all().map(row=>({...row}))});
const rewardLedger=()=>game.db.prepare("SELECT operation,payload FROM ledger WHERE owner=? AND type='school_reward' ORDER BY created,id").all(owner).map(row=>({...row,payload:JSON.parse(row.payload)}));
function identity(state){return {heroes:state.heroes.map(h=>({id:h.id,uuid:h.uuid,job:h.job,tier:h.tier,level:h.level,xp:h.xp,gear:clone(h.gear||{}),skillRanks:clone(h.skillRanks||{}),cooldown:h.cooldown,skillCursor:h.skillCursor})),party:clone(state.party),gold:state.gold,essence:state.essence,materials:clone(state.materials),retiredClasses:clone(state.retiredClasses||[]),fusionHistory:clone(state.fusionHistory||[]),stage:state.stage,best:state.best,map:state.map,combatTime:state.combatTime};}
function stats(snapshot){
 School.bind(snapshot.state);
 return snapshot.state.heroes.map(h=>({id:h.id,job:h.job,base:E.stats(clone(h)),effective:E.stats(h),skill:E.skill(h),combat:Combat.profile(h,E),power:Power.profile(h,E)}));
}
function checkAccountBonuses(snapshot){
 const bonus=snapshot.school.bonuses;School.bind(snapshot.state);
 for(const h of snapshot.state.heroes){
  const plain=clone(h),baseStats=E.stats(plain),plainSkill=E.skill(plain),skill=E.skill(h);
  assert.deepEqual(E.stats(h),{attack:Math.round(baseStats.attack*(1+bonus.attackPct/100)),hp:Math.round(baseStats.hp*(1+bonus.hpPct/100))},h.job+' receives school once after equipment/class/SP');
  assert.deepEqual(School.forHero(h),bonus,h.job+' shares the account school');
  assert.equal(skill.multiplier,plainSkill.multiplier>0?plainSkill.multiplier*(1+bonus.skillDamagePct/100):plainSkill.multiplier,h.job+' receives the exact damage skill coefficient');
  for(const field of ['healing','shield','attackBuff','cooldown'])assert.equal(skill[field],plainSkill[field],'skill damage research preserves '+field);
  assert(!Object.keys(h).some(key=>/school|academy/i.test(key)),'school fields are not persisted on a hero');
 }
}
async function start(){
 game=new Economy(file,{now:()=>now,rng:()=>.4});server=createGameServer({game});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 base='http://127.0.0.1:'+server.address().port;
}
async function close(){if(!server)return;const current=server;server=undefined;await new Promise((resolve,reject)=>current.close(error=>error?reject(error):resolve()));game=undefined;}
async function get({fresh=false}={}){
 requests++;const response=await fetch(base+'/api/state',{headers:fresh||!cookie?{}:{Cookie:cookie}});
 assert.equal(response.status,200);const header=response.headers.get('set-cookie');if(header)cookie=header.split(';')[0];
 const value=await response.json();School.bind(value.state);return value;
}
async function post(type,args,key){
 requests++;const response=await fetch(base+'/api/action',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({key,type,args})});
 return {status:response.status,value:await response.json()};
}
async function action(type,args,key){const response=await post(type,args,key);assert.equal(response.status,200,JSON.stringify(response.value));School.bind(response.value.state);return response.value;}
async function reject(type,args,key,pattern){const before=stored(),response=await post(type,args,key);assert.equal(response.status,400);assert.match(response.value.error,pattern);assert.deepEqual(stored(),before,'rejected HTTP action rolls back settlement, wallet, items and records');return response.value.error;}
function row(snapshot,kind,id){return snapshot.school[kind==='building'?'buildings':'research'].find(entry=>entry.id===id);}
function auditReward(snapshot,initialKills){
 const kills=snapshot.state.kills-initialKills;
 assert.equal(snapshot.school.materials.academy_token,Math.floor(kills/Rewards.config.killsPerReward)*Rewards.config.tokensPerReward,'wallet comes only from current actual journey kills');
 assert.equal(snapshot.school.acquisition.progress,kills%Rewards.config.killsPerReward,'server preserves the partial reward progress');
 const records=rewardLedger();assert.equal(records.reduce((sum,row)=>sum+row.payload.amount,0),snapshot.school.materials.academy_token,'ledger exactly accounts for every earned token');
 assert.equal(new Set(records.map(row=>row.operation)).size,records.length,'each combat reward operation is recorded once');
}
async function earnAtLeast(tokens,initialKills){
 let value;for(let step=0;step<360;step++){now+=10000;value=await get();auditReward(value,initialKills);if(value.school.materials.academy_token>=tokens)return value;}
 throw Error('Normal starter repeat did not earn the configured school cost within 3600 simulated seconds');
}
function checkpoint(name,value,extra={}){report.checkpoints.push({name,kills:value.state.kills,tokens:value.school.materials.academy_token,progress:value.school.acquisition.progress,buildings:clone(value.state.school.buildings),research:clone(value.state.school.research),bonuses:clone(value.school.bonuses),...extra});}

(async()=>{
 try{
  dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-school-playflow-'));file=path.join(dir,'playflow.sqlite');
  assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));await start();
  const pending=await get({fresh:true});assert.equal(pending.state.heroes.length,0);assert.equal(pending.starterSelection.status,'pending');
  const selected=await action('starter-select',{job:'warrior'},'school-playflow-starter-choice'),initial=await completeProfessorTutorialHTTP({get,action,advance:async seconds=>{now+=seconds*1000;return get();}},{initial:selected,keyPrefix:'school-playflow-tutorial'}),initialKills=initial.state.kills,starterItems=items(),starterIdentity=identity(initial.state);
  assert.match(cookie,/^ninth_session=[a-f0-9]{64}$/);assert.equal(initialKills,0);assert.equal(initial.school.materials.academy_token,0);
  assert.equal(E.maxParty,5);assert.equal(D.maxParty,5);assert.equal(initial.state.heroes.length,1);assert.equal(initial.state.party.length,1);
  assert.deepEqual(initial.school.bonuses,{attackPct:0,hpPct:0,skillDamagePct:0});assert.equal(initial.school.acquisition.progress,0);
  assert.equal(row(initial,'building','training_ground').canUpgrade,false);assert.equal(row(initial,'research','attack').canUpgrade,false);
  checkpoint('new account: zero school resources',initial,{starterItems:starterItems.length,stats:stats(initial)});
  await reject('school-upgrade',{kind:'building',id:'training_ground',expectedLevel:0},'playflow-insufficient-building',/증표/);
  await reject('school-upgrade',{kind:'research',id:'attack',expectedLevel:0},'playflow-missing-building',/건물/);
  await reject('school-upgrade',{kind:'building',id:'training_ground',expectedLevel:0,cost:0},'playflow-client-cost-forgery',/인자/);
  assert.deepEqual(identity(game.read(owner)),starterIdentity);assert.deepEqual(items(),starterItems);
  // Repeating an unlocked normal round is an existing player action, not a fixture.
  await action('hold',{hold:true},'playflow-normal-round-repeat');
  const firstReward=await earnAtLeast(Rewards.config.tokensPerReward,initialKills),firstRewardRecords=rewardLedger();
  assert.equal(firstReward.state.map,'journey');assert.equal(firstReward.state.stage,1);assert.equal(firstReward.state.adventure.difficulty,'normal');
  checkpoint('first real journey reward',firstReward,{simulatedSeconds:(now-1000000)/1000,rewardRecords:firstRewardRecords.length});
  for(let i=0;i<3;i++){const again=await get();assert.deepEqual(again.state.school,firstReward.state.school,'same-time reward completion read cannot pay again');assert.deepEqual(rewardLedger(),firstRewardRecords);}
  const secondReward=await earnAtLeast(firstReward.school.materials.academy_token+Rewards.config.tokensPerReward,initialKills);
  assert.equal(secondReward.state.stage,1);assert(secondReward.state.kills>firstReward.state.kills,'a new normal repeat supplies new kills');
  assert(secondReward.school.materials.academy_token>firstReward.school.materials.academy_token,'new repeated combat can earn the next reward');
  checkpoint('new normal repeat earns another reward',secondReward);
  const totalCost=Config.buildingCostPerLevel*2+Config.researchCostPerLevel*(1+2+1+1);
  const earned=await earnAtLeast(totalCost,initialKills);assert(earned.state.battle,'normal combat leaves an actual ongoing battle');
  const paused=await action('pause',{paused:true},'playflow-pause-before-upgrades'),baseline=stats(paused),beforePurchases=items(),preservedIdentity=identity(paused.state),earnedSchool=clone(paused.state.school);
  for(const item of starterItems)assert(beforePurchases.some(current=>current.id===item.id&&current.state===item.state&&current.bound===item.bound),'original starter UUID, gear state and binding survive normal farming');
  checkpoint('all upgrade materials earned through combat',paused,{simulatedSeconds:(now-1000000)/1000,totalCost,inventoryItems:beforePurchases.length,stats:baseline});
  const requestsMade=[];let value=paused,spent=0;
  async function upgrade(kind,id,expectedLevel){
   const args={kind,id,expectedLevel},key='playflow-upgrade-'+kind+'-'+id+'-'+expectedLevel,cost=row(value,kind,id).cost.academy_token;
   const before=clone(value.state.battle),previousWallet=value.school.materials.academy_token;
   const upgraded=await action('school-upgrade',args,key);spent+=cost;
   assert.equal(upgraded.school.materials.academy_token,previousWallet-cost,'server charges only the configured next-level school cost');
   assert.deepEqual(upgraded.state.battle,before,'school upgrade preserves ongoing enemy HP, party HP, timers, shields and effects');
   assert.deepEqual(identity(upgraded.state),preservedIdentity,'school upgrades preserve hero UUIDs, growth, equipment/SP, party, map, gold and other materials');
   assert.deepEqual(items(),beforePurchases,'school upgrades preserve every inventory row and item UUID');
   assert.equal(upgraded.school.revision,earnedSchool.revision+requestsMade.length+1);checkAccountBonuses(upgraded);
   const committed=stored(),retry=await action('school-upgrade',args,key);
   assert.deepEqual(retry,upgraded,'same HTTP request key returns the exact stored success response');assert.deepEqual(stored(),committed,'retry charges, upgrades and records nothing twice');
   requestsMade.push({key,type:'school-upgrade',args,result:clone(upgraded),cost});value=upgraded;
   checkpoint(kind+' '+id+' -> '+(expectedLevel+1),value,{cost,stats:stats(value)});return value;
  }
  await upgrade('building','training_ground',0);assert.equal(row(value,'research','attack').canUpgrade,true);
  await upgrade('building','magic_lab',0);assert.equal(row(value,'research','skill_damage').canUpgrade,true);
  await upgrade('research','attack',0);assert.equal(stats(value)[0].effective.attack,Math.round(baseline[0].effective.attack*1.01));
  await upgrade('research','attack',1);assert(stats(value)[0].effective.attack>baseline[0].effective.attack,'two percent research measurably increases rounded starter attack');
  await upgrade('research','health',0);assert(stats(value)[0].effective.hp>baseline[0].effective.hp,'health research measurably raises maximum HP');
  assert.equal(value.state.battle.partyHp[0],paused.state.battle.partyHp[0],'raising maximum HP does not give free healing');
  await upgrade('research','skill_damage',0);assert(stats(value)[0].skill.multiplier>baseline[0].skill.multiplier,'skill research measurably raises the damage coefficient');
  const finalStats=stats(value);assert(finalStats[0].power.total>baseline[0].power.total,'shared combat rating includes researched attack, HP and skill damage');
  assert.deepEqual(finalStats[0].combat.stats,{...baseline[0].combat.stats,basicDps:finalStats[0].combat.stats.basicDps},'research preserves all secondary attack/defense/resistance/sustain statistics');
  assert.equal(spent,totalCost);assert.equal(value.school.materials.academy_token,earnedSchool.materials.academy_token-totalCost);
  assert.deepEqual(value.school.bonuses,{attackPct:2,hpPct:1,skillDamagePct:1});
  await reject('school-upgrade',{kind:'research',id:'attack',expectedLevel:0},'playflow-stale-expectation',/변경/);
  await reject('school-upgrade',{kind:'research',id:'attack',expectedLevel:2},'playflow-building-research-gate',/건물/);
  await reject('school-upgrade',{kind:'research',id:'health',expectedLevel:1},requestsMade.find(row=>row.args.id==='health').key,/다른 내용/);
  await reject('school-grant',{academy_token:1000},'playflow-rejected-client-mint',/지원하지/);
  requests++;const forgedRoute=await fetch(base+'/api/school-grant',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({academy_token:1000})});assert.equal(forgedRoute.status,404);
  const finalSchool=clone(value.state.school),finalBattle=clone(value.state.battle),rewardRecords=rewardLedger();
  now+=60000;const pausedLater=await get();assert.deepEqual(pausedLater.state.school,finalSchool,'paused time supplies no reward or lost partial progress');assert.deepEqual(rewardLedger(),rewardRecords);
  const beforeRestartItems=items(),beforeRestartIdentity=identity(pausedLater.state),beforeRestartStats=stats(pausedLater),oldCookie=cookie;
  await close();await start();const reloaded=await get();assert.equal(cookie,oldCookie,'existing isolated HTTP session survives actual server/database restart');
  assert.deepEqual(reloaded.state.school,finalSchool);assert.deepEqual(reloaded.state.battle,finalBattle);assert.deepEqual(identity(reloaded.state),beforeRestartIdentity);assert.deepEqual(items(),beforeRestartItems);assert.deepEqual(stats(reloaded),beforeRestartStats);assert.deepEqual(rewardLedger(),rewardRecords);checkAccountBonuses(reloaded);
  for(const request of requestsMade){const before=stored(),retry=await action(request.type,request.args,request.key);assert.deepEqual(retry,request.result,'committed HTTP success persists across a real restart');assert.deepEqual(stored(),before,'post-restart retries do not mutate persistence');}
  for(let read=0;read<4;read++){const again=await get();assert.deepEqual(again.state.school,finalSchool);assert.deepEqual(stats(again),beforeRestartStats,'repeated state/bonus rebuilding never accumulates research');}
  const freshSession=await get({fresh:true});assert.notEqual(cookie,oldCookie);assert.deepEqual(freshSession.state.school,finalSchool,'new isolated cookie sees the same persisted local test account');
  // The earned kill count also satisfies the existing one-time knight mission.
  const knightMission=freshSession.recruitMissions.find(m=>m.id==='recruit-knight');assert(knightMission?.ready,'normal earning flow satisfies the current knight acquisition mission');
  const acquired=await action('claim-character',{id:knightMission.id},'playflow-new-knight-after-research');checkAccountBonuses(acquired);
  const knight=acquired.state.heroes.find(h=>h.job==='knight');assert(knight?.uuid);assert.equal(knight.level,1);
  const deployed=await action('deploy',{id:knight.id},'playflow-deploy-new-researched-knight');assert(deployed.state.party.includes(knight.id));assert(deployed.state.party.length<=5);checkAccountBonuses(deployed);
  checkpoint('reload, persisted retries, shared stats and new mission hero',deployed,{stats:stats(deployed),allUpgradeRequests:requestsMade.length,rewardRecords:rewardRecords.length});
  assert.equal(game.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  report.status='passed';report.requestCount=requests;report.totalSimulatedSeconds=(now-1000000)/1000;report.totalEarnedTokens=earnedSchool.materials.academy_token;report.totalSpentTokens=spent;report.finalTokens=deployed.school.materials.academy_token;
  report.verified=['zero-resource starter state','insufficient/locked/forged requests roll back atomically','actual journey combat pays the existing reward','same completion timestamp cannot pay twice','a new normal repeat pays normally','two buildings and three research lines paid only with earned school tokens','exact attack/HP/damage coefficient and full secondary stats before/after','no enemy HP reset, battle restart, or free party heal from research','every inventory UUID/state preserved through upgrades','HTTP POST retry and changed-content rejection','actual SQLite/server restart and stored operation replay','no repeated research accumulation','paused combat pays nothing','new mission hero and deployment receive shared research once','five-party maximum agrees across engine/data','temporary SQLite integrity'];
  console.log('PASS school normal play flow: 0 tokens -> actual journey rewards -> both buildings -> attack/HP/skill research -> exact shared stats -> HTTP retry -> real restart, preserved combat/inventory and new mission hero');
 }catch(error){report.status='failed';report.error={message:error.message,stack:error.stack};process.exitCode=1;console.error(error);}
 finally{
  try{await close();}finally{
   if(dir){assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()),'cleanup stays inside the OS temporary directory');fs.rmSync(dir,{recursive:true,force:true});}
   report.completedAt=new Date().toISOString();fs.mkdirSync(path.dirname(reportFile),{recursive:true});fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');
  }
 }
})();
