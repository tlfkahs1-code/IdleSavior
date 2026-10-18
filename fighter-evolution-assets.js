/* Original Fighter PNGs: lazy variant descriptors and fixed native foot pivots. */
(function(root){
'use strict';
const D=root.FighterEvolutionData||(typeof module!=='undefined'&&module.exports?require('./fighter-evolution-data.js'):null);if(!D)return;
const variants=Object.entries(D.variants||{}).map(([key,value])=>({key,...value}));
const aliases={attack:'basic_attack',combo:'attack_variant',cast:'skill_cast',skill:'skill_cast',ultimate:'special_skill',hurt:'hit',heavy_hurt:'heavy_hit',heal:'buff',shield:'guard',dodge:'guard',battle_idle:'idle',back_walk:'walk',backward_walk:'walk',windup:'idle'};
const records=new Map((D.atlases||[]).map(file=>[file.texture,file])),definitions=new Map(),images=new Map(),registered=new WeakSet();let revision=0;
function variantOf(value){
 const key=typeof value==='string'?value.replace(/^fighter-evolution:/,''):null,exact=key&&variants.find(item=>item.key===key);if(exact)return exact;
 const job=typeof value==='string'?value:value?.job;if(job!=='monk')return null;
 const tier=Math.max(1,Math.min(9,Math.floor(Number(value?.tier)||1)));return variants.find(item=>item.tiers?.includes(tier))||variants[0]||null;
}
const owns=value=>!!variantOf(value),classKey=value=>{const item=variantOf(value);return item?'fighter-evolution:'+item.key:null;};
for(const item of variants){const actions={...item.actions};for(const [alias,native]of Object.entries(aliases))if(!actions[alias]?.length&&actions[native]?.length)actions[alias]=actions[native];definitions.set(classKey(item.key),{...item,texture:item.texture||actions.idle?.[0]?.texture,actions,effects:{},reverseFacing:false,sourceFacing:'right',hasAuthoredEffects:false});}
const resourceGet=value=>definitions.get(classKey(value))||null;
function manifestsFor(value,names){const def=resourceGet(value);if(!def)return [];const wanted=new Set();for(const name of names||Object.keys(def.actions))for(const frame of def.actions[name]||def.actions[aliases[name]]||[])wanted.add(frame.texture||def.texture);return [...wanted].map(texture=>records.get(texture)).filter(Boolean);}
function register(A=root.PhaserBattleAssets){if(!A||registered.has(A))return A;A.heroes??={};for(const [key,def]of definitions)A.heroes[key]=def;const previous=A.heroKey;A.heroKey=h=>classKey(h)||previous?.(h)||null;registered.add(A);return A;}
function imageFor(texture){const record=records.get(texture);if(!record||typeof root.Image!=='function')return null;if(images.has(texture))return images.get(texture);const image=new root.Image();images.set(texture,image);image.onload=()=>{revision++;};image.onerror=()=>{revision++;};image.src=record.png;return image;}
const rectOf=rect=>Array.isArray(rect)?rect:rect&&[rect.x,rect.y,rect.w??rect.width,rect.h??rect.height];
function frameInfo(hero,state='idle',index=0){const def=resourceGet(hero),frames=def?.actions[state]||def?.actions[aliases[state]];if(!frames?.length)return null;const frame=frames[Math.max(0,Math.min(frames.length-1,Math.floor(index)||0))],texture=frame.texture||def.texture,record=records.get(texture),metadata=record?.frames?.[frame.frame];return {def,frame,texture,record,metadata,image:imageFor(texture)};}
function ready(hero,state='idle',index=0){const info=frameInfo(hero,state,index);return !!(info?.image?.complete&&info.image.naturalWidth>0);}
function draw(ctx,hero,x,y,height,state='idle',index=0){const info=frameInfo(hero,state,index);if(!info)return false;const {def,frame,metadata,image}=info;if(!image?.complete||!image.naturalWidth)return false;
 const rect=rectOf(frame.rect||metadata?.frame);if(!rect)return false;
 const offset=rectOf(frame.sourceRect||metadata?.spriteSourceSize)||[0,0,rect[2],rect[3]],canvas=Number(D.sourceCanvas)||384,origin=frame.origin||[(D.pivot?.[0]??192)/canvas,(D.pivot?.[1]??360)/canvas],scale=Math.max(0,Number(height)||0)/Math.max(1,Number(def.sourceVisibleHeight)||canvas);
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,...rect,x+(offset[0]-origin[0]*canvas)*scale,y+(offset[1]-origin[1]*canvas)*scale,rect[2]*scale,rect[3]*scale);ctx.restore();return true;}
const portrait={get revision(){return revision;},ready,draw:(ctx,hero,x,y,height)=>draw(ctx,hero,x,y,height,'idle',0)};
const api={data:D,owns,classKey,variantOf,resourceGet,manifestsFor,register,aliases,ready,draw,portrait,hasAuthoredEffects:false,get revision(){return revision;}};
root.FighterEvolutionAssets=api;root.FighterEvolutionPortrait=portrait;register();if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
