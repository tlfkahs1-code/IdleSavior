'use strict';
const {completeProfessorTutorialHTTP}=require('./professor-tutorial-test-helper.cjs');
// Real HTTP selection and normal recruitment. All databases and sessions are
// newly isolated OS temporary fixtures. Only legacy cases seed old saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const E=require('./engine.js'),D=require('./game-data.js'),School=require('./school-system.js'),World=require('./world-progression.js');
const owner='local-player',choices=['warrior','priest','knight'],clone=value=>JSON.parse(JSON.stringify(value));let groups=0;
async function scenario(name,run){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-starter-selection-')),file=path.join(dir,'isolated.sqlite');assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));
 let now=1000000,game,server,base,cookie;
 async function start(){game=new Economy(file,{now:()=>now,rng:()=>.4});server=createGameServer({game});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});base='http://127.0.0.1:'+server.address().port;}
 async function close(){if(!server)return;const active=server;server=undefined;await new Promise((resolve,reject)=>active.close(error=>error?reject(error):resolve()));game=undefined;}
 async function get(fresh=false){const response=await fetch(base+'/api/state',{headers:fresh||!cookie?{}:{Cookie:cookie}});assert.equal(response.status,200);const header=response.headers.get('set-cookie');if(header)cookie=header.split(';')[0];const value=await response.json();School.bind(value.state);return value;}
 async function postRoute(route,body){const response=await fetch(base+route,{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:response.status,value:await response.json()};}
 const post=(type,args,key)=>postRoute('/api/action',{type,args,key});
 async function action(type,args,key){const response=await post(type,args,key);assert.equal(response.status,200,JSON.stringify(response.value));School.bind(response.value.state);return response.value;}
 const rows=table=>game.db.prepare('SELECT * FROM '+table+' ORDER BY '+(table==='operations'?'owner,key':'id')).all().map(row=>({...row}));
 const stored=()=>Object.fromEntries(['accounts','items','ledger','operations'].map(table=>[table,rows(table)]));
 async function rejected(type,args,key,pattern){const before=stored(),response=await post(type,args,key);assert.equal(response.status,400);if(pattern)assert.match(response.value.error,pattern);assert.deepEqual(stored(),before,'rejected selection/recruitment leaves currency, UUID items, ledger and operations atomic');return response;}
 const ctx={get game(){return game;},get now(){return now;},get cookie(){return cookie;},get,post,postRoute,action,rejected,rows,stored,
  async advance(seconds){now+=seconds*1000;return get();},async restart(){await close();await start();return get();},
  async readRoute(route){const response=await fetch(base+route,{headers:{Cookie:cookie}});return {status:response.status,value:await response.json()};},
  seedLegacy(state){game.db.prepare('UPDATE accounts SET state=? WHERE id=?').run(JSON.stringify(state),owner);}};
 try{await start();await run(ctx);groups++;}catch(error){error.message=name+': '+error.message;throw error;}
 finally{try{await close();}finally{assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()),'cleanup is confined to the OS temporary directory');fs.rmSync(dir,{recursive:true,force:true});}}
}
function wallets(snapshot){return {gold:snapshot.state.gold,essence:snapshot.state.essence,materials:clone(snapshot.state.materials),school:clone(snapshot.state.school)};}
function identity(state){return {heroes:state.heroes.map(h=>({id:h.id,uuid:h.uuid,job:h.job,tier:h.tier,level:h.level,xp:h.xp,growth:h.growth,gear:clone(h.gear||{}),skillRanks:clone(h.skillRanks||{})})),party:clone(state.party),unlockedClasses:clone(state.unlockedClasses||[]),retiredClasses:clone(state.retiredClasses||[]),gold:state.gold,essence:state.essence,materials:clone(state.materials),school:clone(state.school),stage:state.stage,best:state.best,map:state.map};}
async function replay(ctx,args,key,expected){const before=ctx.stored(),result=await ctx.action('starter-select',args,key);assert.deepEqual(result,expected,'same starter request key returns the exact committed original snapshot');assert.deepEqual(ctx.stored(),before,'starter retry adds no second character, gear, permanent grant or charge');}
const recruit=(snapshot,job)=>snapshot.recruitMissions.find(m=>m.job===job);
async function acquireNormally(ctx,snapshot,job,key){
 const m=recruit(snapshot,job);assert(m?.ready,'existing '+job+' recruitment conditions must be satisfied');const before=wallets(snapshot),items=ctx.rows('items'),party=clone(snapshot.state.party),count=snapshot.state.heroes.length;
 const result=await ctx.action('claim-character',{id:m.id},key),hero=result.state.heroes.find(h=>h.job===job);assert(hero?.uuid);assert.equal(hero.source,'mission');assert.equal(hero.level,1);assert.equal(hero.tier,1);assert.equal(result.state.heroes.length,count+1);assert.deepEqual(wallets(result),before,'original recruitment costs no additional school material or ordinary currency');assert.deepEqual(ctx.rows('items'),items);assert.deepEqual(result.state.party,party);
 assert.equal(recruit(result,job).owned,true);await ctx.rejected('claim-character',{id:m.id},key+'-duplicate',/이미/);
 return ctx.action('deploy',{id:hero.id},key+'-deploy');
}

