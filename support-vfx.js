/* Shared recipient-only atlas FX. Local integration; no ZIP example code runs. */
(function(root){
'use strict';
const texture='support-vfx-3pack',atlas={texture,png:'assets/support-vfx/support-vfx.png',json:'assets/support-vfx/support-vfx.json'};
const definitions=Object.freeze(Object.fromEntries([
 ['heal','healing_bloom',[.5,.90625],.48,'ally_ground'],
 ['shield','guardian_shell',[.5,.5],.55,'ally_body'],
 ['binding','ritual_bind',[.5,.90625],.48,'target_ground']
].map(([kind,id,origin,scale,anchorRole])=>[kind,Object.freeze({kind,id,origin:Object.freeze(origin),scale,anchorRole,frames:Object.freeze(Array.from({length:16},(_,i)=>id+'_'+String(i).padStart(2,'0'))),frameMs:45,impactFrame:8,preLastFrame:7,postMs:360,lowMs:180})])));
const jobs=new Set(['high_priest','grandmaster','priest_sd','sword_saint','paladin','shaman','raphael']),positive=value=>Number.isFinite(value)&&value>0;
function supported(attack){return jobs.has(attack?.job)&&!!attack?.skill&&!attack.alreadyProvided&&!attack.alreadyHandled&&!attack.skill.alreadyProvided&&!attack.skill.alreadyHandled;}
function collect(attack){
 if(!supported(attack))return [];
 const result=new Map(),skill=attack.skill;
 for(const [kind,entries]of [['heal',skill.heals],['shield',skill.shields],['binding',skill.bindings]])for(const entry of (Array.isArray(entries)?entries:[]).slice(0,6)){
  if(entry?.id===undefined||entry?.id===null||entry.alreadyProvided||entry.alreadyHandled)continue;
  if(kind==='binding'?!positive(entry.duration):!positive(entry.amount))continue;
  const key=kind+':'+entry.id,prior=result.get(key);
  result.set(key,{kind,id:entry.id,revived:kind==='heal'&&!!(entry.revived||prior?.revived),until:kind==='binding'&&Number.isFinite(entry.until)?entry.until:null});
 }
 return [...result.values()];
}
function preload(scene){scene.load.atlas(atlas.texture,atlas.png,atlas.json);}
function create(scene,options={}){
 const active=new Map(),seen=new Map(),history=[];let disposed=false;
 const quality=()=>options.quality?.()||'high',animated=()=>quality()==='high'&&!options.reduced?.(),clock=shot=>Number.isFinite(shot?.clock)?shot.clock:0;
 const point=(entry,shot)=>{
  if(options.point)return options.point(entry,shot);
  const enemies=entry.kind==='binding',index=(enemies?shot.pack:shot.active)?.findIndex(h=>(enemies?h.key:h.id)===entry.id),q=(enemies?shot.enemyPoses:shot.heroPoses)?.[index];
  return q&&Number.isFinite(q.x)&&Number.isFinite(q.y)?{x:q.x+(shot.journey?.camera||0),y:q.y-(entry.kind==='shield'?38:0),depth:q.y+.5,flip:false}:null;
 };
 function release(handle){if(!handle||!active.has(handle.key))return;active.delete(handle.key);handle.sprite.destroy();}
 function clear(){for(const handle of [...active.values()])release(handle);seen.clear();history.length=0;}
 function createHandle(entry,attack,shot,key,phase){
  const def=definitions[entry.kind],q=point(entry,shot);if(!q||!scene.textures.exists(texture)||scene.textures.get?.(texture)?.has?.(def.frames[8])===false)return null;
  // Same-kind recipients share one cue in a packet, even when several casters
  // contributed. A heal and a shield can coexist on the same actual ally.
  const existing=[...active.values()].find(h=>h.entry.kind===entry.kind&&h.entry.id===entry.id);
  if(existing&&existing.token===shot.token){active.delete(existing.key);existing.key=key;active.set(key,existing);return existing;}
  if(existing)release(existing);while(active.size>=16)release(active.values().next().value);
  const scale=(options.scale?.()||1)*def.scale*(entry.revived?1.06:1)*(animated()?1:.82),sprite=scene.add.sprite(q.x,q.y,texture,def.frames[phase==='impact'?8:0]);
  sprite.setOrigin(...def.origin).setScale(scale).setDepth(q.depth??830).setAlpha(animated()?.9:.72).setBlendMode(0);sprite.setFlipX?.(!!q.flip);sprite.setTint?.(['raphael','shaman'].includes(attack.job)?0xc4ffdc:['paladin','sword_saint'].includes(attack.job)?0xc5e9ff:attack.job==='grandmaster'?0xffdbb0:0xffe6ad);sprite.skillFx=true;sprite.supportFx=true;
  const duration=Number.isFinite(shot.event?.duration)?shot.event.duration:1000,remaining=Math.max(0,(.48-(shot.p||0))*duration),handle={key,token:shot.token,entry,def,sprite,phase,frame:phase==='impact'?8:0,started:clock(shot),prepOffset:Math.max(0,360-remaining),impacted:null};
  active.set(key,handle);return handle;
 }
 function emit(attack,shot,phase){
  const handled=new Set();if(disposed||quality()==='off'||!shot||!['cast','impact'].includes(phase)||phase==='impact'&&shot.p<.48||phase==='cast'&&(!animated()||shot.p>=.48))return handled;
  for(const entry of collect(attack)){
   if(options.canShow?.(entry,attack,shot)===false)continue;
   const token=shot.token??shot.event?.sequence;if(token===undefined||token===null||!point(entry,shot))continue;
   const key=token+':'+attack.id+':'+entry.kind+':'+entry.id,prior=seen.get(key);
   if(phase==='impact'&&prior?.impact){handled.add(entry.kind+':'+entry.id);continue;}
   if(phase==='cast'&&prior?.cast)continue;
   let handle=active.get(key);if(!handle)handle=createHandle(entry,attack,shot,key,phase);if(!handle)continue;
   if(phase==='impact'){
    const duration=Number.isFinite(shot.event?.duration)?shot.event.duration:1000;
    if(handle.impacted===null)handle.impacted=clock(shot)-Math.max(0,((shot.p||.48)-.48)*duration);
    handle.phase='impact';handle.entry.revived||=entry.revived;handle.frame=8;handle.sprite.setTexture(texture,handle.def.frames[8]);handled.add(entry.kind+':'+entry.id);
   }
   seen.set(key,{...prior,[phase]:true});while(seen.size>256)seen.delete(seen.keys().next().value);
   history.push({token,heroId:attack.id,kind:entry.kind,targetId:entry.id,phase});if(history.length>24)history.shift();
  }
  return handled;
 }
 function update(shot){
  if(disposed||!shot)return;if(quality()==='off'||shot.journey?.moving){clear();return;}
  for(const handle of [...active.values()]){
   const q=point(handle.entry,shot);if(!q){release(handle);continue;}
   const age=handle.phase==='impact'?Math.max(0,clock(shot)-handle.impacted):Math.max(0,clock(shot)-handle.started)+handle.prepOffset;
   if(handle.phase==='cast'&&handle.token!==shot.token||handle.phase==='impact'&&age>=(animated()?handle.def.postMs:handle.def.lowMs)){release(handle);continue;}
   // Host shield/target state may end the visual early. FX lifetime never ends
   // a real barrier, creates a heal or freezes a monster.
   if(handle.phase==='impact'&&handle.entry.kind==='shield'){
    const index=shot.active?.findIndex(h=>h.id===handle.entry.id);if(Number.isFinite(shot.partyShield?.[index])&&shot.partyShield[index]<=0){release(handle);continue;}
   }
   const frame=handle.phase==='cast'?Math.min(handle.def.preLastFrame,Math.floor(age/handle.def.frameMs)):animated()?Math.min(15,8+Math.floor(age/handle.def.frameMs)):8;
   if(frame!==handle.frame){handle.frame=frame;handle.sprite.setTexture(texture,handle.def.frames[frame]);}
   handle.sprite.setPosition(q.x,q.y).setDepth(q.depth??830);handle.sprite.setFlipX?.(!!q.flip);
  }
 }
 return {emit,update,clear,destroy(){clear();disposed=true;},get size(){return active.size;},snapshot:()=>({active:[...active.values()].map(h=>({kind:h.entry.kind,targetId:h.entry.id,phase:h.phase,frame:h.frame,token:h.token})),history:history.slice()})};
}
const api={atlas,definitions,supported,collect,preload,create};root.SupportVFX=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
