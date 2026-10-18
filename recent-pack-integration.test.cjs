/* Real timeline/native scene integration with synthetic packets and in-memory textures only. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let checks=0;const check=(ok,message)=>{assert(ok,message);checks++;};
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const requests=[];
class TestImage{constructor(){this.complete=false;this.naturalWidth=0;}set src(value){this.url=value;requests.push(value);this.complete=true;this.naturalWidth=1024;this.naturalHeight=512;this.onload?.();}}
const ctx={console,Image:TestImage,performance:{now:()=>0},document:{hidden:false,getElementById:()=>null,querySelector:()=>null},localStorage:{setItem(){throw Error('Production saves are forbidden in this test');}},fetch(){throw Error('Network is forbidden in this test');},Phaser:{BlendModes:{NORMAL:0,ADD:1},Scene:class{constructor(name){this.sceneName=name;}}},IdleEngine:{jobs:{raphael:{family:'원거리'},priest_sd:{family:'원거리'},sword_saint:{family:'근접'}},stats:()=>({hp:1000,attack:100}),title:h=>h.job}};
ctx.globalThis=ctx;vm.createContext(ctx);
for(const name of ['high-priest-data.js','rpg-character-data.js','recent-character-data.js','character-power-policy.js','game-data.js','journey.js','combat-motion.js','combat-feedback.js','phaser-assets.js','raphael-data.js','raphael-assets.js','raphael-motion.js','sd-character-data.js','sd-character-assets.js','sd-character-motion.js','recent-character-runtime.js','phaser-timeline.js','phaser-battle.js','character-sprites.js'])vm.runInContext(read(name),ctx,{filename:name});
ctx.IdleEngine.jobs=ctx.GameData.jobs;
const R=ctx.RecentCharacterPack;
check(!!R,'unified recent-character manager is loaded');
check(typeof ctx.IdleSaviorBattleScene.prototype.ensureRecentAssets==='function','native scene has class-local loader');
check(typeof ctx.IdleSaviorBattleScene.prototype.recentLayers==='function','native scene has synchronized recent layers');
check(requests.length===0,'provider registration does not request portrait images');
check(!ctx.PhaserBattleAssets.atlases.some(a=>/^(raphael-|sd-)/.test(a.texture)),'recent sheets are excluded from initial global preload');
const html=read('game-v2.html'),scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);
for(const list of [['raphael-data.js','raphael-assets.js','raphael-motion.js','recent-character-runtime.js','phaser-timeline.js','phaser-battle.js'],['sd-character-data.js','sd-character-assets.js','sd-character-motion.js','recent-character-runtime.js']])for(let i=0;i<list.length;i++){check(scripts.indexOf(list[i])>=0,'live HTML loads '+list[i]);if(i)check(scripts.indexOf(list[i])>scripts.indexOf(list[i-1]),'live HTML dependency order '+list[i]);}

function nativeScene(autoComplete=true){
 const scene=new ctx.IdleSaviorBattleScene(),loaded=new Set(),queued=[],callbacks=new Map(),animations=new Map(),sprites=[];
 const sprite=(texture='__WHITE',frame='0')=>{
  const s={texture:{key:texture},frame:{name:String(frame)},visible:true,alpha:1,depth:10,scaleX:1,scaleY:1,x:0,y:0,flipX:false};
  s.setTexture=(key,f='0')=>{s.texture={key};s.frame={name:String(f)};return s;};s.setOrigin=(x,y=x)=>{s.originX=x;s.originY=y;return s;};s.setScale=(x,y=x)=>{s.scaleX=x;s.scaleY=y;return s;};s.setPosition=(x,y)=>{s.x=x;s.y=y;return s;};s.setDepth=n=>{s.depth=n;return s;};s.setVisible=v=>{s.visible=v;return s;};s.setFlipX=v=>{s.flipX=v;return s;};s.setAlpha=v=>{s.alpha=v;return s;};s.setRotation=v=>{s.rotation=v;return s;};s.setBlendMode=v=>{s.blendMode=v;return s;};s.play=()=>s;s.destroy=()=>{s.destroyed=true;};
  s.setTint=value=>{s.tint=value;return s;};s.anims={pause(){},setCurrentFrame(f){s.setTexture(f.key,f.frame);}};return s;
 };
 scene.textures={exists:key=>loaded.has(key),get:key=>({has:frame=>loaded.has(key)&&/^[0-9]+$/.test(String(frame))})};
 scene.anims={exists:key=>animations.has(key),get:key=>animations.get(key),create:config=>{animations.set(config.key,{frames:config.frames});return config;}};
 scene.add={sprite:(...args)=>{const s=sprite(args[2],args[3]);s.setPosition(args[0],args[1]);sprites.push(s);return s;}};
 let loading=false;
 const complete=(failed=new Set())=>{loading=false;queued.forEach(m=>{if(!failed.has(m.key))loaded.add(m.key);});const handlers=callbacks.get('complete')||[];callbacks.delete('complete');for(const callback of handlers)callback();};
 scene.load={isLoading:()=>loading,atlas:(key,png,json)=>{queued.push({key,png,json});return scene.load;},once:(event,callback)=>{const handlers=callbacks.get(event)||[];handlers.push(callback);callbacks.set(event,handlers);return scene.load;},on:()=>scene.load,start:()=>{loading=true;if(autoComplete)complete();return scene.load;}};
 return {scene,loaded,queued,sprites,sprite,complete};
}
const cases=[
 {job:'raphael',key:'raphael',origin:[.5,.875],clips:[['attack',5],['skill_heal',6],['ultimate_seraph',10]],returnState:'combat_idle'},
 {job:'priest_sd',key:'sd:priest',origin:[110/256,232/256],clips:[['attack',6],['skill_grace_heal',6],['ultimate_divine_dawn',11]],returnState:'idle'},
 {job:'sword_saint',key:'sd:swordsaint',origin:[110/256,232/256],clips:[['attack',6],['skill_clear_mind',6],['ultimate_sky_sunder',10]],returnState:'idle'}
];
for(const info of cases){
 const h={id:1,job:info.job,tier:10,level:80};
 check(R.owns(info.job),'manager owns '+info.job);const motion=R.provider(h).motion,def=R.resource(h);check(!!def&&!!motion,'manager resolves '+info.job+' presentation');check(ctx.PhaserBattleAssets.heroKey(h)===info.key,'live hero lookup resolves '+info.job);
 const n=nativeScene();n.scene.ensureRecentAssets([h]);check(n.queued.length>0,'active '+info.job+' assets requested');check(n.queued.every(a=>a.key.startsWith(info.job==='raphael'?'raphael-':info.key.replace(':','-')+'-')),'loader excludes other classes for '+info.job);const count=n.queued.length;n.scene.ensureRecentAssets([h]);check(n.queued.length===count,'loaded '+info.job+' assets are not requeued');
 for(const [name,impactFrame] of info.clips){
  n.scene.ensureRecentAssets([h],[{animation:{state:name}}]);check(n.loaded.has(def.actions[name][0].texture),'current action is loaded even before skill unlock '+info.job+'/'+name);
  const healing=/heal|clear_mind/.test(name),ultimate=name.startsWith('ultimate'),enemy={id:'green_slime',kind:'slime',key:'slime-1',hp:healing?1000:900,max:1000,hpBefore:1000,hpAfterOpening:1000,wasAlive:true};
  const battle={enemies:[enemy],partyHp:[healing?600:500],partyShield:[0],name:'synthetic encounter',stage:1};
  const state={heroes:[h],party:[1],stage:1,paused:false,battle};
  const skill=name==='attack'?null:{animation:name,name,ultimate,healing:healing?1:0,heals:healing?[{id:1,amount:100}]:[]};
  const packet={sequence:1,enemy:{...battle,stage:1},attacks:[{id:1,job:info.job,damage:healing?0:100,element:'holy',impacts:healing?[]:[{id:enemy.key,damage:100}],skill}],target:1,incoming:0,retaliation:0,enemyAttackers:[],partyIds:[1],partyHpBefore:[500],partyHpAfterOpening:[500],partyHpAfterAttacks:[healing?600:500],partyHpAfter:[healing?600:500],partyShieldBefore:[0],partyShieldAfterOpening:[0],partyShieldAfterAttacks:[0],partyShieldAfter:[0],itemEffects:[]};
  const before=JSON.stringify(packet),model=new ctx.PhaserTimeline.Timeline();check(model.enqueue(packet),'timeline accepts '+info.job+'/'+name);check(!model.enqueue(packet),'sequence is deduplicated '+info.job+'/'+name);let shot=model.update(state,0),heroSignals=0;
  const to=ms=>{while(model.clock<ms){shot=model.update(state,Math.min(100,ms-model.clock));heroSignals+=shot.signals.filter(s=>s.kind==='hero').length;}return shot;};
  const hit=model.current.start+.48*model.current.duration;to(hit-.01);check(shot.heroPoses[0].animation.state===name&&shot.heroPoses[0].animation.frame===impactFrame-1,'authored pose before impact '+info.job+'/'+name);check(shot.partyHp[0]===500,'HP stays before authoritative phase '+info.job+'/'+name);check(ctx.CombatFeedback.enemyHealth(enemy,shot.p,shot.event)===1000,'enemy HP stays before impact '+info.job+'/'+name);
  to(hit);const pose=shot.heroPoses[0].animation;check(pose.state===name&&pose.frame===impactFrame,'native timeline uses authored impact '+info.job+'/'+name);check(shot.partyHp[0]===(healing?600:500),'healing follows packet at one impact '+info.job+'/'+name);check(ctx.CombatFeedback.enemyHealth(enemy,shot.p,shot.event)===(healing?1000:900),'damage follows packet at one impact '+info.job+'/'+name);check(heroSignals===1,'single hero signal '+info.job+'/'+name);
  const a={key:'h:1',hero:true,entity:h,sprite:n.sprite(),frame:impactFrame};n.scene.setPose(a,def,pose,shot.clock);a.sprite.setPosition(120,230).setFlipX(true).setDepth(230);check(a.sprite.texture.key===def.actions[name][impactFrame].texture&&a.sprite.frame.name===String(impactFrame),'native sprite uses exact imported cell '+info.job+'/'+name);check(a.sprite.originX===info.origin[0]&&a.sprite.originY===info.origin[1],'native sprite keeps fixed pivot '+info.job+'/'+name);
  const begin=n.sprites.length;n.scene.recentLayers(a,{animation:pose},null,shot);const layers=n.sprites.slice(begin);check(layers.length===2,'two native effect layers '+info.job+'/'+name);check(layers.every(s=>s.visible&&s.frame.name===String(impactFrame)&&s.originX===a.sprite.originX&&s.originY===a.sprite.originY&&s.scaleX===a.sprite.scaleX&&s.flipX===true&&s.x===120&&s.y===230),'split effects share body frame/transform '+info.job+'/'+name);check(layers.some(s=>s.depth<230)&&layers.some(s=>s.depth>230),'split effects straddle body depth '+info.job+'/'+name);
  a.frame=0;n.scene.recentLayers(a,{animation:{state:'idle'}},null,shot);check(Object.entries(a.recentLayers).every(([layer,s])=>s.visible===!!(def.effects.idle?.[layer]?.[0]&&n.loaded.has(def.effects.idle[layer][0].texture))),'old effect layers follow idle availability '+info.job+'/'+name);
  a.bolt=n.sprite();n.scene.heroProjectile(a,h,shot.heroPoses[0],{...shot,p:.4});check(!a.bolt.visible,'legacy bolt is suppressed for imported projectile '+info.job+'/'+name);
  to(hit+10);check(heroSignals===1,'sampling source events does not add duplicate hits '+info.job+'/'+name);check(JSON.stringify(packet)===before,'presentation preserves source packet '+info.job+'/'+name);
  const end=hit-motion.strike(info.job,name)+motion.duration(info.job,name);to(Math.max(end+.01,model.current.start+model.current.duration+.01));check(shot.heroPoses[0].animation.state===info.returnState,'one-shot return after packet recovery '+info.job+'/'+name);
  state.paused=true;const clock=model.clock,posed=JSON.stringify(shot.heroPoses[0].animation);shot=model.update(state,100);check(model.clock===clock&&JSON.stringify(shot.heroPoses[0].animation)===posed,'pause freezes authored clip '+info.job+'/'+name);state.paused=false;
  model.reset();check(model.recentCharacters?.size===0,'reset clears recent actor memory '+info.job+'/'+name);
 }
 const model=new ctx.PhaserTimeline.Timeline(),state={heroes:[h],party:[1],stage:1,paused:false,battle:{enemies:[],partyHp:[0],partyShield:[0],stage:1}};let shot=model.update(state,0);check(shot.heroPoses[0].animation.state==='death'&&shot.heroPoses[0].animation.frame===0,'real timeline starts death '+info.job);for(let i=0;i<60;i++)shot=model.update(state,100);check(shot.heroPoses[0].animation.state==='death'&&shot.heroPoses[0].animation.frame===11,'real timeline holds death '+info.job);state.battle.partyHp=[500];shot=model.update(state,1);check(shot.heroPoses[0].animation.state==='idle','authoritative revival leaves death '+info.job);
}
// In-flight additions share one loader completion. Unlocked skills and current poses are selective.
for(const info of cases){
 const h={id:1,job:info.job,tier:1,level:1},n=nativeScene(false),def=R.resource(h),ultimate=info.clips[2][0];
 n.scene.ensureRecentAssets([h]);const count=n.queued.length;
 check(n.scene.recentPending.size===count&&count>0,'pending set tracks active class '+info.job);
 check(!n.queued.some(a=>a.key===def.actions[ultimate][0].texture),'locked ultimate stays off initial request '+info.job);
 n.scene.ensureRecentAssets([h]);check(n.queued.length===count,'in-flight assets are not duplicated '+info.job);
 n.scene.ensureRecentAssets([h],[{animation:{state:ultimate}}]);check(n.queued.some(a=>a.key===def.actions[ultimate][0].texture),'current action is added during in-flight loading '+info.job);
 n.complete();check(n.scene.recentPending.size===0&&!n.scene.recentLoading,'completion releases presentation freeze '+info.job);
 h.level=100;n.scene.ensureRecentAssets([h]);n.complete();
 check(ctx.GameData.skills[info.job].spells.every(spell=>n.loaded.has(def.actions[spell.animation][0].texture)),'level unlock adds every playable spell '+info.job);
 const playable=new Set(R.manifestsFor(h).map(file=>file.texture)),unused=R.provider(h).assets.manifestsFor(h).find(file=>!playable.has(file.texture));
 check(!!unused&&!n.queued.some(a=>a.key===unused.texture),'an actual unused showcase sheet stays off loader '+info.job);
}
{
 const h={id:1,job:'raphael',tier:1,level:1},n=nativeScene(false),def=R.resource(h);
 const state={heroes:[h],party:[1],stage:1,paused:false,battle:{stage:1,enemies:[],partyHp:[500],partyShield:[0]}};
 ctx.BattleArt.reset();ctx.BattleArt.draw(state);n.scene.ensureRecentAssets([h]);
 n.scene.tweens={timeScale:1};n.scene.time={timeScale:1};n.scene.cameras={main:{resetFX(){}}};n.scene.render=()=>{};
 n.scene.update(0,100);const frozen=ctx.BattleArt.snapshot();n.scene.update(100,100);
 check(frozen.clock===0&&ctx.BattleArt.snapshot().clock===0,'native update freezes real timeline during asset loading');
 check(n.scene.tweens.timeScale===0&&n.scene.time.timeScale===0&&n.scene.anims.globalTimeScale===0,'pending loader freezes native tween/time/animation clocks');
 const failed=new Set([def.actions.attack[0].texture]);n.complete(failed);n.scene.update(200,100);
 check(ctx.BattleArt.snapshot().clock===100&&n.scene.tweens.timeScale===1,'completed loader resumes timeline even after an unavailable sheet');
 const a={key:'h:1',hero:true,entity:h,sprite:n.sprite()};n.scene.setPose(a,def,{state:'attack',frame:5},100);
 check(a.sprite.texture.key==='fallback-raphael','unavailable body falls back without throwing or hanging');
 ctx.BattleArt.reset();
}
const painted=[];const portraitContext={save(){},restore(){},drawImage(...args){painted.push(args);}};
for(const info of cases){const h={job:info.job,tier:10};check(!!R.provider(h).portrait,'public portrait provider '+info.job);ctx.CharacterSprites.draw(portraitContext,h,100,150,3);check(painted.length===cases.indexOf(info)+1,'live character drawing uses native portrait '+info.job);check(painted.at(-1)[1]===0&&painted.at(-1)[2]===0&&painted.at(-1)[3]===256&&painted.at(-1)[4]===256,'portrait crops first full source cell '+info.job);}
check(requests.length===3,'only three requested active portraits are loaded');
console.log(JSON.stringify({status:'PASS',checks,classes:3,flows:9,networkRequests:0,productionSaveWrites:0,scope:'actual timeline and native scene helpers with in-memory synthetic packets/textures; no browser/GPU test'}));
