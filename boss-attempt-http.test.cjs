'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs'),Boss=require('./boss-attempts.cjs');
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
const owner='local-player';
async function fixture(run){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-boss-http-')),file=path.join(dir,'fixture.sqlite');let now=1000000,game=new Economy(file,{now:()=>now,rng:()=>.99}),server,base;
 prepareProfessorAccount(game,{advance:seconds=>{now+=seconds*1000;},keyPrefix:'boss-http-tutorial'});
 game.transaction(()=>{
  const s=game.read(owner),first=s.heroes[0];s.heroes=['warrior','knight','priest','mage','shaman'].map((job,index)=>index===0?{...first,level:200,tier:9}:{id:index+1,uuid:randomUUID(),job,tier:9,level:200,xp:0,growth:0,cooldown:3,gear:{}});
  s.party=s.heroes.map(hero=>hero.id);s.nextId=6;s.map='journey';s.stage=3;s.best=100;s.paused=true;s.battle=null;s.lastTick=now;for(const row of Object.values(s.adventure.tracks)){row.stage=3;row.cleared=99;}game.write(owner,s);
 });
 const token=game.token(),executionId=randomUUID();
 async function open(){server=createGameServer({game});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;assert.notEqual(server.address().port,4177);}
 async function request(body,{execution=executionId,cookie=token,get=false}={}){
  const headers={Cookie:'ninth_session='+cookie,'X-Game-Execution':execution};if(!get)Object.assign(headers,{Origin:base,'Content-Type':'application/json'});
  const response=await fetch(base+(get?'/api/state':'/api/action'),{method:get?'GET':'POST',headers,...(!get?{body:JSON.stringify(body)}:{})});return {status:response.status,data:await response.json()};
 }
 const ctx={get game(){return game;},executionId,get now(){return now;},advance(ms){now+=ms;},get(options){return request(null,{...options,get:true});},
  action(verb,args={},key=randomUUID(),options){return request({key,type:'boss-attempt',args:{verb,...args}},options);},raw:request,
  async restart(){await new Promise(resolve=>server.close(resolve));game=new Economy(file,{now:()=>now,rng:()=>.99});await open();}
 };
 try{await open();await ctx.get();await run(ctx);}
 finally{if(server?.listening)await new Promise(resolve=>server.close(resolve));else game.close();assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});}
}

test('HTTP simultaneous entry and request retries produce one attempt; concurrent terminal commands produce one outcome',()=>fixture(async ctx=>{
 const key=randomUUID(),args={stage:50,difficulty:'normal'};
 const responses=await Promise.all([ctx.action('enter',args,key),ctx.action('enter',args,key),ctx.action('enter',args)]);
 assert.equal(responses[0].status,200);assert.equal(responses[1].status,200);assert.equal(responses[2].status,400);
 const id=responses[0].data.bossAttempt.attemptId;assert.equal(responses[1].data.bossAttempt.attemptId,id);assert.equal(ctx.game.db.prepare('SELECT count(*) n FROM boss_attempts').get().n,1);
 const ended=await Promise.all([ctx.action('forfeit',{attemptId:id}),ctx.action('disconnect',{attemptId:id})]);
 assert(ended.every(response=>response.status===200));assert.equal(ended[0].data.bossAttempt.status,ended[1].data.bossAttempt.status);
 assert.equal(ctx.game.db.prepare("SELECT count(*) n FROM ledger WHERE type='boss_attempt_result'").get().n,1);
 const returned=await Promise.all([ctx.action('return',{attemptId:id}),ctx.action('return',{attemptId:id})]);
 assert(returned.every(response=>response.status===200));assert.equal(returned[0].data.bossAttempt.returnedAt,returned[1].data.bossAttempt.returnedAt);
}));

test('HTTP actual engine victory is preserved after refresh; no invented reward can be claimed',()=>fixture(async ctx=>{
 const before=(await ctx.get()).data,entered=await ctx.action('enter',{stage:10,difficulty:'normal'});assert.equal(entered.status,200);
 const id=entered.data.bossAttempt.attemptId;let fight={status:200,data:{bossAttempt:entered.data.bossAttempt}};
 for(let i=0;i<200&&fight.data.bossAttempt.status==='ACTIVE';i++){ctx.advance(1000);fight=await ctx.action('heartbeat',{attemptId:id});assert.equal(fight.status,200);}
 assert.equal(fight.data.bossAttempt.status,'VICTORY');
 assert(fight.data.bossAttempt.events.some(event=>event.attacks.some(attack=>attack.damage>0)));
 const refresh=await ctx.get({execution:randomUUID()});assert.equal(refresh.data.bossAttempt.status,'VICTORY');assert.equal(refresh.data.bossAttempt.screen,'RESULT');
 assert.equal((await ctx.action('claim',{attemptId:id})).status,400);assert.equal((await ctx.action('result',{attemptId:id,status:'VICTORY'})).status,400);
 const after=(await ctx.get()).data;for(const field of ['gold','kills','essence'])assert.equal(after.state[field],before.state[field]);assert.deepEqual(after.items,before.items);
 assert.deepEqual(after.bossAttempt.rewards,[]);assert.equal(after.bossAttempt.rewardStatus,'NOT_CONNECTED');
}));

