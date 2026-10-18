'use strict';

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {createFixture}=require('./boss-phase2-test-helper.cjs'),{createGameServer}=require('./server-v2.cjs');

async function fixture(run){
 const ctx=createFixture(),server=createGameServer({game:ctx.game}),token=ctx.game.token();ctx.context.sessionId=token;
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;assert.notEqual(server.address().port,4177);
 ctx.http=async(verb,args={},key=randomUUID(),execution=ctx.context.executionId)=>{
  const response=await fetch(base+'/api/action',{method:'POST',headers:{Cookie:'ninth_session='+token,Origin:base,'Content-Type':'application/json','X-Game-Execution':execution},body:JSON.stringify({key,type:'boss-attempt',args:{verb,...args}})});
  return {status:response.status,data:await response.json()};
 };
 ctx.httpTick=async id=>{ctx.advance(1000);const r=await ctx.http('heartbeat',{attemptId:id});assert.equal(r.status,200);return r.data.bossAttempt;};
 ctx.httpUntil=async(run,predicate,max=60)=>{let current=run;for(let i=0;i<max&&!predicate(current);i++){assert.equal(current.status,'ACTIVE');current=await ctx.httpTick(run.attemptId);}assert(predicate(current));return current;};
 try{await run(ctx,{base,port:server.address().port});}
 finally{await new Promise(resolve=>server.close(resolve));ctx.close();}
}

test('HTTP duplicate and concurrent manual commands consume one cooldown and apply one skill hit',()=>fixture(async ctx=>{
 const c=ctx.reserve(),entered=await ctx.http('enter',{stage:100,difficulty:'hell',manualSkills:[c]});assert.equal(entered.status,200);
 const run=entered.data.bossAttempt,args=ctx.manual(run,c),key=randomUUID();
 const first=await ctx.http('manual-skill',args,key);assert.equal(first.status,200);
 const responses=await Promise.all([ctx.http('manual-skill',args,key),ctx.http('manual-skill',args,key),ctx.http('manual-skill',args)]);
 assert.deepEqual(responses.map(r=>r.status),[200,200,400]);
 const stored=ctx.stored(run.attemptId);assert.equal(stored.events.length,1);assert.equal(stored.events[0].attacks.length,1);assert.equal(stored.events[0].attacks[0].swings,0);
 assert.equal(responses[0].data.bossAttempt.bossHp,responses[1].data.bossAttempt.bossHp);
 ctx.advance(1000);const mixed=await Promise.all([ctx.http('heartbeat',{attemptId:run.attemptId}),ctx.http('manual-skill',args)]);assert.deepEqual(mixed.map(r=>r.status),[200,400]);
 const attack=mixed[0].data.bossAttempt.events.at(-1).attacks.find(a=>a.id===c.heroId);assert.equal(attack.swings,1);assert(!attack.skill);
 assert.equal((await ctx.http('manual-skill',{...args,damage:1e9})).status,400);
}));

