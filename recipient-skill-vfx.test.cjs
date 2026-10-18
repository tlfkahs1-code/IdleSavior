'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),V=require('./recipient-skill-vfx.js');
class Graphics{
 constructor(){this.calls=[];this.clears=0;this.destroyed=false;this.alpha=1;}
 clear(){this.calls=[];this.clears++;return this;}
 setPosition(x,y){this.x=x;this.y=y;return this;}
 setDepth(v){this.depth=v;return this;}
 setScale(x,y=x){this.scaleX=x;this.scaleY=y;return this;}
 setAlpha(v){assert(Number.isFinite(v)&&v>=0&&v<=1);this.alpha=v;return this;}
 setBlendMode(v){this.blend=v;return this;}
 destroy(){this.destroyed=true;}
}
for(const method of ['lineStyle','fillStyle','strokeEllipse','strokeCircle','lineBetween','beginPath','moveTo','lineTo','closePath','strokePath','arc','fillRect','fillCircle','fillTriangle'])Graphics.prototype[method]=function(...args){for(const value of args)if(typeof value==='number')assert(Number.isFinite(value),method+' receives finite geometry');this.calls.push([method,...args]);return this;};
function fixture(extra={}){
 const objects=[],listeners=new Map(),mode={quality:'high',reduced:false,scale:.7},scene={events:{once:(name,callback)=>listeners.set(name,callback),off:(name,callback)=>{if(listeners.get(name)===callback)listeners.delete(name);}},add:{graphics:()=>{const g=new Graphics();objects.push(g);return g;}}};
 const runtime=V.create(scene,{quality:()=>mode.quality,reduced:()=>mode.reduced,scale:()=>mode.scale,...extra});return {objects,listeners,mode,runtime};
}
function shot(clock=1000,p=.48,token=9){return {clock,p,token,event:{sequence:token,duration:1000,enemy:{stage:3}},enemy:{stage:3},journey:{camera:50,moving:false},active:[{id:1},{id:2}],heroPoses:[{x:100,y:300},{x:200,y:320}],pack:[{key:'a'},{key:'b'}],enemyPoses:[{x:600,y:310},{x:650,y:335,facing:'left'}]};}
const attack={id:1,job:'shaman',impacts:[{id:'a',damage:20},{id:'b',damage:10},{id:'a',damage:5},{id:'untouched',damage:0}],skill:{skillId:'shaman_skill_1',multiplier:2,curse:.2,buffs:[{id:2,power:.1,duration:4},{id:2,power:.2,duration:2}]}};
const original=JSON.stringify(attack),entries=V.collect(attack);
assert.deepEqual(entries.map(e=>e.kind+':'+e.id),['buff:2','curse:a','curse:b','strike:a','strike:b']);
assert.equal(entries[0].power,.2);assert.equal(entries[0].duration,4);assert.equal(entries[1].damage,25);
assert.deepEqual(V.collect(attack,{skipStrike:true}).map(e=>e.kind+':'+e.id),['buff:2','curse:a','curse:b']);
assert.deepEqual(V.collect({...attack,skill:{...attack.skill,multiplier:0}}).map(e=>e.kind+':'+e.id),['buff:2','curse:a','curse:b'],'pure support skills do not accent their accompanying basic hit');
assert.deepEqual(V.collect({...attack,skill:{...attack.skill,multiplier:-1}}).map(e=>e.kind+':'+e.id),['buff:2','curse:a','curse:b']);
assert.deepEqual(V.collect({...attack,job:'saint'}).map(e=>e.kind+':'+e.id),['buff:2','curse:a','curse:b'],'dedicated caster/strike sheets remain intact');
for(const value of [null,{}, {...attack,skill:null},{...attack,alreadyProvided:true},{...attack,alreadyHandled:true},{...attack,skill:{...attack.skill,alreadyProvided:true}}])assert.deepEqual(V.collect(value),[]);
assert.deepEqual(V.collect({job:'shaman',skill:{curse:.2}}),[],'curse power alone never invents victims');
assert.deepEqual(V.collect({job:'paladin',impacts:[{id:'a',damage:0},{id:'b',damage:-3},{id:'c',damage:NaN}],skill:{buffs:[{id:1,power:0},{id:2,power:Infinity},{id:null,power:1}]}}),[]);
assert.deepEqual(V.collect({job:'shaman',impacts:[{id:'a',damage:10,alreadyHandled:true}],skill:{curse:.1,buffs:[{id:1,power:.2,alreadyProvided:true}]}}),[]);
assert.deepEqual(V.collect(attack),entries,'seeds and entries are deterministic');assert.equal(JSON.stringify(attack),original);
assert.deepEqual(Object.keys(V.strikeProfiles),['high_priest','grandmaster','paladin','shaman','priest_sd','sword_saint','raphael']);
for(const job of Object.keys(V.strikeProfiles))for(const animated of [true,false])for(const progress of [0,.15,.5,.85,1,NaN]){
 const entry=V.collect({...attack,job})[3],g=new Graphics(),second=new Graphics();V.paint(g,entry,progress,animated);V.paint(second,entry,progress,animated);assert.deepEqual(g.calls,second.calls);
 assert(g.calls.length<200,'bounded local drawing');for(const c of g.calls){if(c[0]==='lineStyle')assert(c[3]>=0&&c[3]<=1);if(c[0]==='fillStyle')assert(c[2]>=0&&c[2]<=1);}
 if(progress===1)assert.equal(g.calls.length,0,'completed art is empty');
}
for(const entry of entries)for(const animated of [true,false]){
 const g=new Graphics();V.paint(g,entry,.25,animated);assert(g.calls.length>0);
 const points=g.calls.filter(c=>['moveTo','lineTo','fillCircle','strokeEllipse','lineBetween','fillTriangle'].includes(c[0]));
 for(const c of points){for(let i=1;i<c.length;i+=2)if(i+1<c.length){assert(Math.abs(c[i])<100,'art stays local horizontally');assert(Math.abs(c[i+1])<100,'art stays close to recipient feet');}}
 const later=new Graphics();V.paint(later,entry,.55,animated);if(!animated)assert.deepEqual(later.calls,g.calls,'compact geometry and appearance stay still before opacity fade');
}
const unsupported=new Graphics();V.paint(unsupported,{kind:'binding',id:'a'},.2);assert.equal(unsupported.calls.length,0);
const first=fixture(),beforeShot=JSON.stringify(shot());
assert.equal(first.runtime.emit(attack,shot(900,.47)).size,0);assert.equal(first.runtime.size,0,'no recipient judgment appears before .48');
assert.equal(first.runtime.emit(attack,{...shot(),p:undefined}).size,0);
assert.equal(first.runtime.emit(attack,shot()).size,5);assert.equal(first.runtime.size,5);
assert.deepEqual(first.objects.map(g=>[g.x,g.y]),[[250,320],[650,310],[700,335],[650,310],[700,335]]);
assert(first.objects.every(g=>g.scaleY===.7&&g.blend===0&&g.skillFx&&g.recipientFx));assert(first.objects.some(g=>g.scaleX===-.7),'left facing recipient accents mirror locally');
assert.equal(first.runtime.emit(attack,shot()).size,5);assert.equal(first.objects.length,5,'repeated signals share the same cues');
assert.equal(first.runtime.emit({...attack,id:2,skill:{...attack.skill,skillId:'second_caster'}},shot()).size,5);assert.equal(first.objects.length,5,'multiple casters share each recipient and kind in one packet');
first.runtime.update(shot(1150,.63));const frozen=first.objects.map(g=>JSON.stringify(g.calls)),frozenClears=first.objects.map(g=>g.clears),frozenSnapshot=first.runtime.snapshot();first.runtime.update(shot(1150,.63));assert.deepEqual(first.objects.map(g=>JSON.stringify(g.calls)),frozen);assert.deepEqual(first.objects.map(g=>g.clears),frozenClears,'paused renders skip redundant high-quality drawing');assert.deepEqual(first.runtime.snapshot(),frozenSnapshot,'the same presentation clock freezes every animation');
first.runtime.update(shot(1560,.9));assert.equal(first.runtime.size,3,'short strikes expire first');first.runtime.update(shot(1880,1));assert.equal(first.runtime.size,0);assert(first.objects.every(g=>g.destroyed));
first.runtime.emit(attack,shot(1900,1));assert.equal(first.runtime.size,0,'expired packet keys prevent replay');assert.equal(JSON.stringify(attack),original);assert.equal(JSON.stringify(shot()),beforeShot,'presentation snapshots are never modified');
const late=fixture();late.runtime.emit(attack,shot(1100,.58));assert(late.runtime.snapshot().active.every(h=>h.progress>0),'late signals catch up using continuous ms presentation time');late.runtime.update(shot(1659,.7));assert(!late.runtime.snapshot().active.some(h=>h.kind==='strike'),'late strike expiration is measured from judgment, not emission');
const stale=fixture();assert.equal(stale.runtime.emit(attack,shot(1900,1.4)).size,5);assert.equal(stale.runtime.size,0,'missed completed cues are handled without flashing stale peaks');
for(const mode of ['low','reduced','off']){
 const f=fixture();if(mode==='reduced')f.mode.reduced=true;else f.mode.quality=mode;
 const result=f.runtime.emit(attack,shot());if(mode==='off'){assert.equal(result.size,0);assert.equal(f.runtime.size,0);continue;}
 assert.equal(f.runtime.size,5);const clears=f.objects.map(g=>g.clears),calls=f.objects.map(g=>JSON.stringify(g.calls));f.runtime.update(shot(1200,.68));assert.deepEqual(f.objects.map(g=>g.clears),clears);assert.deepEqual(f.objects.map(g=>JSON.stringify(g.calls)),calls,'low/reduced never redraw moving geometry');assert(f.objects.some(g=>g.alpha<1),'compact cues fade only their opacity');f.runtime.update(shot(1320,.8));assert.equal(f.runtime.size,0);
}
const missing=fixture();assert.equal(missing.runtime.emit({...attack,impacts:[{id:'missing',damage:5}],skill:{multiplier:1,curse:.2,buffs:[{id:999,power:.1}]}},shot()).size,0,'missing recipients never fall back to caster or focus');
const removed=fixture();removed.runtime.emit(attack,shot());removed.runtime.update({...shot(1100,.58),active:[],heroPoses:[],pack:[],enemyPoses:[]});assert.equal(removed.runtime.size,0);
const travel=fixture();travel.runtime.emit(attack,shot());travel.runtime.update({...shot(1050,.53),journey:{moving:true,camera:0}});assert.equal(travel.runtime.size,0);assert.deepEqual(travel.runtime.snapshot().history,[]);
const stage=fixture();stage.runtime.emit(attack,shot());stage.runtime.update({...shot(1050,.53),enemy:{stage:4}});assert.equal(stage.runtime.size,0,'live stage changes clear stale effects even when event stage still refers to old battle');
const quality=fixture();quality.runtime.emit(attack,shot());quality.mode.quality='off';quality.runtime.update(shot());assert.equal(quality.runtime.size,0);
const bounded=fixture({point:entry=>({x:entry.id,y:200})});
for(let i=0;i<300;i++)bounded.runtime.emit({id:i,job:'unknown',skill:{skillId:'buff_'+i,buffs:[{id:i,power:.1}]}},shot(1000,.48,i));
assert.equal(bounded.runtime.size,24);assert.equal(bounded.runtime.snapshot().history.length,32);assert.equal(bounded.objects.filter(g=>!g.destroyed).length,24);
bounded.runtime.emit({id:0,job:'unknown',skill:{skillId:'buff_0',buffs:[{id:0,power:.1}]}},shot(1000,.48,0));assert.equal(bounded.objects.length,301,'seen cache evicts old keys beyond its bounded 256 entries');
const shutdown=fixture();shutdown.runtime.emit(attack,shot());shutdown.listeners.get('shutdown')();assert.equal(shutdown.runtime.size,0);assert.equal(shutdown.listeners.size,0);assert.equal(shutdown.runtime.emit(attack,shot()).size,0);shutdown.runtime.destroy();
const browser={};browser.globalThis=browser;vm.createContext(browser);vm.runInContext(fs.readFileSync(require.resolve('./recipient-skill-vfx.js'),'utf8'),browser);assert.equal(typeof browser.RecipientSkillVFX.create,'function');
console.log('PASS: recipient buff/curse/strike verdict selection, deterministic local art, support-only strike suppression, actual recipient foot anchors, .48 timing and late catch-up, ms clock pause, compact static opacity fade, packet merging, lifecycle and bounded caches.');
