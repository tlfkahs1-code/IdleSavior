/* Shared field light and bounded native atmosphere; no browser, network or saves. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const W=require('./world-scene');
let checks=0;const check=(value,label)=>{assert(value,label);checks++;};
const color=value=>Number.isInteger(value)&&value>=0&&value<=0xffffff;
for(const map of ['journey','relic','abyss'])for(const region of [-10,0,1,2,3,4,5,999,NaN,Infinity]){
 const journey={map,region,camera:200},saved=JSON.stringify(journey),hero=W.actorTreatment(journey,true),enemy=W.actorTreatment(journey,false,0xcba488);
 for(const grade of [hero,enemy]){
  check(Object.isFrozen(grade),'shared light profiles cannot be mutated by individual actors');
  check(['topLeft','topRight','bottomLeft','bottomRight','shadow'].every(key=>color(grade[key])),'invalid region inputs cannot create nonfinite or invalid native tint values');
  check(grade.topLeft!==grade.bottomLeft&&grade.topRight!==grade.bottomRight,'the feet receive ground bounce independently from the lit upper silhouette');
 }
 check(W.actorTreatment(journey,true)===hero,'unchanged light reuses a cached profile instead of allocating per actor frame');
 check(hero.id===W.fieldTreatment(journey).id&&enemy.id===hero.id,'painting and both actor teams share the same field identity');
 check(JSON.stringify(journey)===saved,'light lookup does not normalize or edit live journey data');
}
for(const camera of [-1e9,-1900,-100,0,160,768,1900,1e9,NaN,Infinity]){
 const journey={camera,region:0},saved=JSON.stringify(journey),p=W.stageComposition(journey);
 check(Object.isFrozen(p),'composition cannot be changed by a renderer consumer');
 check(Object.values(p).every(Number.isFinite),'composition fails safely for nonfinite camera input');
 check(p.zoom>=1&&p.zoom<=1.1&&Math.abs(p.parallax)<=12,'framing stays gentle and bounded even after long travel');
 check(p.centerX>=0&&p.centerX<=760&&p.centerY>=0&&p.centerY<=430,'the painting center remains inside the existing authored viewport');
 check(p.motes>=0&&p.motes<=24&&Number.isInteger(p.motes),'ambient geometry has a small fixed budget');
 check(p.frontDepth>430&&p.airDepth>430&&p.frontDepth<900&&p.airDepth<900,'foreground passes in front of actors but behind interaction HUD');
 check(JSON.stringify(journey)===saved,'framing never edits travel or progression');
}
for(let camera=-100;camera<2000;camera+=45){
 const a=W.stageComposition({camera:camera-.001}),b=W.stageComposition({camera:camera+.001});
 check(Math.abs(a.parallax-b.parallax)<.001,'parallax has no modulo seam at repeated encounter positions');
}

const {ctx,fixture,Object2D,F}=require('./phaser-skill-effects.test.cjs');
vm.runInContext(fs.readFileSync('world-scene.js','utf8'),ctx,{filename:'world-scene.js'});
Object.assign(Object2D.prototype,{
 setTexture(key){this.texture={key};this.frame={source:{width:810,height:430}};return this;},
 setTint(...colors){this.tintColors=colors;this.tintTopLeft=colors[0];return this;},
 clearTint(){this.tintColors=[];return this;},setMask(mask){this.mask=mask;return this;}
});
for(const name of ['fillEllipse','fillPoints'])Object2D.prototype[name]=function(...args){this.draws.push({method:name,args});return this;};
const f=fixture(),scene=f.scene,textures=new Map(),maskImages=[];
scene.cameras.main.setScroll=function(x,y){this.scroll=[x,y];};
let maskDestroys=0,canvasRefreshes=0;
scene.textures={exists:key=>key!=='battle-foreground-feather'||textures.has(key),get:key=>textures.get(key)||{has:()=>true},createCanvas(key){
 const canvasContext={clearRect(){},fillRect(){},createLinearGradient:()=>({addColorStop(){}})};
 const texture={getContext:()=>canvasContext,refresh(){canvasRefreshes++;}};textures.set(key,texture);return texture;
}};
scene.make={image:config=>{const image=new Object2D('mask',config.x,config.y);image.setTexture(config.key);maskImages.push(image);return image;}};
ctx.Phaser.Display={Masks:{BitmapMask:class{destroy(){maskDestroys++;}}}};
const shot={clock:55,journey:{map:'journey',region:0,previousRegion:0,camera:0,progress:1,regionTransition:false}},before=JSON.stringify(shot);
scene.world(shot);
check(scene.edgeFoliage.length===2&&scene.fieldAir,'capable native renderer creates the two transition foliage copies and one ambient batch');
check(canvasRefreshes===1&&maskImages.length===1,'both foliage copies share one uploaded feather mask');
check(scene.edgeFoliage.every((image,i)=>image.texture.key===scene.backdrops[i].texture.key),'foreground reuses the displayed approved painting rather than unrelated replacement art');
check(scene.edgeFoliage.every(image=>image.mask===scene.fieldMask&&image.depth>430&&image.depth<900),'foliage uses the shared mask at the actor/HUD boundary');
check(scene.fieldAir.draws.filter(draw=>draw.method==='fillCircle').length===W.stageComposition(shot.journey).motes,'one geometry batch contains exactly the bounded ambient budget');
const objects=f.objects.length,painted=JSON.stringify(scene.fieldAir.draws),fieldAir=scene.fieldAir,foliage=scene.edgeFoliage.slice();
for(let n=0;n<120;n++)scene.world(shot);
check(f.objects.length===objects&&scene.fieldAir===fieldAir&&scene.edgeFoliage.every((image,i)=>image===foliage[i]),'stationary rendering keeps the same native objects');
check(canvasRefreshes===1&&JSON.stringify(scene.fieldAir.draws)===painted,'a held visual clock neither uploads masks nor repaints moving ambient geometry');
for(let n=1;n<=1000;n++)scene.world({...shot,clock:55+n*20});
check(f.objects.length===objects&&canvasRefreshes===1,'long-running idle presentation has no growing native object or mask allocation');
const hero={hero:true,entity:{job:'knight',uuid:'preserved-hero',gear:{weapon:'preserved-item'}},sprite:new Object2D('hero')},enemy={hero:false,entity:{kind:'goblin',visualTint:'#bb7755'},sprite:new Object2D('enemy')};
const savedActors=JSON.stringify([hero.entity,enemy.entity]);scene.tintActor(hero);scene.tintActor(enemy);
check(hero.sprite.tintColors.length===4&&enemy.sprite.tintColors.length===4,'both actual native teams receive the same four-vertex field-light operation');
check(hero.fieldTint.some((t,i)=>t!==enemy.fieldTint[i]),'existing team/art tint distinction is retained under shared field light');
check(JSON.stringify([hero.entity,enemy.entity])===savedActors,'native relighting cannot change UUIDs, equipment or actor definitions');
for(const mode of ['low','off']){
 ctx.BattleArt.configureEffects({quality:mode});scene.world(shot);
 check(scene.edgeFoliage.every(image=>!image.visible)&&!scene.fieldAir.visible,'the '+mode+' setting disables all optional animated atmosphere');
 check(f.objects.length===objects,'changing quality never spawns duplicate foreground layers');
}
ctx.BattleArt.configureEffects({quality:'high'});F.configure(true);scene.world(shot);
check(scene.edgeFoliage.every(image=>!image.visible)&&!scene.fieldAir.visible,'reduced motion keeps static painting/light without ambient motion');
F.configure(false);scene.world(shot);
check(scene.edgeFoliage.every(image=>image.visible)&&scene.fieldAir.visible&&f.objects.length===objects,'restoring full motion reuses the original layers');
scene.game.renderer.type=1;scene.world(shot);
check(scene.edgeFoliage.every(image=>!image.visible)&&!scene.fieldAir.visible,'Canvas fallback cannot attempt WebGL bitmap-mask animation');
check(JSON.stringify(shot)===before,'all native presentation paths preserve the incoming authoritative shot');
scene.events.emit('shutdown');
check(maskDestroys===1&&maskImages[0].destroyed,'scene shutdown releases the off-list mask and its private image');
console.log(JSON.stringify({status:'PASS',checks,scope:'real field profiles, native light and atmosphere methods; immutable inputs, invalid camera/region, continuous parallax, one shared mask, persistent bounded geometry, held-clock pause, low/off/reduced/Canvas boundaries and shutdown; no browser/GPU/API/save'}));
