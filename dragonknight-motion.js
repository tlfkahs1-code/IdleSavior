/* Authored HD poses and synchronized split VFX; combat remains server-owned. */
(function(root){
'use strict';
const config=typeof module!=='undefined'?require('./assets/dragon-knight-reborn-v1/config.json'):root.DragonKnightAnimationConfig;
const clips=config.animations;
const skillActions={'용창연격':'dragon_lance_combo','홍염의숨결':'crimson_breath','비룡돌진':'wyvern_charge','생명의용맥':'life_dragon_vein','용린결계':'dragon_scale_barrier','천룡의심판':'heaven_dragon_judgment','궁극기·홍염천룡참':'crimson_celestial_slash','홍염천룡참':'crimson_celestial_slash'};
const impactFrames={attack:2,dragon_lance_combo:3,crimson_breath:2,wyvern_charge:3,life_dragon_vein:3,dragon_scale_barrier:2,heaven_dragon_judgment:3,crimson_celestial_slash:4};
const duration=name=>clips[name].durations_ms.reduce((n,t)=>n+t,0);
const strike=name=>clips[name].durations_ms.slice(0,impactFrames[name]??0).reduce((n,t)=>n+t,0);
const action=atk=>skillActions[String(atk?.skill?.name||'').replace(/\s/g,'')]||(atk?.skill?.ultimate?'crimson_celestial_slash':'attack');
function frame(name,elapsed){let t=Math.max(0,elapsed);if(clips[name].loop)t%=duration(name);let sum=0;for(const [i,ms] of clips[name].durations_ms.entries()){sum+=ms;if(t<sum-1e-7||i===clips[name].frame_count-1)return i;}return 0;}
function packetDuration(event,base){let ms=base;for(const atk of event.attacks||[])if(atk.job==='grandmaster'){const name=action(atk),hit=strike(name);ms=Math.max(ms,hit/.48,(duration(name)-hit)/.52);}return Math.ceil(ms);}
function holdAfter(event){const atk=event.attacks?.find(a=>a.job==='grandmaster'),victim=event.partyIds?.indexOf(event.target);let ms=atk&&event.enemy.hp<=0?duration('victory'):0;if(victim>=0&&event.retaliation>0&&atk?.id===event.target)ms=Math.max(ms,event.partyHpAfter?.[victim]<=0?duration('death'):duration('hit'));return ms;}
function pose(h,q,event,hp,clock,memory,journey){
 let m=memory.get(h.id);if(!m){m={};memory.set(h.id,m);}
 const result=(name,start)=>({state:name,frame:frame(name,clock-start),elapsed:Math.max(0,clock-start),loop:clips[name].loop});
 if(hp<=0){if(m.death===undefined)m.death=clock;return result('death',m.death);}delete m.death;
 if(journey.moving){delete m.action;delete m.victory;delete m.hit;return result(journey.retry?'run':'walk',0);}
 const atk=event?.attacks?.find(a=>a.id===h.id);
 if(atk){const name=action(atk),start=event.start+.48*event.duration-strike(name),end=start+duration(name);if(clock>=start&&clock<end)m.action={name,start,end,token:event.token};if(clock>=end&&event.enemy.hp<=0&&m.winToken!==event.token){m.winToken=event.token;m.victory=end;}}
 if(event&&event.target===h.id&&event.retaliation>0&&clock>=event.start+.82*event.duration&&m.hitToken!==event.token){m.hitToken=event.token;m.hit=Math.max(event.start+.82*event.duration,m.action?.end||0);}
 if(m.action&&clock<m.action.end)return result(m.action.name,m.action.start);
 if(m.hit!==undefined&&clock>=m.hit&&clock<m.hit+duration('hit'))return result('hit',m.hit);
 if(m.victory!==undefined&&clock<m.victory+duration('victory'))return result('victory',m.victory);
 if(q.moving)return result('walk',0);
 return result('idle',0);
}
const api={config,clips,skillActions,impactFrames,duration,strike,frame,action,packetDuration,holdAfter,pose};root.DragonKnightMotion=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