test('HTTP five-party battle executes A defense and B interruption through real action responses',()=>fixture(async(ctx,server)=>{
 const c=ctx.reserve(),evidence={transport:'real HTTP on an ephemeral isolated port',port:server.port,fixture:'five existing classes, level 70; boundary-only armor HP option 100000 per hero; no boss HP or result injection',steps:[]};
 const initial=ctx.game.read(ctx.owner);evidence.before={gold:initial.gold,essence:initial.essence,kills:initial.kills,progress:initial.progress,school:initial.school};
 let response=await ctx.http('enter',{stage:100,difficulty:'hell',manualSkills:[c]});assert.equal(response.status,200);let run=response.data.bossAttempt;evidence.steps.push({step:'enter',run});
 run=await ctx.httpUntil(run,r=>r.patternState.current?.kind==='A');const a=run.patternState.current.patternId;evidence.steps.push({step:'pattern A warning',run});
 const args={attemptId:run.attemptId,patternId:a},key=randomUUID();const guards=await Promise.all([ctx.http('guard',args,key),ctx.http('guard',args,key),ctx.http('guard',args)]);assert.deepEqual(guards.map(r=>r.status),[200,200,400]);
 run=guards[0].data.bossAttempt;evidence.steps.push({step:'guard accepted',run});
 run=await ctx.httpUntil(run,r=>r.patternState.lastResult?.patternId===a);assert.equal(run.patternState.lastResult.result,'GUARDED');assert.equal(run.patternState.lastResult.impacts.length,5);evidence.steps.push({step:'pattern A reduced AoE resolved',run});
 run=await ctx.httpUntil(run,r=>r.patternState.current?.kind==='B');const b=run.patternState.current.patternId;evidence.steps.push({step:'pattern B warning',run});
 response=await ctx.http('manual-skill',ctx.manual(run,c,run.battle.enemies[0].key,b));assert.equal(response.status,200);run=response.data.bossAttempt;assert.equal(run.patternState.lastResult.result,'INTERRUPTED');evidence.steps.push({step:'manual hit interrupts B',run});
 ctx.advance(3000);response=await ctx.http('manual-skill',ctx.manual(run,c));assert.equal(response.status,400);assert.match(response.data.error,/접속 확인/);
 response=await ctx.http('heartbeat',{attemptId:run.attemptId});assert.equal(response.status,200);assert.equal(response.data.bossAttempt.patternState.stunnedRemainingMs,run.patternState.stunnedRemainingMs);evidence.steps.push({step:'grace recovery preserves cooldown and incapacitation',run:response.data.bossAttempt});
 response=await ctx.http('forfeit',{attemptId:run.attemptId});assert.equal(response.status,200);assert.equal(response.data.bossAttempt.status,'FORFEIT');
 response=await ctx.http('return',{attemptId:run.attemptId});assert.equal(response.status,200);assert.equal(response.data.bossAttempt.screen,'RETURNED');evidence.steps.push({step:'normal farming return approved',run:response.data.bossAttempt});
 const after=ctx.game.read(ctx.owner);evidence.after={gold:after.gold,essence:after.essence,kills:after.kills,progress:after.progress,school:after.school};assert.deepEqual(evidence.after,evidence.before);
 if(process.env.IDLESAVIOR_BOSS_PHASE2_PROOF_DIR){const dir=path.resolve(process.env.IDLESAVIOR_BOSS_PHASE2_PROOF_DIR);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'http-play-evidence.json'),JSON.stringify(evidence,null,2));}
}));

test('HTTP exact pattern deadline rejects input and a new execution cannot issue manual commands',()=>fixture(async ctx=>{
 const c=ctx.reserve();let r=await ctx.http('enter',{stage:100,difficulty:'hell',manualSkills:[c]}),run=await ctx.httpUntil(r.data.bossAttempt,v=>v.patternState.current?.kind==='A');
 const id=run.patternState.current.patternId;while(run.patternState.current.remainingMs>1000)run=await ctx.httpTick(run.attemptId);
 ctx.advance(1000);r=await ctx.http('guard',{attemptId:run.attemptId,patternId:id});assert.equal(r.status,400);assert.match(r.data.error,/대응 시간이/);
 r=await ctx.http('heartbeat',{attemptId:run.attemptId});assert.equal(r.data.bossAttempt.patternState.lastResult.result,'UNGUARDED');
 r=await ctx.http('manual-skill',ctx.manual(run,c),randomUUID(),randomUUID());assert.equal(r.status,400);assert.match(r.data.error,/실행 세션/);
 const before=ctx.stored(run.attemptId).combat;ctx.advance(10000);r=await ctx.http('manual-skill',ctx.manual(run,c));assert.equal(r.status,400);assert.equal(ctx.stored(run.attemptId).resultReason,'connection_timeout');assert.deepEqual(ctx.stored(run.attemptId).combat,before);
}));

test('HTTP different successful commands cannot overwrite a committed result or affect the next attempt',()=>fixture(async ctx=>{
 const c=ctx.reserve();let response=await ctx.http('enter',{stage:100,difficulty:'hell',manualSkills:[c]}),run=response.data.bossAttempt,key=randomUUID(),args=ctx.manual(run,c);
 assert.equal((await ctx.http('manual-skill',args,key)).status,200);
 assert.equal((await ctx.http('manual-skill',{...args,skillId:'warrior_skill_0'},key)).status,400);
 const ended=await Promise.all([ctx.http('forfeit',{attemptId:run.attemptId}),ctx.http('manual-skill',args)]);assert.equal(ended[0].status,200);assert.equal(ended[1].status,400);
 assert.equal(ctx.game.db.prepare("SELECT count(*) n FROM ledger WHERE type='boss_attempt_result'").get().n,1);
 await ctx.http('return',{attemptId:run.attemptId});response=await ctx.http('enter',{stage:100,difficulty:'hell',manualSkills:[c]});const next=response.data.bossAttempt,before=ctx.stored(next.attemptId);
 const replay=await ctx.http('manual-skill',args,key);assert.equal(replay.status,200);assert(replay.data.bossAction.replayed);assert.equal(replay.data.bossAttempt.attemptId,next.attemptId);assert.deepEqual(ctx.stored(next.attemptId),before);
 assert.equal((await ctx.http('manual-skill',args)).status,400);
}));
