'use strict';

const {randomUUID}=require('node:crypto');
const E=require('./engine.js'),Config=require('./boss-attempt-config.cjs');
const copy=value=>JSON.parse(JSON.stringify(value));

function initialize(run){
 run.control={reservations:{},castAtMs:{},elapsedMs:0};
 run.patterns={nextAtMs:Config.patterns.firstWarningAtMs,nextKind:'A',current:null,lastResult:null,stunnedUntilMs:0,blockedThroughMs:-1};
}
function elapsed(run,now){
 const gap=now-run.lastHeartbeatAt;
 if(gap<0||gap>Config.connectedWindowMs)throw Error('접속 확인이 필요합니다. Heartbeat 복구 후 다시 시도하세요.');
 return run.connectedElapsedMs+gap;
}
function emit(run,event){
 event.sequence=++run.sequence;event.bossAttempt={attemptId:run.attemptId};run.events.push(event);
 if(run.events.length>Config.eventLimit)run.events.shift();
 return event;
}
function snapshot(run){
 const s=run.combat,b=s.battle,active=s.party.map(id=>s.heroes.find(h=>h.id===id));
 return {combatTime:s.combatTime||0,partyIds:[...s.party],partyHp:[...b.partyHp],partyShield:active.map((_,i)=>(b.partyShield[i]||0)+(b.itemShields?.[i]?.amount||0)),enemy:{hp:b.hp,max:b.max,name:b.name,boss:b.boss,enemies:b.enemies.map(e=>({...e}))}};
}
function event(run,pattern,state,extra={}){
 const value=snapshot(run);
 // Input acknowledgements carry no additional combat/animation tick.
 return emit(run,{kind:'boss_pattern',...value,attacks:[],itemEffects:[],bossPattern:{patternId:pattern.patternId,kind:pattern.kind,state,...extra}});
}
function beforeEnemy(run,stepMs,wallTime,rng){
 const p=run.patterns,s=run.combat,boss=s.battle.enemies.find(e=>e.key===run.bossKey);
 if(!p||boss.hp<=0||s.battle.partyHp.every(hp=>hp<=0))return;
 let notice;
 if(p.current&&stepMs>=p.current.deadlineElapsedMs){
  const current=p.current,def=Config.patterns[current.kind];
  const guarded=current.kind==='A'&&current.guarded;
  const raw=E.enemyPower(s,s.battle,[boss])*def.damageMultiplier*(guarded?def.guardDamageMultiplier:1);
  const impacts=E.partyDamage(s,raw,boss.element||'physical',rng);
  const result={...current,status:'RESOLVED',result:current.kind==='A'?(guarded?'GUARDED':'UNGUARDED'):'MISSED',resolvedElapsedMs:stepMs,resolvedAt:wallTime,impacts};
  p.current=null;p.lastResult=result;p.blockedThroughMs=stepMs;p.nextAtMs=stepMs+Config.patterns.restMs;
  notice={patternId:current.patternId,kind:current.kind,state:'RESOLVED',result:result.result,rawDamage:raw,impacts};
 }
 if(!p.current&&stepMs>=p.nextAtMs&&stepMs>=p.stunnedUntilMs&&boss.hp>0&&s.battle.partyHp.some(hp=>hp>0)){
  const kind=p.nextKind,warningMs=Config.patterns[kind].warningMs;
  p.current={patternId:randomUUID(),kind,status:'WARNING',startedElapsedMs:stepMs,deadlineElapsedMs:stepMs+warningMs,startedAt:wallTime,deadlineAt:wallTime+warningMs,guarded:false};
  p.nextKind=kind==='A'?'B':'A';notice={patternId:p.current.patternId,kind,state:'STARTED',startedAt:wallTime,deadlineAt:wallTime+warningMs,warningMs};
 }
 // Attach the notice to the engine's one existing tick packet. Emitting an
 // extra combat packet here would replay that tick's attacks and item procs.
 return notice;
}
function enemyCanAct(run,enemy,stepMs){
 if(enemy.key!==run.bossKey||!run.patterns)return true;
 return !run.patterns.current&&stepMs>=run.patterns.stunnedUntilMs&&stepMs>run.patterns.blockedThroughMs;
}
function responseWindow(run,patternId,kind,now){
 const clock=elapsed(run,now),current=run.patterns?.current;
 if(!current||current.patternId!==patternId||current.kind!==kind)throw Error('현재 대응 가능한 보스 패턴을 확인하세요.');
 if(clock>=current.deadlineElapsedMs)throw Error('패턴 대응 시간이 지났습니다.');
 return {current,clock};
}
function guard(run,patternId,now){
 const {current}=responseWindow(run,patternId,'A',now);
 if(current.guarded)throw Error('이 패턴의 방어 지시는 이미 적용되었습니다.');
 if(!run.combat.battle.partyHp.some(hp=>hp>0))throw Error('전투불능 파티는 방어할 수 없습니다.');
 current.guarded=true;current.guardedAt=now;event(run,current,'GUARD_ACCEPTED');
}
function interrupt(run,patternId,attack,targetId,now){
 const {current,clock}=responseWindow(run,patternId,'B',now),p=run.patterns;
 const hit=targetId===run.bossKey&&(attack.impacts?.some(i=>i.id===run.bossKey&&i.damage>0)||attack.skill?.bindings?.some(i=>i.id===run.bossKey));
 // Every existing damaging/binding active can qualify. No class or payment gate.
 if(!hit){event(run,current,'INTERRUPT_REJECTED',{reason:'boss_hit_or_bind_required'});return false;}
 const boss=run.combat.battle.enemies.find(e=>e.key===run.bossKey);
 p.current=null;p.stunnedUntilMs=clock+Config.patterns.B.stunMs;p.nextAtMs=Math.max(clock+Config.patterns.restMs,p.stunnedUntilMs);
 p.lastResult={...current,status:'RESOLVED',result:'INTERRUPTED',resolvedElapsedMs:clock,resolvedAt:now,heroId:attack.id,skillId:attack.skill.skillId,stunnedUntilMs:p.stunnedUntilMs};
 // Use the engine's existing enemy action control, scoped to this attempt copy.
 boss.frozenUntil=Math.max(boss.frozenUntil||0,(run.combat.combatTime||0)+Config.patterns.B.stunMs/1000);
 event(run,current,'RESOLVED',{result:'INTERRUPTED',heroId:attack.id,skillId:attack.skill.skillId,stunnedUntilMs:p.stunnedUntilMs});return true;
}
function view(run,now){
 if(!run.patterns)return null;
 const active=run.status==='ACTIVE',paused=active&&now-run.lastHeartbeatAt>Config.connectedWindowMs,p=copy(run.patterns);
 // Clients must use remainingMs/paused, not keep counting through a grace gap.
 const clock=active&&!paused?elapsed(run,now):run.connectedElapsedMs;
 if(p.current)Object.assign(p.current,{remainingMs:Math.max(0,p.current.deadlineElapsedMs-clock),deadlineAt:active&&!paused?run.lastHeartbeatAt+p.current.deadlineElapsedMs-run.connectedElapsedMs:null,canGuard:active&&!paused&&p.current.kind==='A'&&!p.current.guarded&&clock<p.current.deadlineElapsedMs,canInterrupt:active&&!paused&&p.current.kind==='B'&&clock<p.current.deadlineElapsedMs});
 return {...p,paused,clockElapsedMs:clock,stunnedRemainingMs:Math.max(0,p.stunnedUntilMs-clock),temporary:true};
}

module.exports={initialize,elapsed,emit,beforeEnemy,enemyCanAct,responseWindow,guard,interrupt,view};
