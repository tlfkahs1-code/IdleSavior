/* Replacement visual adapter for the supplied complete saint animation pack.
   Presentation only: no hero, skill, combat, save or account state is changed.
   draw() uses a requested visible height, like the other portrait renderers. */
(function(root){
'use strict';
const source=root.SaintsCompleteAssets;
if(!source)return;
const images=new Map(),records=new Map();let revision=0;
const variants=(Array.isArray(source.variants)?source.variants:Object.entries(source.variants||{}).map(([key,value])=>({key,...value}))).map(value=>({...value,actions:{...value.actions}}));
const aliases={attack:'basic_attack',cast:'skill_cast',skill:'skill_cast',ultimate:'special_skill',hurt:'hit',heal:'buff',shield:'buff',dodge:'guard',windup:'idle',battle_idle:'idle',back_walk:'walk'};
for(const value of variants){
 for(const [alias,original]of Object.entries(aliases))if(!value.actions[alias]?.length&&value.actions[original]?.length)value.actions[alias]=value.actions[original];
}
for(const file of source.atlases||[])records.set(file.texture,file);
function supports(value){const job=typeof value==='string'?value:value?.job;return job==='saint'||job==='fallen';}
function variant(value,tier){
 if(typeof value==='string'){const byKey=variants.find(v=>v.key===value);if(byKey)return byKey;}
 const job=typeof value==='string'?value:value?.job;if(!supports(job))return null;
 const rank=Number(tier??value?.tier)||4,high=rank>=8,candidates=variants.filter(v=>v.job===job);
 return candidates.find(v=>Array.isArray(v.tiers)&&v.tiers.includes(rank))||candidates.find(v=>Array.isArray(v.tiers)&&(Math.min(...v.tiers)>=8)===high)||candidates.find(v=>(/8[_:-]?9|high/.test(v.key))===high)||candidates[0]||null;
}
function resolveAction(value,state='idle'){return value?.actions[state]?.length?state:aliases[state]&&value?.actions[aliases[state]]?.length?aliases[state]:value?.actions.idle?.length?'idle':null;}
function sample(frames,elapsed=0,loop=false){
 if(!frames?.length)return 0;
 const times=frames.map(frame=>Math.max(1,Number(frame.duration)||100)),total=times.reduce((sum,time)=>sum+time,0);
 let time=Math.max(0,Number(elapsed)||0);if(loop)time%=total;else if(time>=total)return frames.length-1;
 for(let i=0;i<times.length;i++){if(time<times[i]-1e-7)return i;time-=times[i];}return frames.length-1;
}
function imageFor(texture){
 const file=records.get(texture);if(!file||typeof Image==='undefined')return null;
 if(images.has(texture))return images.get(texture);
 const image=new Image();images.set(texture,image);
 image.onload=()=>{revision++;};image.onerror=()=>{revision++;};image.src=file.png;return image;
}
function ready(value,state='idle',index=0){
 const item=variant(value);if(!item)return false;
 const frame=item.actions[resolveAction(item,state)]?.[index],image=imageFor(frame?.texture||item.texture);
 return !!(image?.complete&&image.naturalWidth>0);
}
function sourceRect(frame,texture){
 const rect=frame.rect||frame.sourceRect||frame.frameRect;
 if(Array.isArray(rect))return rect;
 const entry=records.get(texture)?.frames?.[frame.frame],bounds=rect||entry?.frame||entry;
 return bounds&&[bounds.x,bounds.y,bounds.w??bounds.width,bounds.h??bounds.height];
}
function draw(ctx,hero,x,y,size=102,pose={}){
 // Claim these jobs even while loading; an old character must never flash in.
 if(!supports(hero))return false;
 const item=variant(hero);if(!item)return true;
 if(typeof pose==='string')pose={state:pose};
 const state=resolveAction(item,pose.state||'idle'),frames=item.actions[state];if(!frames?.length)return true;
 const frame=frames[Number.isInteger(pose.frame)?Math.min(frames.length-1,Math.max(0,pose.frame)):sample(frames,pose.elapsed??pose.time??0,pose.loop??['idle','walk','run','battle_idle','back_walk'].includes(state))];
 const texture=frame.texture||item.texture,image=imageFor(texture),rect=sourceRect(frame,texture);if(!image?.complete||!image.naturalWidth||!rect)return true;
 const [sx,sy,width,height]=rect,origin=frame.origin||[.5,.90625],atlasFrame=records.get(texture)?.frames?.[frame.frame];
 const sourceSize=frame.sourceSize||[atlasFrame?.sourceSize?.w||384,atlasFrame?.sourceSize?.h||384],crop=frame.sourceRect||atlasFrame?.spriteSourceSize||[0,0,width,height];
 const offsetX=Array.isArray(crop)?crop[0]:crop.x,offsetY=Array.isArray(crop)?crop[1]:crop.y;
 // idleBounds follows Phaser's normalized world units; native pixels are
 // supplied separately so neither displayScale nor transparent padding can
 // accidentally be applied twice in portraits.
 const visible=Number(item.sourceVisibleHeight)||((Number(item.idleBounds?.height)||280)/(Number(item.displayScale)||1)),scale=Math.max(0,Number(size)||0)/Math.max(1,visible);
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(x,y);
 const sourceLeft=frame.sourceFacing==='left',targetLeft=pose.facing==='left';if((!!sourceLeft^!!targetLeft^!!frame.authoredFlip)===1)ctx.scale(-1,1);
 ctx.drawImage(image,sx,sy,width,height,(offsetX-origin[0]*sourceSize[0])*scale,(offsetY-origin[1]*sourceSize[1])*scale,width*scale,height*scale);ctx.restore();return true;
}
function register(target=root.PhaserBattleAssets){
 if(!target||target.saintsCompleteRegistered)return false;
 target.heroes??={};
 for(const key of Object.keys(target.heroes))if(/^(?:saint|fallen):/.test(key))delete target.heroes[key];
 const retained=(target.atlases||[]).filter(file=>!/^hero-(?:saint|fallen)-|^fallen-right-/.test(file.texture)),seen=new Set(retained.map(file=>file.texture));
 for(const file of source.atlases||[])if(!seen.has(file.texture)){retained.push(file);seen.add(file.texture);}
 target.atlases=retained;
 for(const item of variants)target.heroes[item.key]=item;
 const previous=target.heroKey;target.heroKey=hero=>supports(hero)?variant(hero)?.key||null:previous?.(hero)||null;
 target.saintsCompleteRegistered=true;return true;
}
const api={supports,draw,ready,variant,sample,resolveAction,register,variants,get revision(){return revision;}};
root.SaintsCompleteArt=api;register();
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
