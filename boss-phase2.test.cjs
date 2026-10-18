'use strict';

const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const Boss=require('./boss-attempts.cjs'),{fixture}=require('./boss-phase2-test-helper.cjs');
const copy=v=>JSON.parse(JSON.stringify(v));
const pattern=kind=>run=>run.patternState.current?.kind===kind;
function result(ctx,run){return ctx.until(run,r=>r.patternState.lastResult!==null);}
function account(ctx){const s=ctx.game.read(ctx.owner);delete s.lastTick;delete s.events;delete s.log;return {...s,itemRows:ctx.game.db.prepare('SELECT * FROM items ORDER BY id').all()};}

test('entry validates actual party identities, effective upgrade skill, unlocked spells and one reservation per hero',()=>fixture(ctx=>{
 const c=ctx.reserve(),before=account(ctx);
 for(const choices of [[{...c,heroUuid:randomUUID()}],[{...c,heroId:999}],[{...c,skillId:'priest_skill_3'}],[{...c,skillId:'warrior_skill_0'}],[c,c],[{...c,cooldown:0}]])assert.throws(()=>ctx.enter(choices),/예약|인자|스킬/);
 const run=ctx.enter([c]);assert.equal(run.combatVersion,2);assert.equal(run.skillState[0].reservedSkillId,c.skillId);assert.equal(run.skillState[0].cooldownScope,'hero');assert.equal(run.partySnapshot.length,5);assert.deepEqual(account(ctx),before);
 assert.throws(()=>ctx.request('reserve',{attemptId:run.attemptId,manualSkills:[]}),/명령/);
 assert.throws(()=>ctx.request('heartbeat',{attemptId:run.attemptId,manualSkills:[]}),/인자/);
}));

test('locked and passive skills cannot be reserved even when their IDs exist in skill-tree definitions',()=>fixture(ctx=>{
 const c=ctx.reserve(4,'paladin_skill_4');assert.throws(()=>ctx.enter([c]),/해금된 스킬/);
 assert.throws(()=>ctx.enter([{...c,skillId:'paladin_passive_attack'}]),/해금된 스킬/);
},{level:1}));

test('manual skill uses one shared cooldown, never ticks the battle or renews heartbeat, and preserves auto cursor',()=>fixture(ctx=>{
 const c=ctx.reserve(),run=ctx.enter([c]),key=randomUUID(),args=ctx.manual(run,c),baseline=account(ctx);
 const first=ctx.request('manual-skill',args,key).bossAttempt;
 assert.equal(first.connectedElapsedMs,0);assert.equal(first.lastHeartbeatAt,run.lastHeartbeatAt);assert.equal(first.battle.second,run.battle.second);
 const attack=first.events.at(-1).attacks[0];assert.equal(attack.manual,true);assert.equal(attack.swings,0);assert.equal(first.skillState[0].skillCursor,0);assert(first.skillState[0].cooldown>0);
 const replay=ctx.request('manual-skill',args,key);assert.equal(replay.bossAction.replayed,true);assert.equal(replay.bossAttempt.events.length,first.events.length);assert.equal(replay.bossAttempt.bossHp,first.bossHp);
 assert.throws(()=>ctx.request('manual-skill',args),/쿨타임/);assert.deepEqual(account(ctx),baseline);
 const next=ctx.tick(run.attemptId);assert(!next.events.at(-1).attacks.find(a=>a.id===c.heroId).skill);assert.equal(next.events.at(-1).attacks.find(a=>a.id===c.heroId).swings,1);
}));

test('wrong character, UUID, skill, target, attempt, execution and client-forged damage requests have no effect',()=>fixture(ctx=>{
 const c=ctx.reserve(),run=ctx.enter([c]),args=ctx.manual(run,c),before=copy(ctx.stored(run.attemptId));
 for(const bad of [{heroId:999},{heroUuid:randomUUID()},{skillId:'warrior_skill_0'},{targetId:'invalid'},{attemptId:randomUUID()},{damage:999999},{outcome:'VICTORY'}])assert.throws(()=>ctx.request('manual-skill',{...args,...bad}));
 assert.throws(()=>ctx.request('manual-skill',args,randomUUID(),{...ctx.context,executionId:randomUUID()}),/실행 세션/);
 assert.deepEqual(ctx.stored(run.attemptId),before);
}));

