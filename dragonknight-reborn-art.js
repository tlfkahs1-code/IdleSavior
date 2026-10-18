/* Portrait and final geometry for the replacement Dragon Knight artwork. */
(function(root){
'use strict';
const data=root.DragonKnightRebornData,assets=root.DragonKnightRebornAssets;
if(!data||!assets)return;
const definition=assets.definition;
// This file loads after hero-visual-sizes.js, restoring the new pack's measured bounds.
Object.assign(definition,data.definition);
if(root.HeroVisualSizes){const size={};for(const key of ['baseSize','displayScale','idleBounds','nameplateHeight'])if(data.definition[key]!==undefined)size[key]=data.definition[key];root.HeroVisualSizes['grandmaster:dragon']=size;}
const image=new Image();let revision=0;
const config=data.config,frame=config.frame_size||[512,512],pivot=config.anchor_px||[256,464];
const idle=definition.actions.idle?.[0],frameScale=Number(idle?.scale)||1;
const visibleHeight=Number(definition.sourceVisibleHeight)||Number(definition.idleBounds?.height)/((Number(definition.displayScale)||1)*frameScale)||340;
const api={
 get revision(){return revision;},
 ready:()=>image.complete&&image.naturalWidth>0,
 supports:hero=>hero?.job==='grandmaster',
 draw(ctx,hero,x,y,size){
  if(!api.ready())return;
  const scale=Math.max(0,Number(size)||0)/visibleHeight;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,x-pivot[0]*scale,y-pivot[1]*scale,frame[0]*scale,frame[1]*scale);
  ctx.restore();
 }
};
image.onload=()=>{revision++;};image.onerror=()=>{revision++;};image.src=data.portrait;
root.DragonKnightArt=api;
})(globalThis);
