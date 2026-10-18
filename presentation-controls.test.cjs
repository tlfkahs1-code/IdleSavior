'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'presentation-controls.js'),'utf8');
function fixture(savedSound=true){
 const controls=Object.fromEntries(['battle-sound','battle-volume','battle-motion','battle-effect-quality'].map(id=>[id,{attributes:{},setAttribute(name,value){this.attributes[name]=value;}}]));
 const handlers=new Map(),enables=[],saved=[];
 const audio={enabled:false,volume:.35,available:()=>true,setVolume(value){this.volume=value;},async enable(value){enables.push(value);await Promise.resolve();this.enabled=value;return value;}};
 const box={document:{getElementById:id=>controls[id],addEventListener(name,callback,options){handlers.set(name,{callback,once:options?.once});}},BattleAudio:audio,CombatFeedback:{configure(){}},BattleArt:{configureEffects(){}},localStorage:{getItem:()=>JSON.stringify({sound:savedSound,volume:.35}),setItem:(key,value)=>saved.push(JSON.parse(value))}};
 vm.createContext(box);vm.runInContext(source,box);
 return {audio,enables,saved,controls,async pointerdown(ancestors){const handler=handlers.get('pointerdown');if(!handler)return;if(handler.once)handlers.delete('pointerdown');const target={closest(selector){return selector.split(',').map(s=>s.trim()).some(s=>ancestors.includes(s))?{}:null;}};await handler.callback({target});},async clickSound(){await controls['battle-sound'].onclick();}};
}
test('remembered sound plus first adventure alias pointerdown and click enables once',async()=>{
 const f=fixture();await f.pointerdown(['.adventure-sound']);await f.clickSound();
 assert.deepEqual(f.enables,[true],'restoring on alias pointerdown must not flip its click off');assert.equal(f.audio.enabled,true);assert.equal(f.controls['battle-sound'].textContent,'소리 끄기');assert.equal(f.controls['battle-sound'].attributes['aria-pressed'],'true');assert.equal(f.saved.at(-1).sound,true);
});
test('original sound control and nested targets still toggle exactly once',async()=>{
 const f=fixture();await f.pointerdown(['#battle-sound']);await f.clickSound();assert.deepEqual(f.enables,[true]);assert.equal(f.audio.enabled,true);
 await f.pointerdown([]);await f.clickSound();assert.deepEqual(f.enables,[true,false]);assert.equal(f.audio.enabled,false);assert.equal(f.saved.at(-1).sound,false);
});
test('unrelated first gesture still restores remembered sound once',async()=>{
 const f=fixture();await f.pointerdown([]);assert.deepEqual(f.enables,[true]);assert.equal(f.audio.enabled,true);assert.equal(f.controls['battle-sound'].textContent,'소리 끄기');
 await f.pointerdown([]);assert.deepEqual(f.enables,[true]);await f.clickSound();assert.deepEqual(f.enables,[true,false]);assert.equal(f.audio.enabled,false);
});
test('without remembered sound no gesture restores audio before explicit alias click',async()=>{
 const f=fixture(false);await f.pointerdown([]);assert.deepEqual(f.enables,[]);await f.pointerdown(['.adventure-sound']);await f.clickSound();assert.deepEqual(f.enables,[true]);assert.equal(f.saved.at(-1).sound,true);
});