test('dead and action-restricted characters are rejected by the real transactional action path',()=>fixture(ctx=>{
 const c=ctx.reserve(),run=ctx.enter([c]),mutate=fn=>ctx.game.transaction(()=>{const row=ctx.stored(run.attemptId);fn(row.combat);ctx.game.db.prepare('UPDATE boss_attempts SET payload=? WHERE id=?').run(JSON.stringify(row),run.attemptId);});
 // Explicit boundary-only fixtures, separate from pattern and actual win flows.
 mutate(s=>{s.battle.actionRestrictions={1:{stunned:true}};});assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c)),/행동 제한/);
 mutate(s=>{delete s.battle.actionRestrictions;s.battle.partyHp[0]=0;});assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c)),/전투불능/);
}));

test('pattern A unguarded AoE applies actual damage or shield consumption to all five party members',()=>fixture(ctx=>{
 let run=ctx.until(ctx.enter(),pattern('A'));const warning=run.patternState.current;
 assert.equal(warning.deadlineAt-warning.startedAt,Boss.config.patterns.A.warningMs);assert.equal(warning.canGuard,true);assert(run.events.some(e=>e.bossPattern?.state==='STARTED'));
 run=result(ctx,run);const r=run.patternState.lastResult;assert.equal(r.kind,'A');assert.equal(r.result,'UNGUARDED');assert.equal(r.impacts.length,5);
 for(const impact of r.impacts){assert(impact.damage+impact.absorbed>0);assert(impact.hp>=0);assert(impact.shield>=0);}
 assert(run.events.some(e=>e.bossPattern?.result==='UNGUARDED'));
 assert.equal(ctx.stored(run.attemptId).sequence,run.connectedElapsedMs/Boss.config.tickMs,'warning/resolution metadata must share the one actual engine packet per tick');
}));

test('pattern A accepted defense reduces real incoming damage and cannot be stacked by distinct request keys',()=>{
 function execute(guarded){return fixture(ctx=>{let run=ctx.until(ctx.enter(),pattern('A'));if(guarded){const args={attemptId:run.attemptId,patternId:run.patternState.current.patternId},key=randomUUID();const first=ctx.request('guard',args,key);assert(first.bossAttempt.patternState.current.guarded);assert.equal(ctx.request('guard',args,key).bossAction.replayed,true);assert.throws(()=>ctx.request('guard',args),/이미 적용/);}return result(ctx,run).patternState.lastResult;});}
 const no=execute(false),yes=execute(true);assert.equal(yes.result,'GUARDED');assert.equal(yes.impacts.length,5);
 yes.impacts.forEach((impact,i)=>{assert.equal(impact.incoming,no.impacts[i].incoming*Boss.config.patterns.A.guardDamageMultiplier);assert(impact.damage+impact.absorbed<no.impacts[i].damage+no.impacts[i].absorbed);});
});

test('guard rejects wrong pattern, wrong kind, exact deadline and old ID without mutating combat',()=>fixture(ctx=>{
 let run=ctx.until(ctx.enter(),pattern('A')),id=run.patternState.current.patternId;
 assert.throws(()=>ctx.request('guard',{attemptId:run.attemptId,patternId:randomUUID()}),/패턴/);
 while(run.patternState.current?.remainingMs>1000)run=ctx.tick(run.attemptId);
 const before=ctx.stored(run.attemptId);ctx.advance(1000);assert.throws(()=>ctx.request('guard',{attemptId:run.attemptId,patternId:id}),/대응 시간이/);assert.deepEqual(ctx.stored(run.attemptId),before);
 run=ctx.request('heartbeat',{attemptId:run.attemptId}).bossAttempt;assert.equal(run.patternState.lastResult.result,'UNGUARDED');
 run=ctx.until(run,pattern('B'));assert.throws(()=>ctx.request('guard',{attemptId:run.attemptId,patternId:run.patternState.current.patternId}),/패턴/);assert.throws(()=>ctx.request('guard',{attemptId:run.attemptId,patternId:id}),/패턴/);
}));

