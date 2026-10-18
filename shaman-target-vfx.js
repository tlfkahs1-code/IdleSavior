/* Supplier-authored Shaman target-hit VFX. Cosmetic only; server verdicts stay authoritative. */
(function(root){
'use strict';
const rootPath='assets/shaman-target-vfx-v1/';
const definitions=Object.freeze({
 hex_burst:Object.freeze({id:'hex_burst',animation:'hex_burst',texture:'shaman-target-hex-burst',png:rootPath+'hex_burst/hex_burst_sheet.png',atlas:rootPath+'hex_burst/hex_burst_atlas.json',origin:Object.freeze([.5,232/256]),frameMs:40,frameCount:16,durationMs:640,scale:1}),
 abyss_ritual:Object.freeze({id:'abyss_ritual',animation:'abyss_ritual',texture:'shaman-target-abyss-ritual',png:rootPath+'abyss_ritual/abyss_ritual_sheet.png',atlas:rootPath+'abyss_ritual/abyss_ritual_atlas.json',origin:Object.freeze([.5,232/256]),frameMs:40,frameCount:16,durationMs:640,scale:1})
});
const byAnimation=new Map(Object.values(definitions).map(def=>[def.animation,def]));
const positive=value=>Number.isFinite(Number(value))&&Number(value)>0;
const validId=id=>typeof id==='string'?id.length>0:typeof id==='number'&&Number.isFinite(id);
const frameName=(id,index)=>id+'_'+String(index).padStart(2,'0')+'.png';
function collect(attack){
 if(attack?.job!=='shaman'||!attack.skill||attack.alreadyProvided||attack.alreadyHandled||attack.skill.alreadyProvided||attack.skill.alreadyHandled)return [];
 const def=byAnimation.get(attack.skill.animation);if(!def)return [];
 return (Array.isArray(attack.impacts)?attack.impacts:[]).slice(0,24).filter(hit=>validId(hit?.id)&&positive(hit.damage)).map(hit=>({id:def.id,kind:'strike',targetId:hit.id,recipientKind:'strike'}));
}
function preload(scene){for(const def of Object.values(definitions))scene.load.atlas(def.texture,def.png,def.atlas);}
function pointFor(entry,shot,options){
 if(options.point)return options.point(entry,shot);
 const index=shot.pack?.findIndex(enemy=>enemy.key===entry.targetId),pose=shot.enemyPoses?.[index];
 return pose&&Number.isFinite(pose.x)&&Number.isFinite(pose.y)?{x:pose.x+(shot.journey?.camera||0),y:pose.y,depth:pose.y+.7,flip:pose.facing==='left'}:null;
}
function hasTexture(scene,entry){const def=definitions[entry.id];if(!def||!scene.textures?.exists?.(def.texture))return false;const frame=scene.textures.get?.(def.texture);return !frame?.has||frame.has(frameName(def.id,0));}
function create(scene,options={}){
 const active=new Map(),seen=new Map(),history=[];let disposed=false;
 const quality=()=>typeof options.quality==='function'?options.quality():(options.quality||'high');
 const animated=()=>quality()==='high'&&!(typeof options.reduced==='function'?options.reduced():options.reduced);
 const clock=shot=>Number.isFinite(shot?.clock)?shot.clock:0;
 function release(handle){if(!handle||!active.has(handle.key))return;active.delete(handle.key);handle.sprite.destroy();}
 function clear(){for(const handle of [...active.values()])release(handle);seen.clear();history.length=0;}
 function emit(attack,shot){
  const handled=new Set();if(disposed||!shot||quality()==='off'||shot.journey?.moving||!Number.isFinite(shot.p)||shot.p<.48)return handled;
  const token=shot.token??shot.event?.token??shot.event?.sequence;if(token===undefined||token===null)return handled;
  for(const entry of collect(attack)){
   const def=definitions[entry.id],q=pointFor(entry,shot,options);if(!def||!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!hasTexture(scene,entry))continue;
   const key=String(token)+':'+entry.id+':'+String(entry.targetId),tag='strike:'+String(entry.targetId);
   if(seen.has(key)){handled.add(tag);continue;}
   const duration=Number.isFinite(shot.event?.duration)&&shot.event.duration>0?shot.event.duration:1000;
   const impact=clock(shot)-Math.max(0,(shot.p-.48)*duration),age=Math.max(0,clock(shot)-impact),isAnimated=animated();
   const maxAge=isAnimated?def.durationMs:180;if(age>=maxAge)continue;
   seen.set(key,true);while(seen.size>256)seen.delete(seen.keys().next().value);
   while(active.size>=24)release(active.values().next().value);
   const frame=isAnimated?Math.min(def.frameCount-1,Math.floor(age/def.frameMs)):0;
   const scale=(typeof options.scale==='function'?options.scale():options.scale??1)*def.scale;
   const sprite=scene.add.sprite(q.x,q.y,def.texture,frameName(def.id,frame));
   sprite.setOrigin(...def.origin).setScale(scale).setDepth(q.depth??q.y+.7).setAlpha(isAnimated?.96:.84).setBlendMode?.(0);
   sprite.setFlipX?.(!!q.flip);sprite.skillFx=true;sprite.shamanTargetVfx=true;
   active.set(key,{key,token,entry,def,sprite,impact,frame});handled.add(tag);
   history.push({token,skill:attack.skill.name,kind:entry.kind,targetId:entry.targetId,assetId:entry.id,trigger:'shaman_skill_target_hit'});if(history.length>32)history.shift();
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
 return {emit,update,clear,destroy,get size(){return active.size;},snapshot:()=>({active:[...active.values()].map(h=>({assetId:h.entry.id,targetId:h.entry.targetId,frame:h.frame,token:h.token})),history:history.map(entry=>({...entry}))})};
}
const api={definitions,collect,frameName,preload,create};root.ShamanTargetVFX=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
