/* Authored milliseconds, fixed foot pivot, one character sprite including baked FX. */
(function(root){
'use strict';
const config=typeof module!=='undefined'?require('./assets/high-priest/animations.json'):root.HighPriestAnimationConfig;
const clips=config.animations,impactFrames={basic_attack_body:2,basic_attack_fx:2,combo_attack_body:2,combo_attack_fx:2,cast:2,buff:2,heal:2,shield:2,bind:2,sanctuary:2,ultimate_body:4,ultimate_fx:4};
const duration=name=>clips[name].frames.reduce((n,f)=>n+f.duration_ms,0);
const strike=name=>clips[name].frames.slice(0,impactFrames[name]??2).reduce((n,f)=>n+f.duration_ms,0);
function frame(name,elapsed){const clip=clips[name],total=duration(name);let t=Math.max(0,elapsed);if(clip.loop_in_game)t%=total;let sum=0;for(let i=0;i<clip.frames.length;i++){sum+=clip.frames[i].duration_ms;if(t<sum-1e-7||i===clip.frames.length-1)return i;}return 0;}
const action=atk=>atk?.skill?.animation||((atk?.swings||1)>1?'combo_attack_fx':'basic_attack_fx');
function packetDuration(event,base){let ms=base;for(const atk of event.attacks||[])if(atk.job==='high_priest'){const name=action(atk),hit=strike(name);ms=Math.max(ms,hit/.48,(duration(name)-hit)/.52);}return Math.ceil(ms);}
function holdAfter(event){const priest=event.attacks?.find(a=>a.job==='high_priest');if(!priest)return 0;if(event.enemy.hp<=0)return duration('victory');if(event.target===priest.id&&event.retaliation>0){const i=event.partyIds?.indexOf(priest.id);return i>=0&&event.partyHpAfter?.[i]<=0?duration('death'):duration('hurt');}return 0;}
function pose(h,q,event,hp,clock,memory,journey){
 let m=memory.get(h.id);if(!m){m={};memory.set(h.id,m);}
 const result=(name,start,loop=clips[name].loop_in_game)=>({state:name,frame:frame(name,clock-start),elapsed:Math.max(0,clock-start),loop});
 if(hp<=0){if(m.death===undefined)m.death=clock;return result('death',m.death,false);}delete m.death;
 if(event&&event.target===h.id&&event.retaliation>0&&clock>=event.start+.82*event.duration&&m.hurtToken!==event.token){m.hurtToken=event.token;m.hurt=event.start+.82*event.duration;}
 if(m.hurt!==undefined&&clock<m.hurt+duration('hurt'))return result('hurt',m.hurt,false);
 if(journey.moving)return result(journey.retry?'run':'walk',0,true);
 const atk=event?.attacks?.find(a=>a.id===h.id);
 if(atk){const name=action(atk),start=event.start+.48*event.duration-strike(name),end=start+duration(name);
  if(clock>=start&&clock<end){m.action={name,start,end,token:event.token};return result(name,start,false);}
  if(clock>=end&&event.enemy.hp<=0&&m.victoryToken!==event.token){m.victoryToken=event.token;m.victory=end;}
 }
 if(m.victory!==undefined&&clock<m.victory+duration('victory'))return result('victory',m.victory,false);
 if(m.action&&clock<m.action.end)return result(m.action.name,m.action.start,false);
 return result('idle',0,true);
}
const api={config,clips,impactFrames,duration,strike,frame,action,packetDuration,holdAfter,pose};root.HighPriestMotion=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