test('pattern B accepts an existing free-class damaging skill, cancels the cast and incapacitates the boss',()=>fixture(ctx=>{
 const c=ctx.reserve();let run=ctx.until(ctx.enter([c]),pattern('B')),p=run.patternState.current,before=run.bossHp;
 run=ctx.request('manual-skill',ctx.manual(run,c,run.battle.enemies[0].key,p.patternId)).bossAttempt;
 assert(run.bossHp<before);assert.equal(run.patternState.current,null);assert.equal(run.patternState.lastResult.result,'INTERRUPTED');assert.equal(run.patternState.stunnedRemainingMs,Boss.config.patterns.B.stunMs);
 assert(run.events.some(e=>e.bossPattern?.result==='INTERRUPTED'));
 const boss=run.battle.enemies.find(e=>e.boss);assert(Number.isFinite(boss.frozenUntil));assert(boss.frozenUntil>run.events.at(-1).combatTime);
 for(let i=0;i<2;i++){run=ctx.tick(run.attemptId);const event=run.events.at(-1);assert(!event.enemyAttackers.some(e=>e.key===boss.key));}
 assert(run.patternState.stunnedRemainingMs>0);
}));

test('pattern B missed response executes the special AoE instead of a cosmetic failure label',()=>fixture(ctx=>{
 let run=ctx.until(ctx.enter(),pattern('B'));const id=run.patternState.current.patternId;
 run=ctx.until(run,r=>r.patternState.lastResult?.patternId===id);const value=run.patternState.lastResult;
 assert.equal(value.result,'MISSED');assert.equal(value.impacts.length,5);assert(value.impacts.every(i=>i.damage+i.absorbed>0));assert(run.events.some(e=>e.bossPattern?.result==='MISSED'));
}));

test('existing binding active can interrupt B without damaging the boss',()=>fixture(ctx=>{
 // Start from a legal shared cooldown/cursor combination so the reserved slot
 // becomes ready during B. This changes preparation data only, never a result.
 ctx.game.transaction(()=>{const s=ctx.game.read(ctx.owner);s.heroes[0].cooldown=6;s.heroes[0].skillCursor=7;ctx.game.write(ctx.owner,s);});
 const c=ctx.reserve(1,'raphael_skill_8');let run=ctx.until(ctx.enter([c]),pattern('B'));assert.equal(run.skillState[0].cooldown,0);
 run=ctx.request('manual-skill',ctx.manual(run,c,run.battle.enemies[0].key,run.patternState.current.patternId)).bossAttempt;
 const attack=run.events.find(e=>e.attacks?.some(a=>a.manual)).attacks[0];assert.equal(attack.skill.damage,0);assert(attack.skill.bindings.some(b=>b.id===run.battle.enemies[0].key));assert.equal(run.patternState.lastResult.result,'INTERRUPTED');
},{jobs:['raphael','knight','priest','paladin','shaman']}));

test('support-only manual skill applies its real shield but cannot fabricate a B interruption',()=>fixture(ctx=>{
 const c=ctx.reserve(4,'paladin_skill_2');let run=ctx.until(ctx.enter([c]),pattern('B'));
 run=ctx.until(run,r=>r.skillState.find(h=>h.heroId===4).cooldown===0);assert.equal(run.patternState.current.kind,'B');
 run=ctx.request('manual-skill',ctx.manual(run,c,run.battle.enemies[0].key,run.patternState.current.patternId)).bossAttempt;
 assert.equal(run.events.at(-1).bossPattern.state,'INTERRUPT_REJECTED');assert.equal(run.patternState.current.kind,'B');assert(run.battle.partyShield.every(shield=>shield>0));assert(run.skillState.find(h=>h.heroId===4).cooldown>0);
}));

