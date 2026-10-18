/* Class-local Raphael sheets. Loading is requested only for an active class. */
(function(root){
'use strict';
const D=typeof module!=='undefined'&&module.exports?require('./raphael-data.js'):root.RaphaelData;
const BASE='assets/raphael-pack/',KEY='raphael',scale=.7306597805035506;
const actions={},effects={},manifests=[];
for(const clip of Object.values(D.animations)){
 const texture=KEY+'-'+clip.id;
 const frames=(key)=>clip.durations_ms.map((duration,i)=>({texture:key,frame:String(i),duration,origin:[.5,.875],scale}));
 actions[clip.id]=frames(texture);effects[clip.id]={};
 manifests.push({texture,png:BASE+clip.sheet,atlas:BASE+'atlases/'+texture+'.json',clip:clip.id,layer:'body'});
 for(const effect of clip.effects){const key=texture+'-'+effect.layer;effects[clip.id][effect.layer]=frames(key);manifests.push({texture:key,png:BASE+effect.sheet,atlas:BASE+'atlases/'+key+'.json',clip:clip.id,layer:effect.layer});}
}
const resource={texture:KEY,actions,effects,reverseFacing:false,nameplateHeight:156.2,idleVisibleHeight:141.474,pivot:[128,224],frameSize:[256,256],sourceFacing:'right'};
const registered=new WeakSet();
const classKey=value=>value===KEY||D.owns(value)?KEY:null;
function register(A=root.PhaserBattleAssets){
 if(!A||registered.has(A))return A;
 A.heroes??={};A.heroes[KEY]=resource;
 const prior=A.heroKey;A.heroKey=h=>classKey(h)||prior?.(h)||null;
 registered.add(A);return A;
}
function manifestsFor(value,clips){if(!classKey(value))return [];const selected=clips?new Set(Array.isArray(clips)?clips:[clips]):null;return manifests.filter(m=>!selected||selected.has(m.clip));}
const api={owns:D.owns,classKey,resourceGet:value=>classKey(value)?resource:null,manifestsFor,register,resource,baseURL:BASE};
root.RaphaelAssets=api;
// Register descriptors only. Nothing is appended to the startup preload manifest.
if(root.PhaserBattleAssets)register();
let portrait=null,portraitPromise=null,portraitRevision=0;
const loadPortrait=()=>{
 if(portraitPromise)return portraitPromise;
 if(typeof root.Image!=='function')return Promise.resolve(null);
 portraitPromise=new Promise(resolve=>{const image=new root.Image();image.onload=()=>{portrait=image;portraitRevision++;resolve(image);};image.onerror=()=>resolve(null);image.src=BASE+D.animations.idle.sheet;});
 return portraitPromise;
};
root.RaphaelPortrait={load:loadPortrait,get revision(){return portraitRevision;},ready(){if(!portrait)loadPortrait();return !!portrait;},
 draw(ctx,hero,x,y,height){if(!portrait){loadPortrait();return false;}const s=height/193.625;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(portrait,0,0,256,256,x-128*s,y-224*s,256*s,256*s);ctx.restore();return true;}
};
api.portrait=root.RaphaelPortrait;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
