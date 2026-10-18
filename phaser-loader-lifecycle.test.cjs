/* Real BattleScene preload/dynamic-loader lifecycle; no browser, HTTP, or save data. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {EventEmitter}=require('node:events');
let checks=0;
function check(value,message){assert(value,message);checks++;}
function noThrow(callback,message){assert.doesNotThrow(callback,message);checks++;}
// Optional read-only source override proves that the same regression rejects a backup.
const battleSource=process.argv[2]||process.env.PHASER_BATTLE_SOURCE;
const read=name=>fs.readFileSync(name==='phaser-battle.js'&&battleSource
 ?path.resolve(battleSource):path.join(__dirname,name),'utf8');
const ctx={
 console,performance:{now:()=>0},
 document:{hidden:false,getElementById:()=>null,querySelector:()=>null},
 localStorage:{setItem(){throw Error('Production saves are forbidden in this test');}},
 fetch(){throw Error('Network is forbidden in this test');},
 Image:class{set src(value){throw Error('Image requests are forbidden: '+value);}},
 Phaser:{Scene:class{constructor(name){this.sceneName=name;}}},
 IdleEngine:{stats:()=>({hp:1000,attack:100}),title:h=>h.job}
};
ctx.globalThis=ctx;vm.createContext(ctx);
for(const name of [
 'high-priest-data.js','rpg-character-data.js','recent-character-data.js',
 'character-power-policy.js','game-data.js','journey.js','combat-motion.js','combat-feedback.js','phaser-assets.js',
 'raphael-data.js','raphael-assets.js','raphael-motion.js',
 'sd-character-data.js','sd-character-assets.js','sd-character-motion.js',
 'recent-character-runtime.js','boss-monster-art-data.js','boss-monster-art.js','phaser-timeline.js','phaser-battle.js'
])vm.runInContext(read(name),ctx,{filename:name});
ctx.IdleEngine.jobs=ctx.GameData.jobs;

class StrictText{
 constructor(text){this.text=text;this.writes=[];this.destroyed=false;this.destroyCalls=0;this.invalidWrites=0;}
 setOrigin(){return this;}
 setText(text){
  if(this.destroyed){this.invalidWrites++;throw Error('Loading Text.setText called after destroy');}
  this.text=text;this.writes.push(text);return this;
 }
 destroy(){this.destroyed=true;this.destroyCalls++;}
}

// Phaser 3.90 LoaderPlugin.start emits progress synchronously before downloading.
// nextFile emits progress before loaderror; complete follows all processed files.
class MockLoader extends EventEmitter{
 constructor(loaded){super();this.loaded=loaded;this.queue=[];this.active=[];this.loading=false;this.starts=0;}
 atlas(key,png,json){this.queue.push({key,png,json,type:'atlas'});return this;}
 image(key,url){this.queue.push({key,url,type:'image'});return this;}
 isLoading(){return this.loading;}
 start(){
  check(!this.loading,'one loader batch starts at a time');
  this.loading=true;this.active=this.queue.splice(0);this.starts++;
  this.emit('start',this);this.emit('progress',0);return this;
 }
 progress(value){this.emit('progress',value);}
 complete(failed=new Set()){
  check(this.loading,'a started loader batch completes');
  const files=[...this.active,...this.queue.splice(0)];
  let totalFailed=0;
  for(const [i,file] of files.entries()){
   this.emit('progress',(i+1)/files.length);
   if(failed.has(file.key)){totalFailed++;this.emit('loaderror',file);}
   else this.loaded.add(file.key);
  }
  this.active=[];this.loading=false;
  this.emit('complete',this,files.length-totalFailed,totalFailed);
 }
}

function fixture(){
 const scene=new ctx.IdleSaviorBattleScene(),loaded=new Set(),labels=[],animations=new Map(),renders=[];
 scene.load=new MockLoader(loaded);
 scene.add={text:(x,y,text)=>{const label=new StrictText(text);labels.push(label);return label;}};
 scene.textures={exists:key=>loaded.has(key),get:key=>({has:()=>loaded.has(key)}),remove:key=>loaded.delete(key)};
 scene.anims={exists:key=>animations.has(key),get:key=>animations.get(key),create:config=>{animations.set(config.key,config);return config;},remove:key=>animations.delete(key)};
 scene.tweens={timeScale:1};scene.time={timeScale:1};
 scene.cameras={main:{resetFX(){}}};
 scene.render=shot=>{renders.push(shot);};
 return {scene,loaded,labels,renders};
}

const n=fixture();
n.scene.preload();
check(n.labels.length===1,'real preload creates one temporary loading label');
const label=n.labels[0];
check(n.scene.load.listenerCount('progress')===1,'initial loading label receives progress');
n.scene.load.start();n.scene.load.progress(.5);
check(label.writes.some(text=>text.includes('50%')),'initial progress updates the live label');
n.scene.load.complete();
check(label.destroyed&&label.destroyCalls===1,'initial complete destroys the loading label once');
const initialWrites=label.writes.length;

const raphael={id:60,job:'raphael',tier:1,level:1};
const firstState={heroes:[raphael],party:[60],stage:1,paused:false,battle:null};
ctx.BattleArt.reset();ctx.BattleArt.draw(firstState);
noThrow(()=>n.scene.ensureRecentAssets([raphael]),
 'newly deployed recent class can start loading after the initial Text was destroyed');
check(n.scene.load.starts===2,'newly deployed class starts a dynamic batch');
check(n.scene.load.listenerCount('progress')===0,'initial progress callback does not retain its destroyed Text');
check(n.scene.recentLoading&&n.scene.recentPending.size>0,'dynamic batch holds a bounded presentation freeze');
noThrow(()=>n.scene.load.progress(.3),'dynamic progress ignores the initial loading label');
check(label.writes.length===initialWrites&&label.invalidWrites===0,'noninitial progress never writes the destroyed label');
n.scene.update(0,100);n.scene.update(100,100);
check(ctx.BattleArt.snapshot().clock===0,'timeline remains frozen while dynamic sheets are pending');
check(n.scene.tweens.timeScale===0&&n.scene.time.timeScale===0&&n.scene.anims.globalTimeScale===0,
 'pending dynamic sheets freeze native presentation clocks');
n.scene.load.complete();
check(!n.scene.recentLoading&&n.scene.recentPending.size===0,'dynamic complete releases pending resources');
check(n.scene.load.listenerCount('complete')===0,'one-shot completion callbacks do not accumulate');
n.scene.update(200,100);
check(ctx.BattleArt.snapshot().clock>0&&ctx.BattleArt.snapshot().clock<=100&&n.scene.tweens.timeScale>0&&n.scene.tweens.timeScale<=1,
 'completed dynamic loading resumes the real timeline');

// A subsequent companion class can load independently, including a missing sheet.
const priest={id:61,job:'priest_sd',tier:1,level:1};
ctx.BattleArt.draw({heroes:[priest],party:[61],stage:1,paused:false,battle:null});
noThrow(()=>n.scene.ensureRecentAssets([priest]),'a later class can start a fresh loader batch');
check(n.scene.load.starts===3&&n.scene.recentPending.size>0,'later class owns another pending batch');
const failedKey=n.scene.load.active[0]?.key;
check(!!failedKey,'later class provides a sheet for the failure path');
const beforeFailure=ctx.BattleArt.snapshot().clock;
n.scene.update(300,100);
check(ctx.BattleArt.snapshot().clock===beforeFailure,'later pending batch freezes the timeline');
noThrow(()=>n.scene.load.progress(.4),'later dynamic progress remains detached from the old label');
noThrow(()=>n.scene.load.complete(new Set([failedKey])),'loaderror can be followed by normal loader completion');
check(n.scene.missing.includes(failedKey),'real preload loaderror handler records the unavailable sheet');
check(!n.loaded.has(failedKey),'failed sheet does not appear as an available texture');
check(n.scene.recentPending.size===0&&!n.scene.recentLoading,'error-path complete releases presentation freeze');
n.scene.update(400,100);
check(ctx.BattleArt.snapshot().clock>beforeFailure&&ctx.BattleArt.snapshot().clock<=beforeFailure+100,
 'timeline advances after a later class batch completes with one error');
check(n.scene.tweens.timeScale>0&&n.scene.time.timeScale>0&&n.scene.anims.globalTimeScale>0,
 'all native presentation clocks resume after the failed sheet batch');
check(n.renders.at(-1).active[0].id===priest.id,'updated party reaches render after loader completion');
check(label.destroyCalls===1&&label.invalidWrites===0&&label.writes.length===initialWrites,
 'initial label stays destroyed and untouched through all later batches');
check(n.scene.load.listenerCount('progress')===0&&n.scene.load.listenerCount('complete')===0,
 'subsequent completion leaves no stale initial UI or one-shot batch listener');

const bossShot={enemy:{boss:true,map:'journey',stage:10,adventure:{regionIndex:0,difficultyId:'normal'}},pack:[
 {id:'ent',key:'ent-boss',boss:true},{id:'mushroom',key:'mushroom-minion',boss:false}
]};
noThrow(()=>n.scene.ensureBossMonsterAssets(bossShot),'boss artwork uses the same safe dynamic atlas loader');
check(n.scene.load.starts===4&&n.scene.bossPending.size===2,'only the boss and its existing minion sheets are queued');
const bossClock=ctx.BattleArt.snapshot().clock;n.scene.update(500,100);
check(ctx.BattleArt.snapshot().clock===bossClock,'combat presentation holds while boss art is decoded');
n.scene.load.complete();
check(n.scene.bossPending.size===0&&!n.scene.bossLoading,'boss sheet completion releases its visual hold');
check(n.scene.anims.exists('boss-monster-ancient_ent:idle')&&n.scene.anims.exists('boss-monster-spore_mushroom:attack'),'boss and minion clips register after load');
n.scene.update(600,100);check(ctx.BattleArt.snapshot().clock>bossClock&&ctx.BattleArt.snapshot().clock<=bossClock+100,'boss packet timeline resumes after art load');
check(n.scene.load.listenerCount('complete')===0,'boss dynamic batch does not retain completion listeners');
noThrow(()=>n.scene.sweepBossMonsterTextures({enemy:{boss:false,map:'journey',stage:11},pack:[]}),
 'unused boss sheets release after a non-boss packet');
check(!n.loaded.has('boss-monster-ancient_ent')&&!n.loaded.has('boss-monster-spore_mushroom')&&n.scene.bossLoaded.size===0,
 'leaving boss encounters releases decoded monster textures from GPU memory');
check(!n.scene.anims.exists('boss-monster-ancient_ent:idle')&&!n.scene.anims.exists('boss-monster-spore_mushroom:attack'),
 'released monster sheets also discard Phaser animation definitions');
console.log('phaser-loader-lifecycle: '+checks+' checks passed');
