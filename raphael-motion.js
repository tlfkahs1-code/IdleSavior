/* Sample original clip timing; battle packets remain the only damage authority. */
(function(root){
'use strict';
const D=typeof module!=='undefined'&&module.exports?require('./raphael-data.js'):root.RaphaelData;
const owns=value=>D.owns(value),clips=job=>owns(job)?D.animations:{};
const aliases={hit:'hurt',heavy_hit:'heavy_hurt',heal:'skill_heal',shield:'skill_aegis',aegis:'skill_aegis',lance:'skill_lance',holy_lance:'skill_lance',sanctuary:'skill_sanctuary',cleanse:'skill_sanctuary',judgment:'skill_judgment',reflect:'skill_reflect',haste:'skill_haste',buff:'skill_haste',bind:'skill_bind',ultimate:'ultimate_dawn',seraph:'ultimate_seraph'};
const clip=(job,name)=>clips(job)[name];
const duration=(job,name)=>clip(job,name)?.durations_ms.reduce((sum,ms)=>sum+ms,0)||0;
function impact(job,name){const events=clip(job,name)?.events||[];return (events.find(e=>['hit','projectile','ultimate'].includes(e.type))||events.find(e=>['heal','shield','cleanse','buff','bind','parry'].includes(e.type)))?.frame??0;}
const strike=(job,name)=>clip(job,name)?.durations_ms.slice(0,impact(job,name)).reduce((sum,ms)=>sum+ms,0)||0;
function action(job,attack){const requested=attack?.skill?.animation||attack?.animation;const name=aliases[requested]||requested;if(clip(job,name))return name;return (attack?.swings||1)>1?'combo':'attack';}
function frame(job,name,elapsed){const c=clip(job,name);if(!c)return 0;let t=Math.max(0,Number(elapsed)||0);if(c.loop)t%=duration(job,name);let at=0;for(let i=0;i<c.frame_count;i++){at+=c.durations_ms[i];if(t<at-1e-7||i===c.frame_count-1)return i;}return 0;}
function actionTiming(job,name,options={}){const authoredDuration=duration(job,name),authoredHit=strike(job,name),total=options.duration>0?options.duration:authoredDuration;const hitAt=Number.isFinite(options.hitAt)?Math.max(0,Math.min(total,options.hitAt)):authoredHit;return {duration:total,hitAt,authoredDuration,authoredHit};}
function frameAt(job,name,elapsed,options={}){const t=actionTiming(job,name,options);let local=Math.max(0,Number(elapsed)||0);if(options.duration>0||Number.isFinite(options.hitAt)){local=local<=t.hitAt?(t.hitAt?local*t.authoredHit/t.hitAt:0):t.authoredHit+(local-t.hitAt)*(t.authoredDuration-t.authoredHit)/Math.max(1,t.duration-t.hitAt);}return frame(job,name,local);}
function packetDuration(event,base){let ms=base;for(const attack of event.attacks||[])if(owns(attack.job)){const name=action(attack.job,attack),hit=strike(attack.job,name);ms=Math.max(ms,hit/.48,(duration(attack.job,name)-hit)/.52);}return Math.ceil(ms);}
function holdAfter(event){let ms=0;for(const attack of event.attacks||[])if(owns(attack.job)){if(event.enemy?.hp<=0)ms=Math.max(ms,duration(attack.job,'victory'));if(event.target===attack.id&&event.retaliation>0){const i=event.partyIds?.indexOf(attack.id);ms=Math.max(ms,duration(attack.job,event.partyHpAfter?.[i]<=0?'death':'hurt'));}}return ms;}
function pose(hero,q,event,hp,clock,memory,journey={}){
 let m=memory.get(hero.id);if(!m){m={};memory.set(hero.id,m);}const job=hero.job;
 const result=(name,start,elapsedOverride)=>{const c=clip(job,name),elapsed=elapsedOverride??Math.max(0,clock-start);return {state:name,frame:frame(job,name,elapsed),elapsed,loop:!!c?.loop,held:c?.end_state==='hold'&&elapsed>=duration(job,name),endState:c?.end_state};};
 const prior=m.position,position={x:q.x+(journey.camera||0),clock};m.position=position;
 if(hp<=0){if(m.death===undefined)m.death=clock;return result('death',m.death);}delete m.death;
 const moving=()=>{const dt=prior?Math.max(1,clock-prior.clock):16,dx=prior?position.x-prior.x:0,distance=Math.abs(dx),speed=distance*1000/dt;const def=root.RaphaelAssets?.resource,displayScale=(def?.actions.idle[0].scale||.7306597805)*(def?.displayScale||1)*(root.CombatMotion?.presentation?.heroScale||1);const name=dx<-.05&&!journey.retry?'backward_walk':speed>220*displayScale?'sprint':journey.retry||speed>120*displayScale?'run':'walk';const c=clip(job,name);if(m.moveName!==name){m.moveName=name;m.moveElapsed=0;}m.moveElapsed=(m.moveElapsed||0)+(c.nominal_speed_px_s?distance/(c.nominal_speed_px_s*displayScale)*1000:dt);return result(name,0,m.moveElapsed);};
 if(journey.moving){delete m.action;delete m.victory;delete m.hurt;return moving();}
 if(event&&event.target===hero.id&&event.retaliation>0&&clock>=event.start+.82*event.duration&&m.hurtToken!==event.token){m.hurtToken=event.token;m.hurt=event.start+.82*event.duration;}
 if(m.hurt!==undefined&&clock<m.hurt+duration(job,'hurt'))return result('hurt',m.hurt);
 const attack=event?.attacks?.find(a=>a.id===hero.id);
 if(attack){const name=action(job,attack),start=event.start+.48*event.duration-strike(job,name),end=start+duration(job,name);if(clock>=start&&clock<end){m.action={name,start,end,token:event.token};delete m.victory;}if(clock>=end&&event.enemy?.hp<=0&&m.winToken!==event.token){m.winToken=event.token;m.victory=end;}}
 if(m.action&&clock<m.action.end)return result(m.action.name,m.action.start);
 if(m.victory!==undefined&&event?.token===m.winToken)return result('victory',m.victory);
 if(q.moving)return moving();m.moveName=null;
 if(m.action){const end=clip(job,m.action.name)?.end_state;if(end==='hold')return result(m.action.name,m.action.start);if(clip(job,end))return result(end,m.action.end);}
 return result('idle',0);
}
const api={owns,clips,duration,impact,strike,action,frame,actionTiming,frameAt,packetDuration,holdAfter,pose,events:(job,name)=>clip(job,name)?.events||[]};
root.RaphaelMotion=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
