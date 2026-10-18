/* Authored frame times; one visual strike aligned to the immutable server packet. */
(function(root){
'use strict';
const configs=typeof module!=='undefined'?{paladin:require('./assets/rpg-character-pack/animation_data/paladin.json'),shaman:require('./assets/rpg-character-pack/animation_data/shaman.json')}:root.RPGAnimationConfigs;
const owns=job=>Object.hasOwn(configs,job),clips=job=>configs[job].animations;
const duration=(job,name)=>clips(job)[name].durations_ms.reduce((n,t)=>n+t,0);
const impact=(job,name)=>clips(job)[name].events.find(e=>!['footstep','state','cast'].includes(e.type))?.frame??0;
const strike=(job,name)=>clips(job)[name].durations_ms.slice(0,impact(job,name)).reduce((n,t)=>n+t,0);
const action=(job,atk)=>clips(job)[atk?.skill?.animation]?atk.skill.animation:'attack';
function frame(job,name,elapsed){const c=clips(job)[name];let t=Math.max(0,elapsed);if(c.loop)t%=duration(job,name);let sum=0;for(const [i,ms] of c.durations_ms.entries()){sum+=ms;if(t<sum-1e-7||i===c.frame_count-1)return i;}return 0;}
function packetDuration(event,base){let ms=base;for(const a of event.attacks||[])if(owns(a.job)){const n=action(a.job,a),hit=strike(a.job,n);ms=Math.max(ms,hit/.48,(duration(a.job,n)-hit)/.52);}return Math.ceil(ms);}
function holdAfter(event){let ms=0;for(const a of event.attacks||[])if(owns(a.job)){if(event.enemy.hp<=0)ms=Math.max(ms,duration(a.job,'victory'));if(event.target===a.id&&event.retaliation>0){const i=event.partyIds?.indexOf(a.id);ms=Math.max(ms,duration(a.job,event.partyHpAfter?.[i]<=0?'death':'hit'));}}return ms;}
function pose(h,q,event,hp,clock,memory,journey){
 let m=memory.get(h.id);if(!m){m={};memory.set(h.id,m);}const job=h.job;
 const result=(name,start)=>({state:name,frame:frame(job,name,clock-start),elapsed:Math.max(0,clock-start),loop:clips(job)[name].loop});
 const prev=m.position,at={x:q.x+journey.camera,clock};m.position=at;
 const moving=()=>{const def=root.PhaserBattleAssets?.heroes['rpg:'+job],dt=prev?Math.max(1,clock-prev.clock):16,distance=prev?Math.abs(at.x-prev.x):0,speed=distance*1000/dt,scale=(def?.actions.idle[0].scale||.72)*(def?.displayScale||1)*(root.CombatMotion?.presentation?.heroScale||1),name=journey.retry||speed>configs[job].animations.walk.locomotion.nominal_speed_px_s*scale*1.6?'run':'walk',profile=clips(job)[name].locomotion;
  if(m.moveName!==name){m.moveName=name;m.moveElapsed=0;}m.moveElapsed=(m.moveElapsed||0)+distance/(profile.stride_px*scale)*profile.cycle_ms;
  return {state:name,frame:frame(job,name,m.moveElapsed),elapsed:m.moveElapsed,loop:true};};
 if(hp<=0){if(m.death===undefined)m.death=clock;return result('death',m.death);}delete m.death;
 if(journey.moving){delete m.action;delete m.victory;delete m.hit;return moving();}
 if(event&&event.target===h.id&&event.retaliation>0&&clock>=event.start+.82*event.duration&&m.hitToken!==event.token){m.hitToken=event.token;m.hit=event.start+.82*event.duration;}
 if(m.hit!==undefined&&clock<m.hit+duration(job,'hit'))return result('hit',m.hit);
 const a=event?.attacks?.find(a=>a.id===h.id);
 if(a){const n=action(job,a),start=event.start+.48*event.duration-strike(job,n),end=start+duration(job,n);if(clock>=start&&clock<end)m.action={name:n,start,end};if(clock>=end&&event.enemy.hp<=0&&m.winToken!==event.token){m.winToken=event.token;m.victory=end;}}
 if(m.action&&clock<m.action.end)return result(m.action.name,m.action.start);
 if(m.victory!==undefined&&clock<m.victory+duration(job,'victory'))return result('victory',m.victory);
 if(q.moving)return moving();m.moveName=null;return result('idle',0);
}
const api={configs,owns,clips,duration,impact,strike,action,frame,packetDuration,holdAfter,pose};root.RPGCharacterMotion=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
