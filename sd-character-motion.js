/* Presentation only: source event metadata never grants damage, healing, or extra server strikes. */
(function(root){
'use strict';
const D=typeof module!=='undefined'&&module.exports?require('./sd-character-data'):root.SDCharacterData;
const clips=D.clips,owns=D.owns;
const clip=(job,name)=>{const c=clips(job)?.[name];if(!c)throw new RangeError('Unknown SD animation: '+D.jobOf(job)+'/'+name);return c;};
const duration=(job,name)=>clip(job,name).durationsMs.reduce((sum,t)=>sum+t,0);
function impact(job,name){const events=clip(job,name).events||[];for(const type of ['damage','projectile','heal','shield','buff']){const event=events.find(e=>e.type===type);if(event)return event.frame;}return 0;}
const strike=(job,name)=>clip(job,name).durationsMs.slice(0,impact(job,name)).reduce((sum,t)=>sum+t,0);
function frame(job,name,elapsed){const c=clip(job,name),total=duration(job,name);let t=Math.max(0,Number(elapsed)||0);if(c.loop)t%=total;let sum=0;for(let i=0;i<c.frameCount;i++){sum+=c.durationsMs[i];if(t<sum-1e-7||i===c.frameCount-1)return i;}return 0;}
function actionTiming(job,name,settings={}){const original=duration(job,name),hit=strike(job,name);const target=settings.duration??original;if(!Number.isFinite(target)||target<=0)throw new RangeError('Action duration must be positive.');const hitAt=settings.hitAt??(hit/original)*target;if(!Number.isFinite(hitAt)||hitAt<0||hitAt>target)throw new RangeError('Hit time must lie inside the action.');return {sourceDuration:original,sourceStrike:hit,duration:target,hitAt,impactFrame:impact(job,name)};}
function sourceTime(job,name,elapsed,settings={}){const timing=actionTiming(job,name,settings),c=clip(job,name);let t=Math.max(0,Number(elapsed)||0);if(c.loop)t%=timing.duration;if(timing.sourceStrike<=0||timing.hitAt<=0||timing.hitAt>=timing.duration)return t/timing.duration*timing.sourceDuration;if(t<=timing.hitAt)return t/timing.hitAt*timing.sourceStrike;return timing.sourceStrike+(t-timing.hitAt)/(timing.duration-timing.hitAt)*(timing.sourceDuration-timing.sourceStrike);}
const frameAt=(job,name,elapsed,settings={})=>frame(job,name,sourceTime(job,name,elapsed,settings));
function samplePose(job,name,elapsed,settings={}){const c=clip(job,name),timing=actionTiming(job,name,settings);if(!c.loop&&elapsed>=timing.duration&&c.end.type==='transition'&&c.end.next)return samplePose(job,c.end.next,elapsed-timing.duration);return {state:name,frame:frameAt(job,name,elapsed,settings),elapsed:sourceTime(job,name,elapsed,settings),loop:c.loop};}
function action(job,atk){
 const available=clips(job);if(!available)return null;const skill=atk?.skill;
 if(available[skill?.animation])return skill.animation;
 if(!skill)return (atk?.swings||1)>1?'combo_attack':'attack';
 const priest=D.packOf(job)==='priest';
 if(skill.ultimate)return priest?'ultimate_divine_dawn':'ultimate_sky_sunder';
 if(skill.healing>0||skill.heals?.length||skill.kind==='heal')return priest?'skill_grace_heal':'skill_clear_mind';
 if(skill.shield>0||skill.shields?.length)return priest?'skill_sanctuary':'skill_formless_guard';
 if(skill.buffs?.length||skill.kind==='buff')return priest?'skill_life_blessing':'skill_saints_oath';
 const names=priest?['skill_holy_bolt','skill_radiant_judgment','skill_purifying_wave','ultimate_divine_dawn']:['skill_moon_cut','skill_halfmoon_wave','skill_chasing_cuts','ultimate_sky_sunder'];
 return names[Math.min(names.length-1,Math.max(0,(skill.rank||1)-1))];
}
function packetDuration(event,base=900){let ms=base;for(const atk of event.attacks||[])if(owns(atk.job)){const name=action(atk.job,atk),hit=strike(atk.job,name);ms=Math.max(ms,hit/.48,(duration(atk.job,name)-hit)/.52);}return Math.ceil(ms);}
function holdAfter(event){let ms=0;for(const atk of event.attacks||[])if(owns(atk.job)){if(event.enemy?.hp<=0)ms=Math.max(ms,duration(atk.job,'victory'));if(event.target===atk.id&&event.retaliation>0){const i=event.partyIds?.indexOf(atk.id),name=i>=0&&event.partyHpAfter?.[i]<=0?'death':'hit';ms=Math.max(ms,duration(atk.job,name));}}return ms;}
function pose(h,q,event,hp,clock,memory,journey={}){
 const job=h.job;let m=memory.get(h.id);if(!m||m.pack!==D.packOf(job)){m={pack:D.packOf(job)};memory.set(h.id,m);}
 const result=(name,start)=>samplePose(job,name,Math.max(0,clock-start));
 const previous=m.position,worldX=(q.x||0)+(journey.camera||0);m.position={x:worldX,clock};
 function moving(){
  const dx=previous?worldX-previous.x:0,dt=previous?Math.max(1,clock-previous.clock):16,config=D.config(job),presentationScale=root.CombatMotion?.presentation?.heroScale||1,scale=config.scale*presentationScale,speed=Math.abs(dx)*1000/dt;
  const walkSpeed=clips(job).walk.movement.suggestedSpeedPxPerSecond*scale,runSpeed=clips(job).run.movement.suggestedSpeedPxPerSecond*scale;
  const name=dx<-.001&&!journey.retry?'back_walk':journey.retry?'run':speed>runSpeed*1.25?'sprint':speed>walkSpeed*1.6?'run':'walk';
  if(m.moveName!==name){m.moveName=name;m.moveElapsed=0;}
  const profile=clips(job)[name].movement;
  if(Math.abs(dx)>.001)m.moveElapsed=(m.moveElapsed||0)+Math.abs(dx)/(Math.abs(profile.pixelsPerCycle)*scale)*duration(job,name);
  else m.moveElapsed=(m.moveElapsed||0)+dt;
  return {state:name,frame:frame(job,name,m.moveElapsed),elapsed:m.moveElapsed,loop:true};
 }
 if(hp<=0){if(m.death===undefined)m.death=clock;delete m.action;delete m.hit;delete m.victory;return result('death',m.death);}delete m.death;
 if(journey.moving){delete m.action;delete m.hit;delete m.victory;m.idle='idle';m.idleStart=clock;return moving();}
 if(event&&m.eventToken!==event.token){m.eventToken=event.token;delete m.victory;}
 if(event&&event.target===h.id&&event.retaliation>0&&clock>=event.start+.82*event.duration&&m.hitToken!==event.token){m.hitToken=event.token;m.hit=event.start+.82*event.duration;}
 if(m.hit!==undefined&&clock<m.hit+duration(job,'hit'))return result('hit',m.hit);
 const atk=event?.attacks?.find(a=>a.id===h.id);
 if(atk){const name=action(job,atk),start=event.start+.48*event.duration-strike(job,name),end=start+duration(job,name);
  if(clock>=start&&clock<end){m.action={name,start,end,token:event.token};return result(name,start);}
  if(clock>=end){m.idle=clip(job,name).end.next||'idle';m.idleStart=end;if(event.enemy?.hp<=0&&m.winToken!==event.token){m.winToken=event.token;m.victory=end;}}
 }
 if(m.action&&clock<m.action.end)return result(m.action.name,m.action.start);
 if(m.victory!==undefined)return result('victory',m.victory);
 if(q.moving)return moving();m.moveName=null;return result(m.idle||'idle',m.idleStart||0);
}
const api={data:D,configs:D.configs,owns,clips,duration,impact,strike,frame,actionTiming,sourceTime,frameAt,samplePose,action,packetDuration,holdAfter,pose,configureClassMap:D.configureClassMap};
root.SDCharacterMotion=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
