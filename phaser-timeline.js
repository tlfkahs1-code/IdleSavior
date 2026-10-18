/* Presentation only: immutable server packets, bounded backlog, no combat/RNG/API writes. */
(function(root){
'use strict';
const M=root.CombatMotion,F=root.CombatFeedback,clamp=x=>Math.max(0,Math.min(1,x));
const hasSkill=event=>(event?.attacks||[]).some(attack=>!!attack.skill),catchUpBudget=1400,maxCatchUpRate=3;
// 1x is intentionally a calm presentation baseline. Future paid speed options
// can select a multiplier without changing server combat or reward timing.
const basePlaybackRate=.525,speedMultipliers=Object.freeze([1,2,4,8]);
const legacySurface={ground:(x,lane=0,camera=0)=>336+Math.sin((x+camera)/370)*3+Math.sin((x+camera)/143)+lane};
const surface={ground:(x,lane=0,camera=0)=>root.BattlefieldLayout?.ground(x,lane,camera)??legacySurface.ground(x,lane,camera)};
const originKey=enemy=>enemy?.map?enemy.map+':'+(enemy.adventure?.difficultyId||'special'):null;
const selectedPastPacket=(state,enemy)=>state.adventure?.travel?.reason==='select'&&(enemy?.travelSerial??enemy?.adventure?.travelSerial??-1)<state.adventure.travel.serial;
function stateEnemy(state,battle=state.battle||{}){
 const stage=battle.stage||state.stage,map=state.map||'journey',world=state.adventure&&(root.WorldProgression?.view(state)||(state.adventure.round?state.adventure:null));
 // Only a live state encounter may be described from the live difficulty.
 // Queued packets always keep the descriptor captured by the server.
 const adventure=map==='journey'&&world?(stage===world.stage?world:root.WorldProgression?.describe(stage,world.difficultyId)):null;
 return {...battle,stage,map,...(state.adventure?{adventure:adventure?{...adventure,travelSerial:world.travelSerial??state.adventure.travelSerial}:null,travelSerial:world?.travelSerial??state.adventure.travelSerial}:{})};
}
function attackTargetId(attack,event){
 const pack=event?.enemy?.enemies||[],hit=Array.isArray(attack?.impacts)?attack.impacts.find(impact=>Number.isFinite(impact.damage)&&impact.damage>0&&pack.some(enemy=>enemy.key===impact.id)):null;
 if(hit)return hit.id;
 // The approved single-NPC tutorial packet explicitly supplies focusId instead of impacts.
 if(attack&&!Array.isArray(attack.impacts)&&Number.isFinite(attack.damage)&&attack.damage>0&&event?.professorTutorial?.phase===1&&event.enemy?.map==='professor_tutorial'&&pack.length===1&&pack[0].key===event.enemy.focusId)return event.enemy.focusId;
 return null;
}
// Cast cues follow each authored animation start; the packet's .48 remains the only hit.
function skillCastAt(attack,event){
 let motion=root.RecentCharacterPack?.provider(attack.job)?.motion,hit;
 if(motion)hit=motion.strike(attack.job,motion.action(attack.job,attack));
 else if(root.RPGCharacterMotion?.owns(attack.job)){motion=root.RPGCharacterMotion;hit=motion.strike(attack.job,motion.action(attack.job,attack));}
 else if(root.SaintsCompleteMotion?.owns(attack)){motion=root.SaintsCompleteMotion;hit=motion.strike(attack,motion.action(attack));}
 else if(attack.job==='high_priest'&&root.HighPriestMotion){motion=root.HighPriestMotion;hit=motion.strike(motion.action(attack));}
 else if(attack.job==='grandmaster'&&root.DragonKnightMotion){motion=root.DragonKnightMotion;hit=motion.strike(motion.action(attack));}
 return hit===undefined?M.actionStart:Math.max(0,F.heroImpact-hit/event.duration);
}
function sample(frames,progress,loop=false,time=0){
 if(!frames?.length)return 0;
 const times=frames.map(f=>f.duration||100),total=times.reduce((n,t)=>n+t,0);
 let target;
 if(loop)target=((time%total)+total)%total;
 else{const hit=Math.floor(frames.length/2),strike=times.slice(0,hit).reduce((n,t)=>n+t,0),p=clamp(progress);target=p<=.5?p*2*strike:strike+(p-.5)*2*(total-strike);}
 let sum=0;for(let i=0;i<times.length;i++){sum+=times[i];if(target<sum-1e-7||i===times.length-1)return i;}return 0;
}
function heroAction(h,q,p,event,hp,clock,deathStart){
 if(hp<=0)return {state:'death',progress:clamp((clock-deathStart)/650)};
 const evade=event?.itemEffects?.some(e=>e.kind==='evade'&&e.heroId===h.id);
 if(evade&&p>=F.enemyImpact&&p<.98)return {state:'dodge',progress:(p-F.enemyImpact)/(.98-F.enemyImpact)};
 if(q.hurt)return {state:'hurt',progress:q.hurtProgress};
 if(q.moving)return {state:'walk',loop:true};
 if(q.attack&&p>=M.actionStart&&p<M.actionEnd){
  const skill=q.attack.skill,state=!skill?'attack':(skill.ultimate||(h.job!=='grandmaster'&&(skill.rank>=4||skill.fx>=3)))?'ultimate':skill.shield>0||skill.shields?.length?'shield':skill.healing>0||skill.heals?.length||skill.kind==='heal'?'heal':'cast';
  return {state,progress:M.actionProgress(p)};
 }
 const barrier=event?.itemEffects?.find(e=>e.kind==='barrier'&&e.heroId===h.id);
 if(barrier){const at=F.phase(barrier);if(p>=at&&p<at+.18)return {state:'shield',progress:(p-at)/.18};}
 return {state:'idle',loop:true};
}
class Timeline{
 constructor(){this.clock=0;this.serial=0;this.sequence=0;this.pending=[];this.current=null;this.partyKey='';this.contextKey='';this.syncJourney=true;this.director=new root.JourneyDirector();this.dead=new Map();this.highPriests=new Map();this.dragonKnights=new Map();this.rpgCharacters=new Map();this.recentCharacters=new Map();this.saintsComplete=new Map();this.last=null;this.signals=[];this.coalescedBasics=0;this.skippedVictoryHolds=0;this.skippedVictoryMs=0;this.speedMultiplier=1;}
 setSpeedMultiplier(value){if(!speedMultipliers.includes(value))return false;this.speedMultiplier=value;return true;}
 enqueue(event,speed=1){if(!event?.enemy)return false;if(event.sequence&&event.sequence<=this.sequence)return false;this.sequence=event.sequence||this.sequence;
  const key=originKey(event.enemy),serial=event.enemy.travelSerial??event.enemy.adventure?.travelSerial,visualSerial=this.director.adventure?.travelSerial;
  if(key===this.contextKey&&serial!==undefined&&visualSerial!==undefined&&serial<visualSerial)return false;
  if(event.partyIds&&this.partyKey&&event.partyIds.join(',')!==this.partyKey)return false;
  const clone=JSON.parse(JSON.stringify(event)),packet={...clone,token:++this.serial,duration:clone.attacks?.some(a=>a.skill?.ultimate)?2400:900/Math.min(1.4,Math.sqrt(Math.max(1,speed))),travelWaiting:false,shown:-1};
  if(root.HighPriestMotion){packet.duration=root.HighPriestMotion.packetDuration(clone,packet.duration);packet.holdAfter=root.HighPriestMotion.holdAfter(clone);}
  if(root.DragonKnightMotion){packet.duration=root.DragonKnightMotion.packetDuration(clone,packet.duration);packet.holdAfter=Math.max(packet.holdAfter||0,root.DragonKnightMotion.holdAfter(clone));}
  if(root.RPGCharacterMotion){packet.duration=root.RPGCharacterMotion.packetDuration(clone,packet.duration);packet.holdAfter=Math.max(packet.holdAfter||0,root.RPGCharacterMotion.holdAfter(clone));}
  if(root.SaintsCompleteMotion){packet.duration=root.SaintsCompleteMotion.packetDuration(clone,packet.duration);packet.holdAfter=Math.max(packet.holdAfter||0,root.SaintsCompleteMotion.holdAfter(clone));}
   if(root.RecentCharacterPack){packet.duration=root.RecentCharacterPack.packetDuration(clone,packet.duration);packet.holdAfter=Math.max(packet.holdAfter||0,root.RecentCharacterPack.holdAfter(clone));}
  if(!this.current)this.current={...packet,start:this.clock};else{const previous=this.pending.length;this.pending=this.pending.filter(hasSkill);this.coalescedBasics+=previous-this.pending.length;this.pending.push(packet);}return true;
 }
 reset(keepJourney=false){this.current=null;this.pending=[];this.sequence=0;this.dead.clear();this.highPriests.clear();this.dragonKnights.clear();this.rpgCharacters.clear();this.recentCharacters.clear();this.saintsComplete.clear();this.signals=[];this.last=null;this.syncJourney=true;this.contextKey='';this.partyKey='';this.coalescedBasics=0;this.skippedVictoryHolds=0;this.skippedVictoryMs=0;if(!keepJourney)this.director=new root.JourneyDirector();}
 update(state,delta=0){if(!state?.heroes||!state?.party)return null;const battle=state.battle||{enemies:[],name:'다음 전투 준비',hp:0,max:1,partyHp:[]},requestedDelta=Number.isFinite(delta)?Math.max(0,delta):0,inputDelta=Math.min(100,requestedDelta),previousClock=this.clock;this.signals=[];
  const key=state.party.join(',');if(key!==this.partyKey){if(this.partyKey){const newest=[this.current,...this.pending].filter(e=>e?.partyIds?.join(',')===key).at(-1);this.reset(true);if(newest)this.current={...newest,start:this.clock};}this.partyKey=key;}
  const partyMatches=e=>!e?.partyIds||e.partyIds.join(',')===key;this.pending=this.pending.filter(partyMatches);if(this.current&&!partyMatches(this.current))this.current=null;
  const liveEnemy=stateEnemy(state,battle),liveKey=state.adventure?originKey(liveEnemy):null;
  if(liveKey){const valid=e=>{if(!e)return true;const serial=e.enemy.travelSerial??e.enemy.adventure?.travelSerial,visualSerial=this.director.adventure?.travelSerial;return originKey(e.enemy)===liveKey&&!selectedPastPacket(state,e.enemy)&&!(!this.syncJourney&&this.director.contextKey===liveKey&&serial!==undefined&&visualSerial!==undefined&&serial<visualSerial);};
   if(this.contextKey&&this.contextKey!==liveKey){if(this.contextKey.split(':')[0]!==liveKey.split(':')[0])this.syncJourney=true;this.dead.clear();this.highPriests.clear();this.dragonKnights.clear();this.rpgCharacters.clear();this.recentCharacters.clear();this.saintsComplete.clear();}
   this.pending=this.pending.filter(valid);if(!valid(this.current))this.current=null;this.contextKey=liveKey;
   if(this.syncJourney){const newest=[this.current,...this.pending].filter(e=>e&&e.enemy.stage===liveEnemy.stage).at(-1);this.current=newest?{...newest,start:this.clock}:null;this.pending=[];}
  }
  const skipVictory=!!(this.current&&this.pending.length&&this.current.enemy.hp<=0&&!this.current.professorTutorial),hold=skipVictory?0:this.current?.holdAfter||0;
  if(!state.paused&&inputDelta>0&&this.current&&!this.current.travelWaiting&&this.clock-this.current.start>=this.current.duration+hold){if(skipVictory&&(this.current.holdAfter||0)>0){const skipped=Math.max(0,this.current.duration+this.current.holdAfter-(this.clock-this.current.start));if(skipped>0){this.skippedVictoryHolds++;this.skippedVictoryMs+=skipped;}}const next=this.pending.shift();this.current=next?{...next,start:this.clock}:null;}
  if(!state.paused&&inputDelta>0&&!this.current&&this.pending.length)this.current={...this.pending.shift(),start:this.clock};
  const waiting=!!this.current?.travelWaiting,pendingWork=this.pending.reduce((ms,packet)=>ms+packet.duration,0),remaining=this.current?(waiting?this.current.duration:Math.max(0,this.current.duration-(this.clock-this.current.start))):0,travelRemaining=waiting?Math.max(0,(this.director.travelDuration||0)-(this.clock-this.director.start)):0;
  const catchUpRate=this.pending.length?Math.min(maxCatchUpRate,Math.max(1,(remaining+pendingWork+travelRemaining)/catchUpBudget)):1;
  const desiredRate=basePlaybackRate*this.speedMultiplier;
  // Queue recovery may bring the default back toward real time, but never
  // accelerate ordinary combat above 1x. Explicit future multipliers opt in.
  const playbackCap=this.speedMultiplier===1?1:desiredRate;
  const appliedRate=Math.min(playbackCap,desiredRate*catchUpRate);
  if(!state.paused){let advance=inputDelta*appliedRate;
   if(this.current&&!waiting){const elapsed=this.clock-this.current.start,boundaries=[F.opening,.30,F.heroImpact,.74,F.enemyImpact,1];for(const attack of this.current.attacks||[])if(attack.skill){const at=skillCastAt(attack,this.current);boundaries.push(at,Math.max(at,F.heroImpact-160/this.current.duration));}const next=boundaries.map(at=>at*this.current.duration).filter(at=>at>elapsed+1e-7).sort((a,b)=>a-b)[0];if(next!==undefined)advance=Math.min(advance,next-elapsed);}
   this.clock+=advance;
  }
  const clockDelta=this.clock-previousClock,playbackRate=requestedDelta>0?clockDelta/requestedDelta:0;
  const active=state.party.map(id=>state.heroes.find(h=>h.id===id)).filter(Boolean),E=root.IdleEngine;
  this.director.duration=880/(1+Math.min(30,...active.map(h=>h.itemEffects?.stats?.movement_speed||0))/100);
  const enemy=this.current?.enemy||liveEnemy,journey=this.director.update(enemy.stage,this.clock,{adventure:enemy.adventure,map:enemy.map||state.map||'journey',reduced:F.reduced,sync:this.syncJourney});this.syncJourney=false;
  if(this.current){if(journey.moving)this.current.travelWaiting=true;else if(this.current.travelWaiting){this.current.start=this.clock;this.current.travelWaiting=false;}}
  const event=journey.moving?null:this.current,healthEvent=this.current,p=event?clamp(Math.round((this.clock-event.start)/event.duration*1e10)/1e10):0;
  // state.party is the authoritative ordered lineup; its first two members are
  // the front row and the remaining three occupy the rear triangle.
  const keepLegacy=!!root.BattlefieldLayout&&!root.BattlefieldLayout.resolve(journey),fieldSurface=keepLegacy?legacySurface:surface,partyAnchors=keepLegacy?M.legacyBattleParty:M.battleParty,enemyAnchors=keepLegacy?M.legacyBattleEnemies:M.battleEnemies;
  const partySlots=M.partyFormation(active,journey.camera,fieldSurface,partyAnchors),positions=partySlots.map(slot=>[slot.x,slot.y]),enemyPositions=M.formation(enemyAnchors,journey.camera,fieldSurface);
   // Management panels float over the full field. Their visibility and the
   // monsters' silhouette sizes never translate the opposing formation.
  if(journey.moving)enemyPositions.forEach((q,i)=>{q[0]+=(1-M.smooth(journey.progress))*190;q[1]=fieldSurface.ground(q[0],enemyAnchors[i][1],journey.camera);});
  const pack=enemy.enemies||[];
  if(pack.length===1&&pack[0].boss){const [x,lane]=keepLegacy?M.legacyBattleBoss:M.battleBoss;enemyPositions[0][0]=x;enemyPositions[0][1]=fieldSurface.ground(x,lane,journey.camera);}
  const heroTargets=active.map(h=>{const id=attackTargetId(event?.attacks?.find(attack=>attack.id===h.id),event),index=pack.findIndex(enemy=>enemy.key===id);return id!==null&&enemyPositions[index]?{id,point:enemyPositions[index]}:null;});
  const heroPose=(h,i,phase,moving)=>{const resolved=heroTargets[i],q=M.hero(h,i,phase,event,positions[i],resolved?.point||positions[i],E,moving,this.clock,true);q.attackTargetId=resolved?.id??null;if(!resolved&&!moving){q.travel=0;q.moving=false;if(q.state==='walk')q.state=q.attack&&phase<M.actionEnd?'windup':'idle';}return q;};
  const heroPoses=active.map((h,i)=>heroPose(h,i,p,journey.moving));
  if(journey.regionTransition){const stride=Math.sin(journey.progress*Math.PI)*(journey.retry?-22:22);heroPoses.forEach((q,i)=>{q.x+=stride;q.y+=fieldSurface.ground(q.x,partySlots[i]?.lane||0,journey.camera)-positions[i][1];});}
  const victimIndex=Math.max(0,active.findIndex(h=>h.id===event?.target)),victim=active[victimIndex]?heroPose(active[victimIndex],victimIndex,M.enemyImpact,false):{x:positions[0][0],y:positions[0][1]};
  const enemyPoses=pack.map((e,i)=>M.enemy(e,i,p,event,enemyPositions[i]||enemyPositions[0],[victim.x,victim.y],journey.moving,this.clock,!!F.reactions(event,p,e.key),true));
  const partyHp=active.map((h,i)=>F.partyHealth(healthEvent,p,i,battle.partyHp?.[i]??E.stats(h).hp));
  const partyShield=active.map((h,i)=>F.partyShield(healthEvent,p,i,(battle.partyShield?.[i]||0)+(battle.itemShields?.[i]?.amount||0)));
  heroPoses.forEach((q,i)=>{const h=active[i],slot=partySlots[i],hp=partyHp[i];if(hp<=0&&!this.dead.has(h.id))this.dead.set(h.id,this.clock);if(hp>0)this.dead.delete(h.id);q.formationSlot=slot?.slot;q.formationRow=slot?.row;q.animation=heroAction(h,q,p,event,hp,this.clock,this.dead.get(h.id)??this.clock);if(h.job==='high_priest'&&root.HighPriestMotion){q.animation=root.HighPriestMotion.pose(h,q,event,hp,this.clock,this.highPriests,journey);q.bob=0;}if(h.job==='grandmaster'&&root.DragonKnightMotion){q.animation=root.DragonKnightMotion.pose(h,q,event,hp,this.clock,this.dragonKnights,journey);q.bob=0;if(!['idle','walk','run','hit','death'].includes(q.animation.state))q.facing='right';}if(root.RPGCharacterMotion?.owns(h.job)){q.animation=root.RPGCharacterMotion.pose(h,q,event,hp,this.clock,this.rpgCharacters,journey);q.bob=0;if(!['idle','walk','run','hit','death'].includes(q.animation.state))q.facing='right';}if(root.RecentCharacterPack?.owns(h)){q.animation=root.RecentCharacterPack.pose(h,q,event,hp,this.clock,this.recentCharacters,journey);q.bob=0;if(!['idle','battle_idle','walk','back_walk','run','sprint','hit','death'].includes(q.animation.state))q.facing='right';}if(root.FighterEvolutionMotion?.owns(h)||root.BarrierMageMotion?.owns(h))q.facing='right';if(root.SaintsCompleteMotion?.owns(h)){q.animation=root.SaintsCompleteMotion.pose(h,q,event,hp,this.clock,this.saintsComplete,journey);q.bob=0;q.facing='right';}q.home=positions[i];q.destination=heroTargets[i]?M.heroDestination(q.home,heroTargets[i].point,i,true):q.home.slice();});
  enemyPoses.forEach((q,i)=>{q.home=enemyPositions[i]||enemyPositions[0];const e=pack[i],toward=victim.x>=q.home[0]?1:-1,advance=Math.max(0,Math.abs(victim.x-q.home[0])-44-i*18);q.destination=M.enemyDestination(q.home,[victim.x,victim.y],i,true);
   // The server reports aggregate retaliation at .82; every participating strike must land there.
   if(['attack','skill'].includes(q.state)){const start=.73+Math.min(i,4)*.012,end=.90+Math.min(i,4)*.012;q.progress=p<=M.enemyImpact?.5*M.between(p,start,M.enemyImpact):.5+.5*M.between(p,M.enemyImpact,end);}
   if(q.ranged&&q.participates)q.projectile=p>=.76&&p<=M.enemyImpact?M.between(p,.76,M.enemyImpact):null;
  });
  if(event&&!state.paused){
   const cues=[[F.opening,'opening'],[.30,'windup'],[F.heroImpact,'hero'],[.74,'loot'],[F.enemyImpact,'enemy']].map(([at,kind])=>({at,kind}));
   for(const attack of event.attacks||[])if(attack.skill){const castAt=skillCastAt(attack,event);cues.push({at:castAt,kind:'skill-cast',attack},{at:Math.max(castAt,F.heroImpact-160/event.duration),kind:'skill-release',attack});}
   for(const cue of cues.sort((a,b)=>a.at-b.at))if(event.shown<cue.at&&p>=cue.at)this.signals.push({...cue,token:event.token,event});event.shown=p;
  }
  this.last={clock:this.clock,clockDelta,playbackRate,catchUpRate,speedMultiplier:this.speedMultiplier,p,journey,heroPoses,enemyPoses,active,enemy,pack,queue:this.pending.length,queuedSkillPackets:this.pending.filter(hasSkill).length,coalescedBasics:this.coalescedBasics,skippedVictoryHolds:this.skippedVictoryHolds,skippedVictoryMs:this.skippedVictoryMs,token:event?.token,partyHp,partyShield,event,healthEvent,signals:this.signals};return this.last;
 }
 displayEnemy(state){const s=this.last;if(!s||state?.adventure&&this.contextKey&&this.contextKey!==originKey(stateEnemy(state))||state&&selectedPastPacket(state,s?.enemy))return state?.battle?stateEnemy(state):null;const enemies=s.pack.map(e=>({...e,hp:F.enemyHealth(e,s.p,s.healthEvent)}));return {...s.enemy,enemies,hp:enemies.reduce((n,e)=>n+e.hp,0)};}
}
const api={Timeline,sample,heroAction,surface,skillCastAt,attackTargetId,basePlaybackRate,speedMultipliers};root.PhaserTimeline=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
