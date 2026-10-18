/* Supplied native body/VFX descriptors. Only the selected growth band is loaded. */
(function(root){
'use strict';
const D=root.BarrierMageData||(typeof module!=='undefined'&&module.exports?require('./barrier-mage-data.js'):null);if(!D)return;
const variants=Object.entries(D.variants||{}).map(([key,value])=>({key,...value}));
const aliases={attack:'basic_attack',combo:'attack_variant',cast:'skill_cast',skill:'skill_cast',ultimate:'special_skill',hurt:'hit',heavy_hurt:'heavy_hit',heal:'buff',shield:'guard',dodge:'guard',battle_idle:'idle',back_walk:'walk',backward_walk:'walk',windup:'idle',rune_bolt:'basic_attack',barrier_circle:'skill_cast',shield_panels:'guard',layered_rings:'buff',seal_crystals:'debuff',guardian_dome:'special_skill'};
const attackEffects=Object.freeze({rune_bolt:{id:'rune_bolt_hit',target:'enemy'},barrier_circle:{id:'barrier_circle',target:'allies'},shield_panels:{id:'shield_panels',target:'allies'},layered_rings:{id:'layered_rings',target:'allies'},seal_crystals:{id:'seal_crystals',target:'enemy'},guardian_dome:{id:'guardian_dome',target:'allies'}});
// Other effects are addressed at actual recipients by the battle renderer.
const effectBindings=Object.freeze({special_idle:{back:'orbital_focus'}});
const records=new Map((D.atlases||[]).map(file=>[file.texture,file])),definitions=new Map(),images=new Map(),registered=new WeakSet();let revision=0;
const native=name=>aliases[name]||name;
function variantOf(value){
 const key=typeof value==='string'?value.replace(/^barrier-mage:/,''):null,exact=key&&variants.find(item=>item.key===key);if(exact)return exact;
 const job=typeof value==='string'?value:value?.job;if(job!=='barrier_mage')return null;
 const tier=Math.max(1,Math.min(9,Math.floor(Number(value?.tier)||1)));return variants.find(item=>item.tiers?.includes(tier))||variants[0]||null;
}
const owns=value=>!!variantOf(value),classKey=value=>{const item=variantOf(value);return item?'barrier-mage:'+item.key:null;};
function effectClip(id){const clip=D.effectClips?.[id]||D.effects?.[id],frames=clip?.frames||clip?.actions?.play;return frames?.length?{...clip,id,frames,duration:clip.duration||clip.clips?.play?.duration||frames.reduce((sum,frame)=>sum+(Number(frame.duration)||40),0),loop:clip.loop??false}:null;}
for(const item of variants){
 const actions={...item.actions},effects={},effectMeta={};
 for(const [state,layers]of Object.entries(effectBindings))for(const [layer,id]of Object.entries(layers)){const clip=effectClip(id);if(!clip)continue;(effects[state]??={})[layer]=clip.frames;(effectMeta[state]??={})[layer]=clip;}
 for(const [alias,original]of Object.entries(aliases)){if(!actions[alias]?.length&&actions[original]?.length)actions[alias]=actions[original];if(effects[original]&&!effects[alias])effects[alias]=effects[original];if(effectMeta[original]&&!effectMeta[alias])effectMeta[alias]=effectMeta[original];}
 definitions.set(classKey(item.key),{...item,texture:item.texture||actions.idle?.[0]?.texture,actions,effects,effectMeta,reverseFacing:false,sourceFacing:'right',hasAuthoredEffects:true});
}
const resourceGet=value=>definitions.get(classKey(value))||null;
function manifestsFor(value,names){const def=resourceGet(value);if(!def)return [];const wanted=new Set();for(const name of names||Object.keys(def.actions)){
 for(const frame of def.actions[name]||def.actions[native(name)]||[])wanted.add(frame.texture||def.texture);
 for(const frames of Object.values(def.effects[name]||def.effects[native(name)]||{}))for(const frame of frames)wanted.add(frame.texture);
 const spellEffect=attackEffects[name];if(spellEffect)for(const frame of effectClip(spellEffect.id)?.frames||[])wanted.add(frame.texture);
 }return [...wanted].map(texture=>records.get(texture)).filter(Boolean);}
function register(A=root.PhaserBattleAssets){if(!A||registered.has(A))return A;A.heroes??={};for(const [key,def]of definitions)A.heroes[key]=def;const previous=A.heroKey;A.heroKey=h=>classKey(h)||previous?.(h)||null;registered.add(A);return A;}
function sample(frames,elapsed=0,loop=false){if(!frames?.length)return -1;const duration=frames.reduce((sum,frame)=>sum+(Number(frame.duration)||40),0);let time=Math.max(0,Number(elapsed)||0);if(loop&&duration)time%=duration;else if(time>=duration)return -1;for(let index=0;index<frames.length;index++){if(time<(Number(frames[index].duration)||40)-1e-7)return index;time-=Number(frames[index].duration)||40;}return -1;}
function effectFrameById(id,elapsed=0){const clip=effectClip(id);if(!clip||Number(elapsed)<0)return null;const index=sample(clip.frames,elapsed,clip.loop);return index<0?null:{...clip.frames[index],scale:Number(clip.frames[index].scale)||1.5,effectId:id,effectIndex:index};}
const effectDuration=id=>effectClip(id)?.duration||0;
function effectForAttack(attack){if(!owns(attack?.job))return null;const requested=attack.skill?.animation||attack.animation;if(attackEffects[requested])return {...attackEffects[requested]};if(!attack.skill)return {id:'rune_bolt_hit',target:'enemy'};return null;}
function effectFrame(hero,state,layer,elapsed=0,animation){
 const def=resourceGet(hero),clip=def?.effectMeta?.[state]?.[layer]||def?.effectMeta?.[native(state)]?.[layer];if(!clip)return null;
 if(clip.id==='orbital_focus'&&Number(hero?.tier||1)<8)return null;
 if(animation?.effectIds&&!animation.effectIds.includes(clip.id))return null;
 const offset=Number(animation?.effectOffsets?.[clip.id])||0;return effectFrameById(clip.id,Number(elapsed)-offset);
}
function imageFor(texture){const record=records.get(texture);if(!record||typeof root.Image!=='function')return null;if(images.has(texture))return images.get(texture);const image=new root.Image();images.set(texture,image);image.onload=()=>{revision++;};image.onerror=()=>{revision++;};image.src=record.png;return image;}
const rectOf=rect=>Array.isArray(rect)?rect:rect&&[rect.x,rect.y,rect.w??rect.width,rect.h??rect.height];
function frameInfo(hero,state='idle',index=0){const def=resourceGet(hero),frames=def?.actions[state]||def?.actions[native(state)];if(!frames?.length)return null;const frame=frames[Math.max(0,Math.min(frames.length-1,Math.floor(index)||0))],texture=frame.texture||def.texture,record=records.get(texture),metadata=record?.frames?.[frame.frame];return {def,frame,texture,record,metadata,image:imageFor(texture)};}
function ready(hero,state='idle',index=0){const info=frameInfo(hero,state,index);return !!(info?.image?.complete&&info.image.naturalWidth>0);}
function draw(ctx,hero,x,y,height,state='idle',index=0){const info=frameInfo(hero,state,index);if(!info)return false;const {def,frame,metadata,image}=info;if(!image?.complete||!image.naturalWidth)return false;const rect=rectOf(frame.rect||metadata?.frame);if(!rect)return false;
 const offset=rectOf(frame.sourceRect||metadata?.spriteSourceSize)||[0,0,rect[2],rect[3]],canvas=Number(D.sourceCanvas)||(Array.isArray(D.sourceCanvas)?D.sourceCanvas[0]:384),origin=frame.origin||[(D.pivot?.[0]??192)/canvas,(D.pivot?.[1]??360)/canvas],scale=Math.max(0,Number(height)||0)/Math.max(1,Number(def.sourceVisibleHeight)||canvas);
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,...rect,x+(offset[0]-origin[0]*canvas)*scale,y+(offset[1]-origin[1]*canvas)*scale,rect[2]*scale,rect[3]*scale);ctx.restore();return true;
}
const portrait={get revision(){return revision;},ready,draw:(ctx,hero,x,y,height)=>draw(ctx,hero,x,y,height,'idle',0)};
const api={data:D,owns,classKey,variantOf,resourceGet,manifestsFor,register,aliases,effectBindings,attackEffects,effectClip,effectFrame,effectFrameById,effectDuration,effectForAttack,sample,ready,draw,portrait,hasAuthoredEffects:true,get revision(){return revision;}};
root.BarrierMageAssets=api;root.BarrierMagePortrait=portrait;register();if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);