test('defense one millisecond before the server deadline succeeds and the next tick resolves it once',()=>fixture(ctx=>{
 let run=ctx.until(ctx.enter(),pattern('A'));while(run.patternState.current.remainingMs>1000)run=ctx.tick(run.attemptId);
 const id=run.patternState.current.patternId;ctx.advance(999);ctx.request('guard',{attemptId:run.attemptId,patternId:id});ctx.advance(1);
 run=ctx.request('heartbeat',{attemptId:run.attemptId}).bossAttempt;assert.equal(run.patternState.lastResult.result,'GUARDED');const seq=ctx.stored(run.attemptId).sequence;
 const replay=ctx.request('heartbeat',{attemptId:run.attemptId}).bossAttempt;assert.equal(ctx.stored(run.attemptId).sequence,seq);assert.deepEqual(replay.patternState.lastResult,run.patternState.lastResult);
}));

test('non-boss hits do not interrupt and stale or late pattern IDs are rejected before spending cooldown',()=>fixture(ctx=>{
 const c=ctx.reserve();let run=ctx.until(ctx.enter([c]),pattern('B')),id=run.patternState.current.patternId;
 const before=ctx.stored(run.attemptId);assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c,run.battle.enemies[0].key,randomUUID())),/패턴/);assert.deepEqual(ctx.stored(run.attemptId),before);
 const minion=run.battle.enemies.find(e=>!e.boss&&e.hp>0);assert(minion);
 run=ctx.request('manual-skill',ctx.manual(run,c,minion.key,id)).bossAttempt;assert.equal(run.patternState.current.patternId,id);assert.equal(run.events.at(-1).bossPattern.state,'INTERRUPT_REJECTED');assert(run.skillState[0].cooldown>0);
}));

test('pattern B deadline uses server time, not a client claimed successful cast',()=>fixture(ctx=>{
 const c=ctx.reserve();let run=ctx.until(ctx.enter([c]),pattern('B'));const id=run.patternState.current.patternId;
 while(run.patternState.current?.remainingMs>1000)run=ctx.tick(run.attemptId);
 ctx.advance(1000);const before=ctx.stored(run.attemptId);assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c,run.battle.enemies[0].key,id)),/대응 시간이/);assert.deepEqual(ctx.stored(run.attemptId),before);
 run=ctx.request('heartbeat',{attemptId:run.attemptId}).bossAttempt;assert.equal(run.patternState.lastResult.result,'MISSED');assert.equal(run.skillState[0].cooldown,0);
}));

test('grace pauses pattern, HP, cooldown and deadlines; recovery never replays the unknown interval',()=>fixture(ctx=>{
 const c=ctx.reserve();let run=ctx.until(ctx.enter([c]),pattern('A'));run=ctx.tick(run.attemptId);
 const before=copy(ctx.stored(run.attemptId)),remaining=run.patternState.current.remainingMs,patternId=run.patternState.current.patternId;
 ctx.advance(3000);const grace=ctx.state().bossAttempt;assert(grace.patternState.paused);assert.equal(grace.patternState.current.deadlineAt,null);assert.equal(grace.patternState.current.remainingMs,remaining);
 assert.throws(()=>ctx.request('guard',{attemptId:run.attemptId,patternId}),/접속 확인/);assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c)),/접속 확인/);
 assert.deepEqual(ctx.stored(run.attemptId).combat,before.combat);
 run=ctx.request('heartbeat',{attemptId:run.attemptId}).bossAttempt;assert.equal(run.patternState.current.remainingMs,remaining);assert.equal(run.patternState.current.deadlineAt,ctx.now+remaining);assert.equal(run.connectedElapsedMs,before.connectedElapsedMs);
 run=ctx.tick(run.attemptId);assert.equal(run.patternState.current.remainingMs,remaining-1000);
}));

