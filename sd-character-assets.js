/* Native 256px sheets; class-local manifests stay outside the upfront Phaser atlas list. */
(function(root){
'use strict';
const D=typeof module!=='undefined'&&module.exports?require('./sd-character-data'):root.SDCharacterData;
const heroes={},atlases={},portraitImages=new Map();let portraitRevision=0;
for(const [pack,config]of Object.entries(D.configs)){
 const actions={},effects={},manifest=[];
 const frameSet=(clip,texture)=>clip.durationsMs.map((duration,i)=>({texture,frame:String(i),duration,origin:[clip.origin.x/256,clip.origin.y/256],scale:config.scale,width:256,height:256,sourceScale:config.scale,sourceAnchor:[clip.origin.x,clip.origin.y]}));
 for(const [name,clip]of Object.entries(config.animations)){
  actions[name]=frameSet(clip,clip.texture);effects[name]={};
  manifest.push({texture:clip.texture,png:clip.sheet,atlas:config.baseUrl+'atlases/'+clip.texture+'.json',clip:name,layer:'body'});
  for(const [layer,fx]of Object.entries(clip.effects||{})){
   effects[name][layer]=frameSet(clip,fx.texture).map(f=>({...f,origin:[fx.origin.x/256,fx.origin.y/256],blend:fx.blend}));
   manifest.push({texture:fx.texture,png:fx.sheet,atlas:config.baseUrl+'atlases/'+fx.texture+'.json',clip:name,layer});
  }
 }
 heroes['sd:'+pack]={texture:'sd-'+pack,actions,effects,reverseFacing:false,nameplateHeight:config.nameplateHeight,idleVisibleHeight:config.idleVisibleHeight,pack,sourceFrameSize:[256,256],footPivot:[110,232]};
 atlases[pack]=manifest;
}
function resourceGet(value){const key=typeof value==='string'&&value.startsWith('sd:')?value:D.classKey(value);return heroes[key]||null;}
function manifestsFor(value,clips){const pack=D.packOf(value);if(!pack)return [];const selected=clips?new Set(Array.isArray(clips)?clips:[clips]):null;return atlases[pack].filter(a=>!selected||selected.has(a.clip));}
function register(target=root.PhaserBattleAssets){if(target?.heroes)Object.assign(target.heroes,heroes);return api;}
function portraitImage(value){const pack=D.packOf(value);if(!pack||typeof Image==='undefined')return null;let im=portraitImages.get(pack);if(!im){im=new Image();im.onload=()=>{portraitRevision++;};im.src=D.configs[pack].animations.idle.sheet;portraitImages.set(pack,im);}return im;}
const portrait={get revision(){return portraitRevision;},ready(value){const im=portraitImage(value);return !!(im?.complete&&im.naturalWidth>0);},draw(ctx,h,x,y,height){const im=portraitImage(h),config=D.config(h);if(!im?.naturalWidth||!config)return;const scale=height/(config.idleBounds[3]-config.idleBounds[1]);ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,256,256,x-110*scale,y-232*scale,256*scale,256*scale);ctx.restore();}};
const api={data:D,heroes,atlases,owns:D.owns,classKey:D.classKey,resourceGet,manifestsFor,register,portrait,configureClassMap:D.configureClassMap};
root.SDCharacterAssets=api;root.SDCharacterPortrait=portrait;register();if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