test('HTTP ordinary polling does not renew lease; same execution can recover but a refreshed execution cannot',()=>fixture(async ctx=>{
 const first=(await ctx.action('enter',{stage:50,difficulty:'normal'})).data.bossAttempt;
 ctx.advance(3000);const polling=(await ctx.get()).data.bossAttempt;assert.equal(polling.connection,'grace');assert.equal(polling.lastHeartbeatAt,first.lastHeartbeatAt);
 const recovered=await ctx.action('heartbeat',{attemptId:first.attemptId});assert.equal(recovered.status,200);assert.equal(recovered.data.bossAttempt.connectedElapsedMs,0);
 assert.equal((await ctx.action('heartbeat',{attemptId:first.attemptId},undefined,{execution:randomUUID()})).status,400);
 const refresh=await ctx.get({execution:randomUUID()});assert.equal(refresh.data.bossAttempt.resultReason,'execution_replaced');
 assert.equal((await ctx.action('heartbeat',{attemptId:first.attemptId})).status,400);
 assert.equal((await ctx.action('return',{attemptId:first.attemptId},undefined,{execution:randomUUID()})).status,200);
}));

test('HTTP real watchdog expires an abandoned attempt without a state request',()=>fixture(async ctx=>{
 const run=(await ctx.action('enter',{stage:50,difficulty:'normal'})).data.bossAttempt;
 let resolveSweep;const swept=new Promise(resolve=>{resolveSweep=resolve;}),original=ctx.game.sweepBossAttempts.bind(ctx.game);
 ctx.game.sweepBossAttempts=()=>{const count=original();if(count)resolveSweep(count);return count;};
 ctx.advance(Boss.config.timeoutMs);
 let timer;try{assert.equal(await Promise.race([swept,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('watchdog did not run')),3000);})]),1);}finally{clearTimeout(timer);}
 assert.equal(Boss.read(ctx.game,owner,run.attemptId).resultReason,'connection_timeout');
 const late=await ctx.action('heartbeat',{attemptId:run.attemptId});assert.equal(late.status,400);assert.equal((await ctx.get()).data.bossAttempt.status,'DEFEAT');
}));

test('HTTP server restart ends ACTIVE attempt and keeps its result across another restart',()=>fixture(async ctx=>{
 const before=(await ctx.get()).data,run=(await ctx.action('enter',{stage:50,difficulty:'normal'})).data.bossAttempt;
 await ctx.restart();const result=(await ctx.get()).data;assert.equal(result.bossAttempt.status,'DEFEAT');assert.equal(result.bossAttempt.resultReason,'server_restart');assert.equal(result.bossAttempt.attemptId,run.attemptId);
 await ctx.restart();assert.equal((await ctx.get()).data.bossAttempt.resultReason,'server_restart');
 assert.equal((await ctx.action('heartbeat',{attemptId:run.attemptId})).status,400);
 const back=await ctx.action('return',{attemptId:run.attemptId});assert.equal(back.data.state.stage,before.state.stage);assert.equal(back.data.state.adventure.difficulty,before.state.adventure.difficulty);assert.deepEqual(back.data.items,before.items);
}));

test('HTTP requires authenticated session and rejects battle-reset actions during a pending result',()=>fixture(async ctx=>{
 assert.equal((await ctx.action('enter',{stage:50,difficulty:'normal'},undefined,{cookie:'0'.repeat(64)})).status,401);
 assert.equal((await ctx.action('enter',{stage:50,difficulty:'normal'},undefined,{execution:'not-a-uuid'})).status,400);
 const run=(await ctx.action('enter',{stage:50,difficulty:'normal'})).data.bossAttempt;
 for(const type of ['map','party-formation','equip','school-upgrade','skill-invest','upgrade']){
  const response=await ctx.raw({key:randomUUID(),type,args:{}});assert.equal(response.status,400);assert.match(response.data.error,/보스 도전 결과/);
 }
 assert.equal((await ctx.action('disconnect',{attemptId:run.attemptId})).data.bossAttempt.resultReason,'client_exit');
 assert.equal((await ctx.raw({key:randomUUID(),type:'map',args:{id:'journey'}})).status,400);
 assert.equal((await ctx.action('return',{attemptId:run.attemptId})).status,200);
 assert.equal((await ctx.raw({key:randomUUID(),type:'map',args:{id:'journey'}})).status,200);
}));