test('timeouts, fresh executions and restarts prevent further manual commands or pattern damage',()=>fixture(ctx=>{
 const c=ctx.reserve();let run=ctx.until(ctx.enter([c]),pattern('A')),before=copy(ctx.stored(run.attemptId).combat);
 ctx.advance(Boss.config.timeoutMs);assert.throws(()=>ctx.request('guard',{attemptId:run.attemptId,patternId:run.patternState.current.patternId}),/종료되거나 만료/);
 assert.equal(ctx.stored(run.attemptId).resultReason,'connection_timeout');assert.deepEqual(ctx.stored(run.attemptId).combat,before);assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c)),/종료되거나 만료/);
 ctx.request('return',{attemptId:run.attemptId});run=ctx.enter([c]);ctx.reopen();assert.equal(ctx.stored(run.attemptId).resultReason,'server_restart');assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c)),/종료되거나 만료/);
}));

test('manual/guard expiry crossing the transaction lock commits defeat before rejecting the late action',()=>{
 for(const verb of ['manual-skill','guard'])fixture(ctx=>{
  const c=ctx.reserve(),run=ctx.until(ctx.enter([c]),pattern('A')),before=ctx.stored(run.attemptId).combat;ctx.advance(Boss.config.timeoutMs-1);
  const original=ctx.game.transaction;let calls=0;ctx.game.transaction=function(fn){if(++calls===2)ctx.advance(1);return original.call(this,fn);};
  const args=verb==='guard'?{attemptId:run.attemptId,patternId:run.patternState.current.patternId}:ctx.manual(run,c);
  assert.throws(()=>ctx.request(verb,args),/종료되거나 만료/);assert.equal(ctx.stored(run.attemptId).resultReason,'connection_timeout');assert.deepEqual(ctx.stored(run.attemptId).combat,before);
 });
});

test('manual victory is finalized once; victory, defeat and forfeit reject all additional combat commands',()=>fixture(ctx=>{
 const c=ctx.reserve();let run=ctx.enter([c]),args=ctx.manual(run,c),key=randomUUID();
 const first=ctx.request('manual-skill',args,key).bossAttempt;assert.equal(first.status,'ACTIVE');assert(first.bossHp<run.bossHp);
 assert.equal(ctx.request('manual-skill',args,key).bossAction.replayed,true);
 run=ctx.until(first,value=>value.status==='VICTORY',200);
 for(const verb of ['manual-skill','guard'])assert.throws(()=>ctx.request(verb,verb==='guard'?{attemptId:run.attemptId,patternId:randomUUID()}:args),/종료되거나 만료/);
 assert.equal(ctx.game.db.prepare("SELECT count(*) n FROM ledger WHERE type='boss_attempt_result'").get().n,1);assert.deepEqual(run.rewards,[]);
 ctx.request('return',{attemptId:run.attemptId});run=ctx.enter([c]);ctx.request('forfeit',{attemptId:run.attemptId});assert.throws(()=>ctx.request('manual-skill',ctx.manual(run,c)),/종료되거나 만료/);
},{strong:true}));

test('storage failure rolls back skill damage, cooldown, event sequence and receipt; retry applies exactly once',()=>fixture(ctx=>{
 const c=ctx.reserve(),run=ctx.enter([c]),before=copy(ctx.stored(run.attemptId)),args=ctx.manual(run,c),key=randomUUID(),original=ctx.game.write;
 ctx.game.write=()=>{throw Error('phase2 injected storage failure');};assert.throws(()=>ctx.request('manual-skill',args,key),/storage failure/);ctx.game.write=original;
 assert.deepEqual(ctx.stored(run.attemptId),before);assert.equal(ctx.game.db.prepare('SELECT count(*) n FROM operations WHERE key=?').get(key).n,0);
 const first=ctx.request('manual-skill',args,key).bossAttempt;assert(first.bossHp<run.bossHp);assert.equal(ctx.stored(run.attemptId).sequence,before.sequence+1);assert.equal(ctx.request('manual-skill',args,key).bossAttempt.events.length,first.events.length);
}));