(async()=>{
 for(const job of choices)await scenario('one-time '+job+' selection and original nonchosen class acquisition',async ctx=>{
  let value=await ctx.get(true);assert.match(ctx.cookie,/^ninth_session=[a-f0-9]{64}$/);assert.equal(value.starterSelection.version,1);assert.equal(value.starterSelection.status,'pending');assert.equal(value.starterSelection.selectedJob,null);assert.equal(value.starterSelection.required,true);assert.equal(value.starterSelection.canSelect,true);assert.deepEqual(value.starterSelection.choices.map(c=>c.job),choices);
  assert.deepEqual(value.state.heroes,[]);assert.deepEqual(value.state.party,[]);assert.deepEqual(value.state.unlockedClasses,[]);assert.equal(value.state.nextId,1);assert.deepEqual(ctx.rows('items'),[]);assert.equal(value.state.kills,0);assert.equal(value.school.materials.academy_token,0);
  const beforeWait=wallets(value);value=await ctx.advance(300);assert.equal(value.starterSelection.status,'pending');assert.equal(value.state.kills,0);assert.equal(value.state.lastTick,ctx.now);assert.deepEqual(wallets(value),beforeWait);assert.deepEqual(ctx.rows('items'),[]);assert.equal(value.school.professorMission.progress.journey_completions,0,'pending account cannot fight, gain tokens or create completion receipts');
  for(const [type,args] of [['pause',{paused:false}],['hold',{hold:true}],['claim-character',{id:'recruit-warrior'}],['school-mission',{id:'first_school_practice',verb:'accept'}],['adventure-select',{difficulty:'normal',stage:1,hold:false}]])await ctx.rejected(type,args,'starter-pending-'+type,/첫 직업/);
  const beforeQuote=ctx.stored(),quote=await ctx.postRoute('/api/quote',{mode:'auto-equip',heroId:1});assert.equal(quote.status,400);assert.match(quote.value.error,/첫 직업/);assert.deepEqual(ctx.stored(),beforeQuote);
  const inventory=await ctx.readRoute('/api/items'),skills=await ctx.readRoute('/api/skills');assert.equal(inventory.status,200);assert.deepEqual(inventory.value.items,[]);assert.equal(skills.status,200);assert.deepEqual(skills.value.heroes,[]);
  for(const args of [{job:'mage'},{job:'warrior',gold:0},{},{job:1},{job:null},null,[]])await ctx.rejected('starter-select',args,'starter-invalid-'+JSON.stringify(args));
  const selectedWallet=wallets(value),key='starter-choice-'+job,selectionArgs={job},results=await Promise.all([ctx.post('starter-select',selectionArgs,key),ctx.post('starter-select',selectionArgs,key)]);
  assert(results.every(result=>result.status===200));assert.deepEqual(results[0].value,results[1].value,'same-key concurrent selection is one committed grant');const selected=results[0].value;School.bind(selected.state);value=selected;
  assert.equal(value.starterSelection.status,'selected');assert.equal(value.starterSelection.selectedJob,job);assert.equal(value.starterSelection.canSelect,false);assert.equal(value.starterSelection.required,false);assert.deepEqual(value.state.starterSelection,{version:1,status:'selected',selectedJob:job});
  assert.equal(value.state.heroes.length,1);const starter=value.state.heroes[0];assert.equal(starter.job,job);assert.match(starter.uuid,/^[0-9a-f-]{36}$/);assert.equal(starter.source,'starter');assert.equal(starter.level,1);assert.equal(starter.tier,1);assert.equal(starter.xp,0);assert.equal(starter.growth,0);assert.deepEqual(value.state.party,[starter.id]);assert.deepEqual(value.state.unlockedClasses,[job]);assert.equal(value.state.kills,0);assert.equal(value.state.lastTick,ctx.now);assert.equal(value.state.paused,false);assert.deepEqual(wallets(value),selectedWallet,'starter choice itself creates no school or ordinary currency cost/reward');
  const gear=ctx.rows('items');assert.equal(gear.length,2);assert.deepEqual(gear.map(item=>item.definition).sort(),['iron_blade','leather_armor']);assert(gear.every(item=>item.state==='equipped'&&item.bound===1&&item.owner===owner));assert.deepEqual(Object.values(starter.gear).sort(),gear.map(item=>item.id).sort());assert.equal(new Set(gear.map(item=>item.id)).size,2);
  const grantRows=ctx.game.db.prepare("SELECT payload FROM ledger WHERE type='hero_mission'").all().map(row=>JSON.parse(row.payload));assert.deepEqual(grantRows,[{mission:recruit(value,job).id,heroId:starter.id,uuid:starter.uuid,job,permanent:true}]);
  assert.equal(ctx.game.db.prepare('SELECT count(*) AS n FROM operations WHERE key=?').get(key).n,1);await replay(ctx,selectionArgs,key,selected);
  value=await completeProfessorTutorialHTTP(ctx,{initial:value,keyPrefix:'starter-flow-professor-'+job});
  for(const other of choices)await ctx.rejected('starter-select',{job:other},'starter-distinct-'+other,/이미 선택/);await ctx.rejected('starter-select',{job:choices.find(other=>other!==job)},key,/다른 내용/);
  await ctx.rejected('claim-character',{id:recruit(value,job).id},'starter-chosen-original-claim',/이미/);
  for(const other of choices.filter(other=>other!==job)){const m=recruit(value,other),definition=D.recruitMissions.find(entry=>entry.id===m.id);assert.deepEqual(m.conditions.map(c=>({key:c.key,target:c.target})),definition.conditions,'nonchosen '+other+' keeps every original condition');if(!m.ready)await ctx.rejected('claim-character',{id:m.id},'starter-nonchosen-premature-'+other,/조건/);}
  const preRestart=await ctx.action('pause',{paused:true},'starter-before-restart-pause'),savedIdentity=identity(preRestart.state),savedItems=ctx.rows('items'),oldCookie=ctx.cookie;
  value=await ctx.restart();assert.equal(ctx.cookie,oldCookie);assert.deepEqual(identity(value.state),savedIdentity);assert.deepEqual(ctx.rows('items'),savedItems);assert.equal(value.starterSelection.selectedJob,job);assert.equal(value.starterSelection.canSelect,false);await replay(ctx,selectionArgs,key,selected);
  await ctx.action('pause',{paused:false},'starter-normal-recruitment-resume');value=await ctx.get();
  const needed=choices.filter(other=>other!==job);let elapsed=0;
  for(;elapsed<1200;elapsed++){
   for(const other of [...needed,'mage']){const m=recruit(value,other);if(m?.ready)value=await acquireNormally(ctx,value,other,'starter-normal-'+job+'-'+other);}
   if(needed.every(other=>recruit(value,other).owned))break;
   value=await ctx.advance(1);
  }
  assert(needed.every(other=>recruit(value,other).owned),'normal combat satisfies all nonchosen original warrior/knight/priest acquisition conditions');
  assert(value.state.kills>0);assert(value.state.progress.bosses>0||job==='priest','nonchosen cleric requires and receives the original boss condition');
  assert.equal(value.state.heroes.filter(h=>h.source==='starter').length,1);assert.equal(value.state.heroes.find(h=>h.source==='starter').uuid,starter.uuid);assert.equal(value.starterSelection.selectedJob,job);assert(value.state.party.length<=5);
  for(const other of choices){assert.equal(value.state.heroes.filter(h=>h.job===other).length,1);assert.equal(recruit(value,other).ready,false);}
  assert.equal(ctx.game.db.prepare("SELECT count(*) AS n FROM ledger WHERE type='hero_mission' AND json_extract(payload,'$.job')=?").get(job).n,1,'selected class retains exactly one permanent grant');
  value=await ctx.action('pause',{paused:true},'starter-normal-final-pause');const finalIdentity=identity(value.state),finalItems=ctx.rows('items');const restored=await ctx.restart();assert.deepEqual(identity(restored.state),finalIdentity);assert.deepEqual(ctx.rows('items'),finalItems);assert.equal(restored.starterSelection.selectedJob,job);await ctx.rejected('starter-select',{job},'starter-final-restart-duplicate',/이미 선택/);
 });

 await scenario('explicit markerless legacy roster preserves UUIDs gear growth SP and school',async ctx=>{
  const pending=await ctx.get(true);assert.equal(pending.starterSelection.status,'pending');
  // Construct a genuine old persisted save without the new selection field.
  // Only this named legacy fixture uses direct temp-DB state/item setup.
  const blade=ctx.game.createItem(owner,'iron_blade','legacy-fixture',false),armor=ctx.game.createItem(owner,'leather_armor','legacy-fixture',false);
  for(const item of [blade,armor])ctx.game.db.prepare("UPDATE items SET state='equipped',bound=1 WHERE id=?").run(item.id);
  const old=E.fresh();old.version=2;old.lastTick=ctx.now;old.paused=true;old.map='journey';old.heroes=[{id:1,uuid:'legacy-warrior-uuid',job:'warrior',tier:4,level:44,xp:33,growth:123,cooldown:2,gear:{weapon:blade.id},skillRanks:{warrior_passive_attack:2}},{id:2,uuid:'legacy-priest-uuid',job:'priest',tier:3,level:35,xp:17,growth:456,cooldown:1,gear:{armor:armor.id},skillRanks:{priest_passive_vitality:3}}];old.party=[2,1];old.nextId=3;old.unlockedClasses=['warrior','priest','mage'];old.retiredClasses=['knight'];old.gold=4321;old.essence=77;old.materials={shard:8,sunstone:7,essence:6};old.stage=33;old.best=40;old.kills=99;old.school={version:1,revision:3,buildings:{training_ground:1,magic_lab:0},research:{attack:1,health:1,skill_damage:0},materials:{academy_token:5}};School.ensure(old);World.ensure(old);delete old.starterSelection;delete old.professorTutorial;ctx.seedLegacy(old);
  const expected=identity(old),beforeItems=ctx.rows('items'),beforeLedger=ctx.rows('ledger'),loaded=await ctx.restart();assert.equal(loaded.starterSelection.status,'legacy');assert.equal(loaded.starterSelection.canSelect,false);assert.equal(loaded.starterSelection.required,false);assert.equal(loaded.starterSelection.selectedJob,null);assert.equal(loaded.state.starterSelection,undefined);assert.deepEqual(identity(loaded.state),expected);assert.deepEqual(ctx.rows('items'),beforeItems);assert.deepEqual(ctx.rows('ledger'),beforeLedger);
  for(const job of choices)await ctx.rejected('starter-select',{job},'starter-legacy-roster-block-'+job,/기존 계정/);
  const restarted=await ctx.restart();assert.deepEqual(identity(restarted.state),expected);assert.deepEqual(ctx.rows('items'),beforeItems);assert.deepEqual(ctx.rows('ledger'),beforeLedger);
 });

 await scenario('explicit empty markerless retired account is legacy and receives no replacement gift',async ctx=>{
  const pending=await ctx.get(true),old=clone(pending.state);delete old.starterSelection;delete old.professorTutorial;old.heroes=[];old.party=[];old.unlockedClasses=choices.slice();old.retiredClasses=choices.slice();old.paused=false;old.lastTick=ctx.now;ctx.seedLegacy(old);
  const loaded=await ctx.restart();assert.equal(loaded.starterSelection.status,'legacy');assert.equal(loaded.starterSelection.canSelect,false);assert.equal(loaded.starterSelection.required,false);assert.deepEqual(loaded.state.heroes,[]);assert.deepEqual(ctx.rows('items'),[]);assert.deepEqual(ctx.rows('ledger'),[]);
  for(const job of choices)await ctx.rejected('starter-select',{job},'starter-empty-legacy-block-'+job,/기존 계정/);
  const after=await ctx.advance(300);assert.equal(after.starterSelection.status,'legacy');assert.deepEqual(after.state.heroes,[]);assert.equal(after.state.kills,0);assert.deepEqual(wallets(after),wallets(loaded));assert.deepEqual(after.state.retiredClasses,choices);assert.deepEqual(ctx.rows('items'),[]);assert.deepEqual(ctx.rows('ledger'),[]);
 });
 console.log('PASS starter selection:',groups,'isolated HTTP groups; empty pending freeze/guard, all three one-time choices, UUID/bound starter gear and shared permanent grants, atomic retries, actual original nonchosen recruitment/boss conditions, restart, and explicit markerless populated/retired-empty legacy preservation');
})().catch(error=>{console.error(error);process.exitCode=1;});
