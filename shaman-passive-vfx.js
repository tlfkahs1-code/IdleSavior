/* Supplier-authored Shaman recipient VFX. Cosmetic only; game rules stay server-owned. */
(function(root){
'use strict';
const rootPath='assets/shaman-passive-vfx-v1/';
const definitions=Object.freeze({
 curse_echo:Object.freeze({id:'curse_echo',eventKind:'curse',recipientKind:'curse',texture:'shaman-passive-curse-echo',png:rootPath+'curse_echo/curse_echo_sheet.png',atlas:rootPath+'curse_echo/curse_echo_atlas.json',origin:Object.freeze([.5,232/256]),frameMs:40,frameCount:16,durationMs:640,scale:1}),
 spirit_guard:Object.freeze({id:'spirit_guard',eventKind:'shield',recipientKind:'shield',texture:'shaman-passive-spirit-guard',png:rootPath+'spirit_guard/spirit_guard_sheet.png',atlas:rootPath+'spirit_guard/spirit_guard_atlas.json',origin:Object.freeze([.5,232/256]),frameMs:40,frameCount:16,durationMs:640,scale:1}),
 soul_resonance:Object.freeze({id:'soul_resonance',eventKind:'heal',recipientKind:'heal',texture:'shaman-passive-soul-resonance',png:rootPath+'soul_resonance/soul_resonance_sheet.png',atlas:rootPath+'soul_resonance/soul_resonance_atlas.json',origin:Object.freeze([.5,232/256]),frameMs:40,frameCount:16,durationMs:640,scale:1})
});
const positive=value=>Number.isFinite(value)&&value>0;
const validId=id=>typeof id==='string'?id.length>0:typeof id==='number'&&Number.isFinite(id);
const frameName=(id,index)=>id+'_'+String(index).padStart(2,'0')+'.png';
function collect(attack){
 if(attack?.job!=='shaman'||!attack.skill||attack.alreadyProvided||attack.alreadyHandled||attack.skill.alreadyProvided||attack.skill.alreadyHandled)return [];
 const skill=attack.skill,result=[];
 if(positive(skill.curse))for(const hit of (Array.isArray(attack.impacts)?attack.impacts:[]).slice(0,24))if(validId(hit?.id)&&positive(hit.damage))result.push({id:'curse_echo',kind:'curse',targetId:hit.id,recipientKind:'curse'});
 if(skill.animation==='soul_barrier')for(const shield of (Array.isArray(skill.shields)?skill.shields:[]).slice(0,6))if(validId(shield?.id)&&positive(shield.amount))result.push({id:'spirit_guard',kind:'shield',targetId:shield.id,recipientKind:'shield'});
 if(skill.animation==='spirit_summon')for(const heal of (Array.isArray(skill.heals)?skill.heals:[]).slice(0,6))if(validId(heal?.id)&&positive(heal.amount))result.push({id:'soul_resonance',kind:'heal',targetId:heal.id,recipientKind:'heal'});
 return result;
}
function preload(scene){for(const def of Object.values(definitions))scene.load.atlas(def.texture,def.png,def.atlas);}
function pointFor(entry,shot,options){
 if(options.point)return options.point(entry,shot);
 const enemy=entry.kind==='curse',entities=enemy?shot.pack:shot.active,poses=enemy?shot.enemyPoses:shot.heroPoses,index=entities?.findIndex(entity=>(enemy?entity.key:entity.id)===entry.targetId),pose=poses?.[index];
 return pose&&Number.isFinite(pose.x)&&Number.isFinite(pose.y)?{x:pose.x+(shot.journey?.camera||0),y:pose.y,depth:pose.y+.7,flip:pose.facing==='left'}:null;
}
function hasTexture(scene,entry){const def=definitions[entry.id];return !!def&&!!scene.textures?.exists?.(def.texture)&&scene.textures.get?.(def.texture)?.has?.(frameName(def.id,0))!==false;}
function handles(entry,attack,scene){
 if(attack?.job!=='shaman'||!['heal','shield'].includes(entry?.kind))return false;
 return collect(attack).some(candidate=>candidate.recipientKind===entry.kind&&candidate.targetId===entry.id)&&(!scene||hasTexture(scene,{id:entry.kind==='heal'?'soul_resonance':'spirit_guard'}));
}
function create(scene,options={}){
 const active=new Map(),seen=new Map(),history=[];let disposed=false;
 const quality=()=>typeof options.quality==='function'?options.quality():(options.quality||'high');
 const animated=()=>quality()==='high'&&!(typeof options.reduced==='function'?options.reduced():options.reduced);
 const clock=shot=>Number.isFinite(shot?.clock)?shot.clock:0;
 function release(handle){if(!handle||!active.has(handle.key))return;active.delete(handle.key);handle.sprite.destroy();}
 function clear(){for(const handle of [...active.values()])release(handle);seen.clear();history.length=0;}
 function emit(attack,shot){
  const handled=new Set();if(disposed||!shot||quality()==='off'||shot.journey?.moving||!Number.isFinite(shot.p)||shot.p<.48)return handled;
  const token=shot.token??shot.event?.sequence;if(token===undefined||token===null)return handled;
  for(const entry of collect(attack)){
   const def=definitions[entry.id],q=pointFor(entry,shot,options);if(!def||!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!hasTexture(scene,entry))continue;
   const key=String(token)+':'+entry.id+':'+String(entry.targetId),tag=entry.kind+':'+String(entry.targetId);
   if(seen.has(key)){handled.add(tag);continue;}
   seen.set(key,true);while(seen.size>256)seen.delete(seen.keys().next().value);
   const duration=Number.isFinite(shot.event?.duration)&&shot.event.duration>0?shot.event.duration:1000;
   const impact=clock(shot)-Math.max(0,(shot.p-.48)*duration),age=Math.max(0,clock(shot)-impact),isAnimated=animated();
   if(age>=def.durationMs)continue;
   while(active.size>=24)release(active.values().next().value);
   const frame=isAnimated?Math.min(def.frameCount-1,Math.floor(age/def.frameMs)):0;
   const scale=(typeof options.scale==='function'?options.scale():options.scale??1)*def.scale;
   const sprite=scene.add.sprite(q.x,q.y,def.texture,frameName(def.id,frame));
   sprite.setOrigin(...def.origin).setScale(scale).setDepth(q.depth??q.y+.7).setAlpha(isAnimated?.96:.84).setBlendMode?.(0);
   sprite.setFlipX?.(!!q.flip);sprite.skillFx=true;sprite.shamanPassiveVfx=true;
   const handle={key,token,entry,def,sprite,impact,frame};active.set(key,handle);handled.add(tag);
   history.push({token,heroId:attack.id,kind:entry.kind,targetId:entry.targetId,assetId:entry.id,trigger:entry.kind==='curse'?'shaman_curse_hit':entry.kind==='shield'?'shaman_soul_barrier_granted':'shaman_spirit_summon_heal'});if(history.length>32)history.shift();
  }
  return handled;
 }
 function update(shot){
  if(disposed||!shot)return;
  if(quality()==='off'||shot.journey?.moving){clear();return;}
  for(const handle of [...active.values()]){
   const q=pointFor(handle.entry,shot,options);if(!q){release(handle);continue;}
   const age=Math.max(0,clock(shot)-handle.impact),isAnimated=animated(),maxAge=isAnimated?handle.def.durationMs:180;
   if(age>=maxAge){release(handle);continue;}
   const frame=isAnimated?Math.min(handle.def.frameCount-1,Math.floor(age/handle.def.frameMs)):0;
   if(frame!==handle.frame){handle.frame=frame;handle.sprite.setTexture(handle.def.texture,frameName(handle.def.id,frame));}
   handle.sprite.setPosition(q.x,q.y).setDepth(q.depth??q.y+.7).setFlipX?.(!!q.flip);
  }
 }
 function destroy(){if(disposed)return;clear();disposed=true;}
 return {emit,update,clear,destroy,handles:(entry,attack)=>handles(entry,attack,scene),get size(){return active.size;},snapshot:()=>({active:[...active.values()].map(h=>({assetId:h.entry.id,kind:h.entry.kind,targetId:h.entry.targetId,frame:h.frame,token:h.token})),history:history.map(entry=>({...entry}))})};
}
const api={definitions,collect,frameName,preload,create,handles};root.ShamanPassiveVFX=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
