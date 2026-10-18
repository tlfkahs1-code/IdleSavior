/* Native Phaser display list. Legacy Canvas combat/FX are never invoked here. */
(function(root){
'use strict';
const T=root.PhaserTimeline,F=root.CombatFeedback,E=root.IdleEngine,M=root.CombatMotion,P=M.presentation,model=new T.Timeline();
const actorPalette=root.ActorVisualPalette||{hero:0xe9e5dc,enemy:0xe2dbcf,shadow:0x15211e,hpHero:0x92ad91,hpEnemy:0xb37572};
function actorPresentation(def,hero,entity={}){
 const bounds=def?.idleBounds||{left:-42,right:42,top:hero?-141:-84,bottom:0,width:84,height:hero?141:84};
 const multiplier=hero?1:M.monsterScale(entity,bounds.height,def),unit=hero?P.heroScale:multiplier;
 const width=bounds.width*unit,visibleHeight=bounds.height*unit,shadowWidth=Math.max(18,Math.min(entity.boss?62:44,width*.58));
 return {multiplier,width,height:visibleHeight,top:bounds.top*unit,bottom:bounds.bottom*unit,shadowWidth,shadowHeight:Math.max(3,shadowWidth*.16),floating:hero&&['priest','cleric'].includes(entity.job)};
}
function enemyTint(value){const tint=/^#[0-9a-f]{6}$/i.test(value||'')?parseInt(value.slice(1),16):actorPalette.enemy;let color=0;for(const shift of [16,8,0])color|=Math.round(((actorPalette.enemy>>shift)&255)*.84+((tint>>shift)&255)*.16)<<shift;return color;}
let state=null,game=null,scene=null,lastSubmit=0,wall=0,booted=false;
let effectQuality='high';
const SKILL_SHEET_DURATION=320,SKILL_SHEET_FADE=160;
function compactAmount(n){const value=Math.round(Number(n)||0);for(const [scale,unit]of [[1e12,'조'],[1e8,'억'],[1e4,'만']])if(Math.abs(value)>=scale)return (value/scale).toLocaleString('ko-KR',{maximumFractionDigits:1})+unit;return value.toLocaleString('ko-KR');}
const colors={physical:0xffeccb,holy:0xffe5a3,fire:0xffa54d,cold:0x9deaff,lightning:0xc6adff,poison:0xa4e17c,dark:0xc68aff,arcane:0x9ebaff};
const effectsEnabled=()=>effectQuality!=='off',effectsAnimated=()=>effectQuality==='high'&&!F.reduced;
function skillStyle(attack){const skill=attack.skill||{},job=attack.job;
 const style=job==='grandmaster'?'dragon':['warrior','sword_saint','spellblade'].includes(job)?'slash':job==='mage'?'fire':['fallen','shaman','warlock','necromancer'].includes(job)?'shadow':['priest','high_priest','saint','priest_sd','raphael','paladin','knight'].includes(job)?'holy':attack.element==='lightning'?'lightning':attack.element==='cold'?'cold':attack.element==='fire'?'fire':attack.element==='holy'?'holy':attack.element==='dark'?'shadow':'slash';
 const fallback={dragon:0xffa34c,slash:0x96dbff,fire:0xffa44c,shadow:0xc888ff,holy:0xffdf8c,lightning:0xc3b0ff,cold:0x9deaff}[style];
 return {style,color:/^#[0-9a-f]{6}$/i.test(skill.color)?parseInt(skill.color.slice(1),16):fallback,rank:Math.max(1,Math.min(6,Number(skill.rank||skill.fx)||1)),ultimate:!!skill.ultimate};
}
const authoredSkill=attack=>attack.job==='high_priest'||attack.job==='grandmaster'&&!!root.DragonKnightMotion||!!root.RPGCharacterMotion?.owns(attack.job)||!!root.RecentCharacterPack?.owns(attack.job)&&root.RecentCharacterPack.provider(attack.job)?.assets?.hasAuthoredEffects!==false;
const regionColors=[0x799f85,0x778687,0x9ebbc9,0x977163,0x9994b0,0x7ca9aa];
function mark(shot){const host=typeof document!=='undefined'&&document.getElementById('scene');if(!host||!shot)return;
 host.dataset.engine='phaser';host.dataset.journeyPhase=shot.journey.moving?'travel':'battle';host.dataset.backgroundRegion=String(shot.journey.region);host.dataset.visualStage=String(shot.enemy.stage);
 host.dataset.attackPhase=state?.paused?'paused':shot.journey.moving?'travel':shot.heroPoses.some(q=>q.state==='attack')?'attack':shot.heroPoses.some(q=>q.state==='windup')?'windup':shot.event?'recover':'idle';
 host.dataset.monsterPhase=shot.enemyPoses.some(q=>['attack','skill'].includes(q.state))?'attack':shot.enemyPoses.some(q=>q.state==='walk')?'walk':'idle';host.dataset.activeSkills=shot.event?.attacks.filter(a=>a.skill).map(a=>a.skill.name).join(',')||'';
 host.dataset.packet=String(shot.token||0);host.dataset.progress=shot.p.toFixed(3);
 host.dataset.visualClock=String(Math.round(shot.clock||0));host.dataset.playbackRate=Number(shot.playbackRate??1).toFixed(3);host.dataset.playbackMultiplier=String(shot.speedMultiplier??1);host.dataset.queueLength=String(shot.queue||0);host.dataset.queuedSkillPackets=String(shot.queuedSkillPackets||0);host.dataset.coalescedBasics=String(shot.coalescedBasics||0);host.dataset.skippedVictoryHolds=String(shot.skippedVictoryHolds||0);
 host.dataset.regionTransition=String(shot.journey.regionTransition);host.dataset.travelBanner=shot.journey.banner?.name||'';host.dataset.travelTransition=String(shot.journey.transition);host.dataset.visualDifficulty=shot.enemy.adventure?.difficultyId||'';host.dataset.visualMap=shot.enemy.map||state?.map||'journey';
 const status=document.getElementById('journey-status');if(status)status.textContent=state?.paused?'모험 일시정지':shot.journey.regionTransition?shot.journey.banner.name+' · '+shot.journey.banner.difficultyName+' · 지역 이동 중':shot.journey.moving?(shot.journey.retry?'파티 재정비 · 이전 구간 재도전':'길을 따라 다음 구간으로 이동 중'):shot.enemy.adventure?.bossKind==='region'||!shot.enemy.adventure&&shot.journey.stage%10===0?'지역 보스 전투':'몬스터와 전투 중';
 document.querySelector('.scene')?.classList.toggle('travelling',shot.journey.moving);
}
function pickAction(def,requested){for(const key of [requested,requested==='run'?'walk':null,requested==='heal'||requested==='shield'?'cast':null,requested==='cast'||requested==='ultimate'?'skill':null,requested==='ultimate'?'cast':null,requested==='dodge'?'hurt':null,requested==='cast'||requested==='heal'||requested==='shield'||requested==='ultimate'?'attack':null,'idle'])if(key&&def?.actions[key]?.length)return key;return null;}
if(root.Phaser){
 class BattleScene extends root.Phaser.Scene{
  constructor(){super('IdleSaviorBattle');this.actors=new Map();this.effects=new Set();this.effectTimers=new Map();this.skillHistory=[];this.skillCasts=0;this.skillHits=0;this.levels=new Map();this.missing=[];this.lastToken=0;this.forceFallback=false;this.recentQueued=new Set();this.recentPending=new Set();this.recentSignatures=new Map();this.bossQueued=new Set();this.bossPending=new Set();this.bossFailed=new Set();this.bossLoaded=new Set();this.bossAssetQueue=[];this.bossLoading=false;this.bossLoadScheduled=false;}
  preload(){const A=root.PhaserBattleAssets,host=document.getElementById('scene');this.forceFallback=typeof location!=='undefined'&&new URLSearchParams(location.search).has('fallback');
   if(host){host.dataset.loading='true';host.dataset.loadMessage='전투 준비 중 · 0%';}
   this.load.on('loaderror',file=>{this.missing.push(file.key);if(file.key?.startsWith('boss-monster-'))this.bossFailed.add(file.key);if(host)host.dataset.loadMessage='리소스 확인 중 · 대체 표시 준비';});
   if(!this.forceFallback){root.SupportVFX?.preload(this);root.ShamanPassiveVFX?.preload(this);root.ShamanTargetVFX?.preload(this);}this.load.image('landscape-dawn','assets/backgrounds/dawn-expedition-v2.webp');
   for(const field of root.BattlefieldLayout?.active||[])this.load.image(field.key,field.url);
   if(!this.forceFallback)for(const a of A?.atlases||[])this.load.atlas(a.texture,a.png,a.atlas);
   for(const name of ['forest','ruins','relic','abyss'])this.load.image('landscape-'+name,'assets/backgrounds/'+name+'.png');for(let i=1;i<=6;i++)this.load.atlas('fallen-skill-'+i,'assets/fallen-skills/'+i+'.png','assets/fallen-skills/'+i+'.json');for(let i=1;i<=5;i++)this.load.atlas('saint-skill-'+i,'assets/saint-skills/'+i+'.png','assets/saint-skills/'+i+'.json');for(let i=1;i<=4;i++)this.load.atlas('sorcerer-skill-'+i,'assets/sorcerer-skills/'+i+'.png','assets/sorcerer-skills/'+i+'.json');for(let i=1;i<=4;i++)this.load.atlas('cleric-skill-'+i,'assets/cleric-skills/'+i+'.png','assets/cleric-skills/'+i+'.json');for(let i=1;i<=4;i++)this.load.atlas('knight-skill-'+i,'assets/knight-skills/'+i+'.png','assets/knight-skills/'+i+'.json');for(let i=1;i<=4;i++)this.load.atlas('fighter-skill-'+i,'assets/fighter-skills/'+i+'.png','assets/fighter-skills/'+i+'.json');for(let i=0;i<6;i++)this.load.image('region-'+i,'assets/journey/region-'+i+'.webp');
   const label=this.add.text(380,210,'전투 장면 준비 중…',{fontFamily:'Malgun Gothic, sans-serif',fontSize:'16px',color:'#e9efda'}).setOrigin(.5);
   const progress=p=>{label.setText('전투 장면 준비 중 · '+Math.round(p*100)+'%');if(host)host.dataset.loadMessage='전투 준비 중 · '+Math.round(p*100)+'%';};
   this.load.on('progress',progress);this.load.once('complete',()=>{this.load.off('progress',progress);label.destroy();});
  }
  create(){scene=this;this.cameras.main.setBackgroundColor(0x638576);
   this.shamanTargetVfx=root.ShamanTargetVFX?.create(this,{quality:()=>effectQuality,reduced:()=>F.reduced,scale:()=>P.effectScale,point:(entry,shot)=>this.shamanTargetPoint(entry,shot)});
   this.shamanPassiveVfx=root.ShamanPassiveVFX?.create(this,{quality:()=>effectQuality,reduced:()=>F.reduced,scale:()=>P.effectScale,point:(entry,shot)=>this.shamanPassivePoint(entry,shot)});
   this.supportVfx=root.SupportVFX?.create(this,{quality:()=>effectQuality,reduced:()=>F.reduced,scale:()=>P.effectScale,point:(entry,shot)=>this.supportPoint(entry,shot),canShow:(entry,attack)=>root.SignatureSkillDesign?.profile(attack)?.id!=='priest-scripture'&&!this.shamanPassiveVfx?.handles(entry,attack)});
   this.barrierVfx=root.BarrierMageTargetVfx?.create(this,{quality:()=>effectQuality,scale:id=>this.actors.get('h:'+id)?.sprite?.scaleX||P.heroScale});
   this.recipientVfx=root.RecipientSkillVFX?.create(this,{quality:()=>effectQuality,reduced:()=>F.reduced,scale:()=>P.effectScale,point:(entry,shot)=>this.recipientPoint(entry,shot)});
   this.background=this.add.graphics().setScrollFactor(0).setDepth(-300);
   this.backdrops=[this.add.image(380,215,'__WHITE').setScrollFactor(0).setDepth(-280),this.add.image(380,215,'__WHITE').setScrollFactor(0).setDepth(-279)];
   this.road=this.add.graphics().setDepth(-100);this.foreground=this.add.graphics().setDepth(700);
   const travelFont='SUIT Variable, Malgun Gothic, sans-serif';
   this.travelPlate=this.add.rectangle(380,91,370,106,0x102830,.94).setStrokeStyle(1,0xe1c38e,.72).setScrollFactor(0).setDepth(930).setVisible(false);
   this.travelEyebrow=this.add.text(380,54,'새로운 지역으로',{fontFamily:travelFont,fontSize:'10px',color:'#d8c5a0',letterSpacing:2}).setOrigin(.5).setScrollFactor(0).setDepth(931).setVisible(false);
   this.travelName=this.add.text(380,82,'',{fontFamily:travelFont,fontSize:'25px',fontStyle:'bold',color:'#fff1d4'}).setOrigin(.5).setScrollFactor(0).setDepth(931).setVisible(false);
   this.travelDetails=this.add.text(380,116,'',{fontFamily:travelFont,fontSize:'12px',color:'#bbd4d8'}).setOrigin(.5).setScrollFactor(0).setDepth(931).setVisible(false);
   this.hint=this.add.text(12,414,'동료를 누르면 정보를 볼 수 있어요',{fontFamily:'Malgun Gothic, sans-serif',fontSize:'10px',color:'#eee6cc',backgroundColor:'#263d3299',padding:{x:6,y:3}}).setScrollFactor(0).setDepth(1000);
   if(document.getElementById('battle-party'))this.hint.setVisible(false);this.createFallbacks();this.registerAnimations();for(let i=1;i<=6;i++)if(this.textures.exists('fallen-skill-'+i))this.anims.create({key:'fallen-skill-'+i,frames:Array.from({length:16},(_,n)=>({key:'fallen-skill-'+i,frame:String(n)})),frameRate:50,repeat:0});for(let i=1;i<=5;i++)if(this.textures.exists('saint-skill-'+i))this.anims.create({key:'saint-skill-'+i,frames:Array.from({length:16},(_,n)=>({key:'saint-skill-'+i,frame:String(n)})),frameRate:50,repeat:0});for(let i=1;i<=4;i++)if(this.textures.exists('sorcerer-skill-'+i))this.anims.create({key:'sorcerer-skill-'+i,frames:Array.from({length:16},(_,n)=>({key:'sorcerer-skill-'+i,frame:String(n)})),frameRate:50,repeat:0});for(let i=1;i<=4;i++)if(this.textures.exists('cleric-skill-'+i))this.anims.create({key:'cleric-skill-'+i,frames:Array.from({length:16},(_,n)=>({key:'cleric-skill-'+i,frame:String(n)})),frameRate:50,repeat:0});for(let i=1;i<=4;i++)if(this.textures.exists('knight-skill-'+i))this.anims.create({key:'knight-skill-'+i,frames:Array.from({length:16},(_,n)=>({key:'knight-skill-'+i,frame:String(n)})),frameRate:50,repeat:0});for(let i=1;i<=4;i++)if(this.textures.exists('fighter-skill-'+i))this.anims.create({key:'fighter-skill-'+i,frames:Array.from({length:16},(_,n)=>({key:'fighter-skill-'+i,frame:String(n)})),frameRate:50,repeat:0});
   this.events.once('shutdown',()=>{this.clearEffects();this.shamanTargetVfx?.destroy();this.shamanPassiveVfx?.destroy();this.supportVfx?.destroy();this.recipientVfx?.destroy();this.barrierVfx?.destroy();this.actors.clear();scene=null;});
   this.scale.on('resize',()=>this.cameras.main.setViewport(0,0,760,430));
   const host=document.getElementById('scene');if(host){host.dataset.phaserReady='true';host.dataset.loading='false';host.dataset.loadMessage=this.missing.length?'일부 리소스를 대체 표시 중':'';host.dataset.renderer=this.game.renderer.type===root.Phaser.WEBGL?'WebGL':'Phaser Canvas';host.dataset.nativeObjects='Sprite Animation Tween Camera Graphics Text';}
  }
  createFallbacks(){const g=this.add.graphics();
   for(const [job,j] of Object.entries(E.jobs)){g.clear();g.fillStyle(parseInt(j.color.replace('#',''),16)||0xabc9ab);g.fillRoundedRect(20,43,40,41,9);g.fillStyle(0x354358);g.fillRoundedRect(21,84,15,15,3);g.fillRoundedRect(43,84,15,15,3);g.fillStyle(0xf3d7b5);g.fillCircle(40,27,23);g.fillStyle(0x534b59);g.fillRoundedRect(18,8,44,13,4);g.fillStyle(0x243548);g.fillCircle(32,28,2.5);g.fillCircle(48,28,2.5);g.lineStyle(4,0xe5d8aa);g.lineBetween(69,35,69,94);if(job==='knight'){g.fillStyle(0x9eafbc);g.fillRoundedRect(2,47,21,37,5);g.lineStyle(2,0xf5e1b0);g.strokeRoundedRect(2,47,21,37,5);}g.generateTexture('fallback-'+job,80,100);}
   g.clear();g.fillStyle(0x97bd80);g.fillEllipse(40,46,66,61);g.fillStyle(0xf0e2b2);g.fillCircle(29,39,9);g.fillCircle(51,39,9);g.fillStyle(0x283e42);g.fillCircle(30,39,4);g.fillCircle(52,39,4);g.generateTexture('fallback-enemy',80,80);
   // Neutral NPC marker, not a different character's official professor art.
   g.clear();g.fillStyle(0x243541);g.fillRoundedRect(8,5,64,92,8);g.lineStyle(2,0xd5b16c,.8);g.strokeRoundedRect(8,5,64,92,8);g.fillStyle(0xb3bdc4);g.fillCircle(40,31,12);g.fillRoundedRect(23,47,34,37,12);g.generateTexture('fallback-professor',80,100);g.destroy();
  }
  registerAnimations(){const A=root.PhaserBattleAssets;for(const def of [...Object.values(A?.heroes||{}),...Object.values(A?.monsters||{}),...Object.values(A?.fx||{}),...Object.values(root.BossMonsterArt?.definitions||{})])for(const [action,frames] of Object.entries(def.actions||{})){
   const usable=frames.filter(f=>this.textures.exists(f.texture||def.texture)&&this.textures.get(f.texture||def.texture).has(f.frame));if(!usable.length)continue;
   const key=def.texture+':'+action;if(this.anims.exists(key))continue;
   this.anims.create({key,frames:usable.map(f=>({key:f.texture||def.texture,frame:f.frame,duration:f.duration||100})),frameRate:1000,repeat:['idle','walk','run'].includes(action)?-1:0});
  }}
  ensureRecentAssets(active,poses=[]){if(this.forceFallback||!root.RecentCharacterPack)return;
   let queued=false;
   for(const [i,h]of active.entries()){
    if(!root.RecentCharacterPack.owns(h))continue;
    const action=poses[i]?.animation?.state||'idle',resource=root.RecentCharacterPack.resource(h),signature=h.level+':'+h.tier+':'+(resource?.key||resource?.texture||'')+':'+action;
    if(this.recentSignatures.get(h.job)===signature)continue;
    this.recentSignatures.set(h.job,signature);
    for(const file of root.RecentCharacterPack.manifestsFor(h,[action])){
     if(this.textures.exists(file.texture)||this.recentQueued.has(file.texture))continue;
     this.recentQueued.add(file.texture);this.recentPending.add(file.texture);
     this.load.atlas(file.texture,file.png,file.atlas);queued=true;
    }
   }
   if(queued&&!this.recentLoading){this.recentLoading=true;
    this.load.once('complete',()=>{this.recentLoading=false;this.recentPending.clear();this.registerAnimations();});
    if(!this.load.isLoading())this.load.start();
   }
  }
  ensureBossMonsterAssets(shot){if(this.forceFallback||!root.BossMonsterArt)return;
   const context={enemy:shot.enemy,pack:shot.pack},defs=root.BossMonsterArt.list(context);
   for(const def of defs){if(this.textures.exists(def.texture)||this.bossQueued.has(def.texture)||this.bossFailed.has(def.texture))continue;
    this.bossQueued.add(def.texture);this.bossAssetQueue.push({texture:def.texture,png:def.png,atlas:def.atlas});
   }
   if(this.bossAssetQueue.length)this.startBossMonsterBatch();
  }
  startBossMonsterBatch(){if(!this.bossAssetQueue.length||this.bossLoading)return;
   if(this.load.isLoading()){
    if(!this.bossLoadScheduled){this.bossLoadScheduled=true;this.load.once('complete',()=>{this.bossLoadScheduled=false;this.startBossMonsterBatch();});}
    return;
   }
   const batch=this.bossAssetQueue.splice(0).filter(file=>!this.textures.exists(file.texture));if(!batch.length)return;
   this.bossLoading=true;for(const file of batch){this.bossPending.add(file.texture);this.load.atlas(file.texture,file.png,file.atlas);}
   this.load.once('complete',()=>{this.bossLoading=false;for(const file of batch){this.bossPending.delete(file.texture);if(this.textures.exists(file.texture))this.bossLoaded.add(file.texture);}this.registerAnimations();this.startBossMonsterBatch();});
   this.load.start();
  }
  bossArtStatus(shot,host){if(!host||!root.BossMonsterArt)return;
   const context={enemy:shot.enemy,pack:shot.pack},defs=root.BossMonsterArt.list(context),primary=shot.pack.find(entity=>entity.boss),bossDef=primary&&root.BossMonsterArt.resolve(primary,context);
   host.dataset.bossArtEncounter=String(root.BossMonsterArt.isBossEncounter(context));
   host.dataset.bossArtwork=bossDef?.id||'';
   host.dataset.bossArtAssets=defs.map(def=>def.id).join(',');
   host.dataset.bossArtReady=String(defs.length>0&&defs.every(def=>this.textures.exists(def.texture)));
   host.dataset.bossArtLoadedCount=String(defs.filter(def=>this.textures.exists(def.texture)).length);
   host.dataset.bossArtCacheCount=String(this.bossLoaded.size);
   host.dataset.bossArtPending=String(defs.some(def=>this.bossPending.has(def.texture)||this.bossAssetQueue.some(file=>file.texture===def.texture)));
   host.dataset.bossArtMissing=defs.filter(def=>this.bossFailed.has(def.texture)).map(def=>def.id).join(',');
  }
  sweepBossMonsterTextures(shot){if(!root.BossMonsterArt)return;
   const context={enemy:shot.enemy,pack:shot.pack},desired=new Set(root.BossMonsterArt.list(context).map(def=>def.texture)),used=new Set([...this.actors.values()].map(actor=>actor.sprite?.texture?.key).filter(key=>key?.startsWith('boss-monster-')));
   for(const texture of [...this.bossLoaded]){if(desired.has(texture)||used.has(texture))continue;
    const def=Object.values(root.BossMonsterArt.definitions).find(value=>value.texture===texture);
    for(const action of Object.keys(def?.actions||{}))this.anims.remove?.(texture+':'+action);
    this.textures.remove?.(texture);this.bossLoaded.delete(texture);this.bossQueued.delete(texture);
   }
  }
  recentLayers(a,q,host,shot){const def=root.RecentCharacterPack.resource(a.entity),name=q.animation.state;
   a.recentLayers??={};
   for(const layer of ['back','front']){
    let sprite=a.recentLayers[layer];const frames=def?.effects?.[name]?.[layer],assets=root.RecentCharacterPack.provider(a.entity)?.assets,f=assets?.effectFrame?assets.effectFrame(a.entity,name,layer,q.animation.elapsed||0,q.animation):frames?.[a.frame];
    if(!effectsEnabled()||!f||!this.textures.exists(f.texture)){sprite?.setVisible(false);continue;}
    if(!sprite)sprite=a.recentLayers[layer]=this.add.sprite(a.sprite.x,a.sprite.y,f.texture,f.frame);
    sprite.setTexture(f.texture,f.frame).setVisible(true).setOrigin(...f.origin).setScale(a.sprite.scaleX*(f.scale||1)).setPosition(a.sprite.x,a.sprite.y).setFlipX(a.sprite.flipX).setAlpha(a.sprite.alpha).setDepth(a.sprite.depth+(layer==='front'?.2:-.2));
   }
   if(host)host.dataset[a.entity.job+'Motion']=JSON.stringify({action:name,frame:a.frame,phase:shot.p,judged:shot.p>=.48,layers:Object.entries(a.recentLayers).map(([layer,s])=>({layer,visible:s.visible,texture:s.texture.key,frame:s.frame.name,origin:[s.originX,s.originY],scale:s.scaleX,x:s.x,y:s.y}))});
  }
  saintsCompleteLayers(a,q){
   const frames=root.SaintsCompleteAssets?.effects?.[a.entity.job==='fallen'?'fallen_ultimate':'holy_ultimate'];
   if(!effectsEnabled()||q.animation.state!=='special_skill'||!frames?.length){a.saintsCompleteLayer?.setVisible(false);return;}
   const index=root.SaintsCompleteArt.sample(frames,q.animation.elapsed||0,false),frame=frames[index];
   if(!this.textures.exists(frame.texture)){a.saintsCompleteLayer?.setVisible(false);return;}
   if(!a.saintsCompleteLayer)a.saintsCompleteLayer=this.add.sprite(a.sprite.x,a.sprite.y,frame.texture,frame.frame);
   a.saintsCompleteLayer.setTexture(frame.texture,frame.frame).setVisible(true).setOrigin(...frame.origin).setScale(a.sprite.scaleX).setPosition(a.sprite.x,a.sprite.y).setFlipX(a.sprite.flipX).setAlpha(a.sprite.alpha).setDepth(a.sprite.depth-.2);
  }
  actor(key,hero,entity){let a=this.actors.get(key);if(a)return a;
   const shadow=this.add.ellipse(0,0,40,9,actorPalette.shadow,.19),contactShadow=this.add.ellipse(0,0,30,5,actorPalette.shadow,.28);
   const sprite=this.add.sprite(0,0,hero?'fallback-'+entity.job:'fallback-enemy').setOrigin(.5,1);
   const barWidth=hero?60:58,bars=this.add.container(0,0),bg=this.add.rectangle(-barWidth/2-1,-1,barWidth+2,6,0x182221).setOrigin(0).setStrokeStyle(1,0x9b927b,.45),trail=this.add.rectangle(-barWidth/2,0,barWidth,4,0xbca18a).setOrigin(0),hp=this.add.rectangle(-barWidth/2,0,barWidth,4,hero?actorPalette.hpHero:actorPalette.hpEnemy).setOrigin(0),shield=this.add.rectangle(-barWidth/2,6,barWidth,2,0x91b7bc).setOrigin(0);bars.add([bg,trail,hp,shield]);
   const plate=this.add.rectangle(0,0,100,19,0x101b29,.68).setStrokeStyle(1,0xcbb174,.45);
   const label=this.add.text(0,0,hero?E.title(entity):entity.boss?'BOSS':entity.elite?'정예':'',{fontFamily:'Malgun Gothic, sans-serif',fontSize:'9px',color:'#fff0c8',stroke:'#111b29',strokeThickness:2}).setOrigin(.5,1);
   a={key,shadow,contactShadow,sprite,bars,hp,trail,shield,label,plate,barWidth,hero,ratio:1,position:{x:0,y:0},hitOffset:{x:0,y:0},motionKey:'',motion:null,barTween:null};this.actors.set(key,a);
   if(hero)sprite.setInteractive({useHandCursor:true}).on('pointerdown',pointer=>{const canvas=this.sys?.game?.canvas||this.game?.canvas,current=a.entity;if(!current||!canvas||pointer?.event?.target!==canvas||document.querySelector('dialog[open]'))return;const card=document.querySelector('[data-hero="'+current.id+'"][data-inspect]')||document.querySelector('[data-hero="'+current.id+'"]');card?.click();const name=E.title(current),stats=E.stats(current);this.floating(name+' · Lv.'+current.level+' · 공격 '+stats.attack+' / 체력 '+stats.hp,sprite.x,sprite.y-70,0xffe9ad,1600);});
   return a;
  }
  setPose(a,def,pose,time,multiplier){const rank=a.entity?.boss?'boss':a.entity?.elite?'elite':'normal';if(a.definition!==def||a.visualRank!==rank||a.speciesId!==a.entity?.id||!a.presentation){a.definition=def;a.visualRank=rank;a.speciesId=a.entity?.id;a.presentation=actorPresentation(def,a.hero,a.entity);}multiplier??=a.presentation.multiplier;const action=pickAction(def,pose.state),frames=action&&def.actions[action];let loaded=frames?.filter(f=>this.textures.exists(f.texture||def.texture));
   a.visualNameplateHeight=-a.presentation.top+12;this.tintActor(a);
   if(!loaded?.length){a.authoredFlip=false;a.sourceFacing=undefined;a.action=null;a.sprite.setTexture(a.key.startsWith('h:')?'fallback-'+a.entity.job:a.entity.kind==='tutorial_professor'?'fallback-professor':'fallback-enemy').setOrigin(.5,1).setScale(a.hero?P.heroScale:multiplier);a.sprite.setRotation(pose.state==='hurt'?.06:pose.state==='death'?-.2:0);return;}
   const i=Number.isInteger(pose.frame)?Math.max(0,Math.min(frames.length-1,pose.frame)):T.sample(frames,pose.progress??0,!!pose.loop,time),f=frames[i];if(!this.textures.exists(f.texture||def.texture))return;
   const key=def.texture+':'+action,anim=this.anims.get(key);
   if(anim){if(a.animation!==key){a.sprite.play(key);a.sprite.anims.pause();a.animation=key;}a.sprite.anims.setCurrentFrame(anim.frames[Math.min(i,anim.frames.length-1)]);}
   else a.sprite.setTexture(f.texture||def.texture,f.frame);
   a.sprite.setOrigin(...(f.origin||[.5,1])).setScale((f.scale||1)*multiplier*(a.hero?(def.displayScale||1)*P.heroScale:1)).setRotation(0);a.visualNameplateHeight=a.hero&&def.nameplateHeight?def.nameplateHeight*P.heroScale:-a.presentation.top+12;a.frame=i;a.authoredFlip=!!f.authoredFlip;a.sourceFacing=f.sourceFacing;a.action=action;
  }
  move(a,q,camera){const home=q.home||[q.x,q.y],dest=q.destination||home,signature=[...home,...dest].join(',');
   if(signature!==a.motionKey){a.motion?.remove();a.position.x=home[0];a.position.y=home[1];a.motion=this.tweens.add({targets:a.position,x:{from:home[0],to:dest[0]},y:{from:home[1],to:dest[1]},duration:1000,ease:'Linear',paused:true,persist:true});a.motionKey=signature;}
   const managerScale=this.tweens.timeScale;this.tweens.timeScale=1;a.motion.seek(Math.min(999.99,(q.travel||0)*1000),33,false);this.tweens.timeScale=managerScale;
   // seek(0) initializes a paused Tween without applying its first value in Phaser 3.90.
   if(!(q.travel>0)){a.position.x=home[0];a.position.y=home[1];}
   // Native movement Tween samples the same server-packet trajectory; recoil/bob are visual offsets.
   const baseX=home[0]+(dest[0]-home[0])*(q.travel||0),baseY=home[1]+(dest[1]-home[1])*(q.travel||0);
   a.sprite.setPosition(a.position.x+(q.x-baseX)+camera+(a.hitOffset?.x||0),a.position.y+(q.y-baseY)-(q.elevation||0)+(q.bob||0)+(a.hitOffset?.y||0)).setDepth(q.y);
   a.elevation=q.elevation||0;const nameY=q.y-a.elevation-(a.visualNameplateHeight??(Math.min(120,Math.max(48,a.sprite.displayHeight*a.sprite.originY-10))+8));
   const visual=a.presentation||actorPresentation(null,a.hero,a.entity),alpha=q.alpha??1;
   a.shadow.setScale(visual.shadowWidth/40,visual.shadowHeight/9).setPosition(q.x+camera-3,q.y+2).setDepth(q.y-2).setAlpha((q.elevation>0?.12:visual.floating?.14:.23)*alpha);
   a.contactShadow?.setScale(visual.shadowWidth*.66/30,visual.shadowHeight*.48/5).setPosition(q.x+camera,q.y+1).setDepth(q.y-1.5).setAlpha((q.elevation>0?0:visual.floating?.07:.31)*alpha);
   a.bars.setPosition(q.x+camera,nameY+4).setDepth(906);a.label.setPosition(q.x+camera,nameY).setDepth(905);a.plate.setPosition(q.x+camera,nameY-7).setSize(Math.max(72,Math.min(138,a.label.width+12)),17).setDepth(904).setAlpha(alpha*.68);
   // The illustration-led field keeps portraits clean; tapping a hero still opens its details.
   const markedEnemy=!a.hero&&(a.entity?.boss||a.entity?.elite||a.entity?.kind==='tutorial_professor');a.label.setVisible(markedEnemy);a.plate.setVisible(markedEnemy);
  }
  health(a,hp,max,shield=0){const ratio=Math.max(0,Math.min(1,hp/Math.max(1,max)));a.hp.width=a.barWidth*ratio;a.hp.setFillStyle(hp>0?(a.hero?actorPalette.hpHero:actorPalette.hpEnemy):0x85685c);a.shield.width=a.barWidth*Math.min(1,shield/Math.max(1,max));
   a.bars.setVisible(hp>0&&(ratio<.999||shield>0||!a.hero&&(a.entity?.boss||a.entity?.elite))).setScale(!a.hero&&a.entity?.boss?.78:.65);
   if(Math.abs(a.ratio-ratio)>.0001){a.barTween?.remove();if(ratio>a.ratio)a.trail.width=a.barWidth*ratio;else a.barTween=this.tweens.add({targets:a.trail,width:a.barWidth*ratio,duration:230,ease:'Sine.Out'});a.ratio=ratio;}
  }
  tintActor(a){const base=a.hero?actorPalette.hero:enemyTint(a.entity?.visualTint),grade=this.fieldJourney&&root.BattleWorld?.actorTreatment?.(this.fieldJourney,a.hero,base);
   if(grade){a.sprite.setTint(grade.topLeft,grade.topRight,grade.bottomLeft,grade.bottomRight);a.fieldTint=[grade.topLeft,grade.topRight,grade.bottomLeft,grade.bottomRight];}else a.sprite.setTint(base);
   const shadow=grade?.shadow??actorPalette.shadow;a.shadow?.setFillStyle(shadow);a.contactShadow?.setFillStyle(shadow);
  }
  bodyPoint(key,q,height=70){return q&&{x:q.x,y:q.y-(q.elevation||0)-(this.actors.get(key)?.presentation?.height||height)*.53};}
  // A soft mask reuses only the approved painting's edge foliage, in front of
  // feet. No new art, filters, network requests or interactive overlay objects.
  fieldAtmosphere(shot,authored,composition){
   const capable=!!composition&&!!this.textures.createCanvas&&!!root.Phaser.Display?.Masks?.BitmapMask&&this.game.renderer.type===root.Phaser.WEBGL;
   const enabled=capable&&authored&&effectsAnimated();
   if(!enabled){this.edgeFoliage?.forEach(image=>image.setVisible(false));this.fieldAir?.setVisible(false);const host=document.getElementById('scene');if(host){host.dataset.fieldLayers='painting shared-light';host.dataset.ambientMotes='0';}return;}
   if(!this.edgeFoliage){
    const key='battle-foreground-feather',texture=this.textures.exists(key)?this.textures.get(key):this.textures.createCanvas(key,760,430);
    const ctx=texture.getContext();ctx.clearRect(0,0,760,430);
    for(let x=0;x<760;x++){const edge=Math.pow(Math.abs(x-380)/380,2),top=386-edge*64,gradient=ctx.createLinearGradient(0,top,0,top+27);gradient.addColorStop(0,'rgba(255,255,255,0)');gradient.addColorStop(1,'rgba(255,255,255,1)');ctx.fillStyle=gradient;ctx.fillRect(x,top,1,430-top);}
    texture.refresh();this.fieldMaskImage=this.make.image({x:0,y:0,key,add:false}).setOrigin(0).setScrollFactor(0);this.fieldMask=new root.Phaser.Display.Masks.BitmapMask(this,this.fieldMaskImage);
    this.edgeFoliage=this.backdrops.map(()=>this.add.image(380,215,'__WHITE').setScrollFactor(0).setDepth(composition.frontDepth).setMask(this.fieldMask));
    this.fieldAir=this.add.graphics().setScrollFactor(0).setDepth(composition.airDepth);
    this.events.once('shutdown',()=>{this.fieldMask.destroy();this.fieldMaskImage.destroy();});
   }
   this.edgeFoliage.forEach((image,i)=>{const base=this.backdrops[i];image.setTexture(base.texture.key).setScale(base.scaleX).setPosition(base.x,base.y).setTint(base.tintTopLeft).setAlpha(base.alpha*.82).setVisible(base.visible);});
   const bucket=Math.floor((shot.clock||0)/55),id=this.fieldTreatmentId+':'+bucket;
   if(id!==this.fieldAirFrame){
    const g=this.fieldAir,clock=(shot.clock||0)*.001,field=root.BattleWorld.fieldTreatment(shot.journey);g.setVisible(true).clear();
    g.fillStyle(field.haze,.018);g.fillTriangle(636,-20,300,332,418,340);g.fillStyle(0xffefd0,.018);g.fillTriangle(670,-20,454,326,544,332);
    for(let i=0;i<composition.motes;i++){const phase=clock*.12+i*2.399,x=42+(i*137)%680+Math.sin(phase)*9,y=174+(i*59)%166+Math.sin(phase*.7+i)*5,alpha=.08+(1+Math.sin(phase+i))*.055;g.fillStyle(i%4?0xffedbe:0xb7e2d5,alpha);g.fillCircle(x,y,i%3? .7:1.15);}
    this.fieldAirFrame=id;
   }else this.fieldAir.setVisible(true);
   const host=document.getElementById('scene');if(host){host.dataset.fieldLayers='painting shared-light foliage motes';host.dataset.ambientMotes=String(composition.motes);}
  }
  world(shot){const framing=root.BattleHubUI?.cameraLayout?.()||{zoom:1,backdropScale:1,backdropY:0};this.cameras.main.setZoom(framing.zoom);const j=shot.journey,camera=j.camera,treatment=root.BattleWorld?.fieldTreatment?.(j),composition=root.BattleWorld?.stageComposition?.(j);this.fieldJourney=j;this.cameras.main.setScroll(camera-(framing.panX||0),0);
   // Fit the complete 2:1 painting with one uniform transform. The old backdrop
   // zoom, procedural road and copied foreground must not cover its real floor.
   const fields=[root.BattlefieldLayout?.resolve({...j,region:j.previousRegion,adventure:null}),root.BattlefieldLayout?.resolve(j)];
   if(fields.every(field=>field&&this.textures.exists(field.key))){
    this.background.clear().fillStyle(0x101b29).fillRect(0,0,760,430);this.road.clear();this.foreground.clear();this.fieldVeil?.clear();this.fieldTreatmentId=null;this.edgeFoliage?.forEach(image=>image.setVisible(false));this.fieldAir?.setVisible(false);
    this.backdrops.forEach((image,i)=>{const field=fields[i],fit=root.BattlefieldLayout.fit(field.width,field.height,framing.zoom);image.setTexture(field.key).setVisible(true).clearTint().setScale(fit.scale).setPosition(fit.x,fit.y).setAlpha(i===0?1:fields[0]===field?0:j.progress);});
    const host=document.getElementById('scene');if(host){host.dataset.landscape=fields[1].id;host.dataset.fieldLayers='painting aligned-feet contact-shadows';host.dataset.ambientMotes='0';host.dataset.fieldComposition=JSON.stringify({fit:'contain',width:760,height:380,heroScale:P.heroScale});}return;
   }
   this.background.clear().fillStyle(regionColors[j.region]).fillRect(0,0,760,430);
   const landscape=region=>j.map==='abyss'?'abyss':j.map==='relic'?'dawn':region===0?'dawn':region===1?'ruins':null;
   let authored=false;
   [j.previousRegion,j.region].forEach((region,i)=>{const name=landscape(region),key=name?'landscape-'+name:'region-'+region,image=this.backdrops[i];if(this.textures.exists(key)){image.setTexture(key).setVisible(true).clearTint();const grade=root.BattleWorld?.fieldTreatment?.({...j,region});if(grade)image.setTint(grade.tint);const src=image.frame.source,scale=Math.max(810/src.width,430/src.height)*(composition?.zoom||1),drift=j.regionTransition?(i?(1-j.progress)*64:-j.progress*64):0;image.setScale(scale*framing.backdropScale/framing.zoom).setPosition((composition?.centerX??405)-(composition?.parallax??camera*.08%45)+drift,(composition?.centerY??215)+framing.backdropY).setAlpha(i===0?1:region===j.previousRegion?1:j.progress);if(name)authored=true;}else image.setVisible(false);});
   if(treatment){
    if(!this.fieldVeil)this.fieldVeil=this.add.graphics().setScrollFactor(0).setDepth(-250);
    if(this.fieldTreatmentId!==treatment.id){
     const veil=this.fieldVeil;veil.clear();
     for(let band=0;band<12;band++){const fade=Math.sin((band+1)/13*Math.PI);veil.fillStyle(treatment.haze,treatment.hazeAlpha*fade).fillRect(0,band*20,760,20);}
     veil.fillStyle(treatment.floor,treatment.floorAlpha*.3).fillEllipse(380,330,810,96);
     veil.fillStyle(treatment.floor,treatment.floorAlpha*.45).fillEllipse(380,330,790,64);
     this.fieldTreatmentId=treatment.id;
    }
   }
   const host=document.getElementById('scene');if(host){host.dataset.landscape=landscape(j.region)||'region-'+j.region;host.dataset.fieldComposition=JSON.stringify(composition||{});}
   const g=this.road;g.clear();this.foreground.clear();
   this.fieldAtmosphere(shot,authored,composition);
   // Provided landscapes already contain the walkable floor. Keep it visible.
   if(authored)return;
   const points=[];for(let x=-20;x<=780;x+=20)points.push({x:x+camera,y:T.surface.ground(x,0,camera)});
   g.fillStyle(0x455a3d,.93);g.fillPoints([...points.map(p=>({x:p.x,y:p.y-49})),...points.slice().reverse().map(p=>({x:p.x,y:430}))],true);
   g.fillStyle(j.region===2?0xa0b7b7:0xa28d6c,.94);g.fillPoints([...points.map(p=>({x:p.x,y:p.y-23})),...points.slice().reverse().map(p=>({x:p.x,y:p.y+61}))],true);

  }
  releaseEffect(object){if(!object)return;this.effectTimers.get(object)?.remove();this.effectTimers.delete(object);this.effects.delete(object);this.tweens.killTweensOf?.(object);object.destroy();}
  clearEffects(){for(const object of [...this.effects])this.releaseEffect(object);this.shamanTargetVfx?.clear();this.shamanPassiveVfx?.clear();this.supportVfx?.clear();this.recipientVfx?.clear();this.signatureCutinToken=null;this.signatureLastCutin=-Infinity;this.hitPause=0;for(const a of this.actors.values()){a.hitTween?.remove();if(a.hitOffset){a.hitOffset.x=0;a.hitOffset.y=0;}}}
  tracked(object,ttl=750){this.effects.add(object);this.effectTimers.set(object,this.time.delayedCall(ttl,()=>this.releaseEffect(object)));const cap=F.reduced?36:effectQuality==='high'?80:48;while(this.effects.size>cap)this.releaseEffect(this.effects.values().next().value);return object;}
  floating(text,x,y,color=0xffe5ba,ttl=700,presentation={}){const label=this.tracked(this.add.text(x,y,String(text),{fontFamily:'Malgun Gothic, sans-serif',fontSize:(presentation.fontSize||12)+'px',fontStyle:'bold',color:'#'+color.toString(16).padStart(6,'0'),stroke:'#26322f',strokeThickness:2}).setOrigin(.5).setDepth(950),ttl);this.tweens.add({targets:label,y:y-(F.reduced?0:presentation.rise??25),alpha:0,duration:ttl,ease:'Sine.Out'});return label;}
  numberFeedback(entries,camera=0){const laid=F.layoutNumbers(entries,{quality:effectQuality,width:760,height:385});for(const entry of laid)this.floating(entry.text,entry.x+camera,entry.y,entry.color,entry.ttl,entry);return laid;}
  directionalHit(source,target,critical,receiver,camera=0){const cue=F.strikeCue(source,target,{critical,quality:effectQuality});if(!cue)return;const g=this.tracked(this.add.graphics().setDepth(890),cue.ttl);g.lineStyle(critical?2:1.4,critical?0xead6ad:0xd7c6aa,cue.alpha);g.lineBetween(cue.start.x+camera,cue.start.y,cue.end.x+camera,cue.end.y);this.tweens.add({targets:g,alpha:0,duration:cue.ttl});if(cue.animated&&receiver?.hitOffset){receiver.hitTween?.remove();receiver.hitOffset.x=cue.recoil.x;receiver.hitOffset.y=cue.recoil.y;receiver.hitTween=this.tweens.add({targets:receiver.hitOffset,x:0,y:0,duration:110,ease:'Sine.Out'});}}
  burst(x,y,element='physical',strong=false){if(!effectsEnabled())return;const color=colors[element]||colors.physical,n=!effectsAnimated()?3:strong?10:6;for(let i=0;i<n;i++){const angle=i*2.399,spark=this.tracked(this.add.rectangle(x,y,strong?8:5,2,color).setRotation(angle).setDepth(900),260);this.tweens.add({targets:spark,x:x+(effectsAnimated()?Math.cos(angle)*28:0),y:y+(effectsAnimated()?Math.sin(angle)*20:0),alpha:0,duration:250,ease:'Cubic.Out'});}}
  ring(x,y,color,size=70){if(!effectsEnabled())return;const ring=this.tracked(this.add.ellipse(x,y,size,size*.37).setStrokeStyle(3,color,.8).setDepth(850),500);this.tweens.add({targets:ring,scaleX:effectsAnimated()?1.5:1,scaleY:effectsAnimated()?1.5:1,alpha:0,duration:480});}
  sheetFX(sheet,row,x,y,size=130){if(!effectsEnabled())return;if(!effectsAnimated()){this.ring(x,y,sheet==='fx-support'?0xa6dfbd:0xffd277,size*.65);return;}const def=root.PhaserBattleAssets?.fx[sheet],frames=def?.actions['row-'+row];if(!frames?.length||!this.textures.exists(frames[0].texture||def.texture)){this.ring(x,y,sheet==='fx-support'?0xa6dfbd:0xffd277,size);return;}
   const ttl=frames.reduce((n,f)=>n+(f.duration||100)+1,0)+65,f=frames[0],s=this.tracked(this.add.sprite(x,y,f.texture||def.texture,f.frame).setOrigin(...(f.origin||[.5,.5])).setScale((f.scale||1)*size*P.effectScale/130).setDepth(820),ttl),key=def.texture+':row-'+row;
   s.setBlendMode(root.Phaser.BlendModes?.ADD??1).setAlpha(.95);
   if(this.anims.exists(key)){s.play(key);s.on('animationupdate',(anim,frame)=>{const i=Math.max(0,frame.index-1),meta=frames[i];if(meta)s.setOrigin(...meta.origin).setScale((meta.scale||1)*size*P.effectScale/130);});}
  }
  travelBanner(shot){const j=shot.journey,banner=j.banner,visible=!!banner&&j.regionTransition&&!F.reduced,alpha=visible?Math.min(1,j.progress/.12,(1-j.progress)/.12):0;
   for(const object of [this.travelPlate,this.travelEyebrow,this.travelName,this.travelDetails])object?.setVisible(visible).setAlpha(alpha);
   if(visible){this.travelEyebrow.setText(j.retry?'파티를 재정비하고 돌아갑니다':'새로운 지역으로');this.travelName.setText(banner.name);this.travelDetails.setText(banner.difficultyName+'  ·  '+banner.round+' / 10 라운드  ·  '+banner.expedition+'차 원정');}
  }
  graphicsFX(x,y,ttl,paint,depth=850){if(!effectsEnabled())return;const g=this.tracked(this.add.graphics().setPosition(x,y).setDepth(depth),ttl+25);g.skillFx=true;g.setBlendMode(root.Phaser.BlendModes?.ADD??1);g.fxProgress=0;paint(g,0,effectsAnimated());if(effectsAnimated())this.tweens.add({targets:g,fxProgress:1,alpha:0,duration:ttl,ease:'Cubic.Out',onUpdate:()=>paint(g,g.fxProgress,true)});else this.tweens.add({targets:g,alpha:0,duration:ttl});return g;}
  noteSkill(attack,phase,shot,targets=[]){const profile=skillStyle(attack);this.skillHistory.push({token:shot.token,id:attack.id,name:attack.skill.name,phase,at:shot.p,style:profile.style,targets});if(this.skillHistory.length>12)this.skillHistory.shift();if(phase==='cast')this.skillCasts++;else this.skillHits++;}
  signatureGeometry(attack,source,shot){
   const local=q=>({x:q.x-source.x,y:q.y-(q.elevation||0)-source.y}),targets=[],allies=[],targetIds=[],allyIds=[];
   for(const hit of attack.impacts||[]){const q=shot.enemyPoses[shot.pack.findIndex(e=>e.key===hit.id)];if(hit.damage>0&&q&&!targetIds.includes(hit.id)){targetIds.push(hit.id);targets.push(local(q));}}
   for(const effect of [...(attack.skill.heals||[]),...(attack.skill.shields||[]),...(attack.skill.buffs||[])]){const q=shot.heroPoses[shot.active.findIndex(h=>h.id===effect.id)];if(q&&!allyIds.includes(effect.id)){allyIds.push(effect.id);allies.push(local(q));}}
   const geometry={source:{x:0,y:0},targets,allies,scale:P.effectScale},sprite=this.actors.get('h:'+attack.id)?.sprite;
   if(attack.job==='grandmaster'&&sprite)geometry.emitter={x:sprite.x-source.x-shot.journey.camera+(417-256)*Math.abs(sprite.scaleX)*(sprite.flipX?-1:1),y:sprite.y-source.y+(337-464)*Math.abs(sprite.scaleY)};
   if(attack.job==='grandmaster'&&sprite)geometry.focus={x:sprite.x-source.x-shot.journey.camera+(312-256)*Math.abs(sprite.scaleX)*(sprite.flipX?-1:1),y:sprite.y-source.y+(235-464)*Math.abs(sprite.scaleY)};
   if(sprite&&['high_priest','fallen'].includes(attack.job)){const hand=attack.job==='high_priest'?[310,327,432]:[413,233,432];geometry.focus={x:sprite.x-source.x-shot.journey.camera+(hand[0]-256)*Math.abs(sprite.scaleX)*(sprite.flipX?-1:1),y:sprite.y-source.y+(hand[1]-hand[2])*Math.abs(sprite.scaleY)};}
   return {geometry,targetIds,allyIds};
  }
  signatureFX(attack,source,shot,phase){
   const design=root.SignatureSkillDesign,profile=design?.profile(attack);if(!profile||!source||!effectsEnabled())return false;
   const points=this.signatureGeometry(attack,source,shot);if(phase==='impact'&&!points.targetIds.length&&!points.allyIds.length)return false;
   const remaining=Math.max(1,(F.heroImpact-shot.p)*shot.event.duration),ttl=phase==='cast'?remaining:profile.id==='dragon-breath'?650:850;
   const feet=[source.y,...points.geometry.targets.map(q=>q.y+source.y),...points.geometry.allies.map(q=>q.y+source.y)],depth=profile.id.startsWith('dragon')?source.y+1:Math.min(...feet)-4;
   const g=this.tracked(this.add.graphics().setPosition(source.x+shot.journey.camera,source.y).setDepth(depth),ttl+35);g.skillFx=true;g.signatureTag=true;g.signatureToken=shot.token;g.setBlendMode(root.Phaser.BlendModes?.ADD??1);g.fxProgress=0;g.signature={token:shot.token,attack,phase,geometry:points.geometry};
   const animated=effectsAnimated(),paint=()=>design.paint(g,profile,phase,g.signature.geometry,g.fxProgress,animated);paint();
   if(animated)this.tweens.add({targets:g,fxProgress:1,duration:ttl,ease:'Linear',onUpdate:paint});else this.tweens.add({targets:g,alpha:0,duration:Math.min(ttl,550)});
   this.signatureHistory=this.signatureHistory||[];this.signatureHistory.push({token:shot.token,heroId:attack.id,id:profile.id,phase,at:shot.p,targets:points.targetIds,allies:points.allyIds});if(this.signatureHistory.length>12)this.signatureHistory.shift();
   if(phase==='cast')this.signatureCutin(attack,shot,profile);return true;
  }
  signatureCutin(attack,shot,profile){
   if(!profile.cutin||!effectsAnimated())return;
   const owner=shot.event.attacks.find(a=>root.SignatureSkillDesign.profile(a)?.cutin);if(owner?.id!==attack.id||this.signatureCutinToken===shot.token||shot.clock-(this.signatureLastCutin??-Infinity)<6000)return;
   this.signatureCutinToken=shot.token;this.signatureLastCutin=shot.clock;this.signatureCutinCount=(this.signatureCutinCount||0)+1;
   const ttl=Math.min(620,Math.max(240,(F.heroImpact-shot.p)*shot.event.duration)),font='SUIT Variable, Malgun Gothic, sans-serif',objects=[
    this.add.rectangle(382,96,272,70,0x13212b,.89).setStrokeStyle(1,profile.color,.55).setScrollFactor(0).setDepth(924),
    this.add.text(332,86,profile.label,{fontFamily:font,fontSize:'15px',fontStyle:'bold',color:'#fff1d4'}).setOrigin(0,.5).setScrollFactor(0).setDepth(926),
    this.add.text(333,108,attack.job==='grandmaster'?'홍염의 용기사':attack.job==='fallen'?'빛을 삼킨 성녀':'천상의 수호자',{fontFamily:font,fontSize:'9px',color:'#cbd4dc'}).setOrigin(0,.5).setScrollFactor(0).setDepth(926)
   ];
   const hero=shot.active.find(h=>h.id===attack.id),A=root.PhaserBattleAssets,def=hero&&A?.heroes[A.heroKey(hero)],frame=def?.actions.idle?.[0],crop=attack.job==='grandmaster'?[208,195,120,130]:attack.job==='fallen'?[166,72,168,178]:[165,133,170,180];
   if(frame&&this.textures.exists(frame.texture||def.texture)){const s=64/crop[3],portrait=this.add.sprite(252-crop[0]*s,64-crop[1]*s,frame.texture||def.texture,frame.frame).setOrigin(0).setScale(s).setScrollFactor(0).setDepth(925);portrait.setCrop?.(...crop);portrait.signaturePortrait=true;objects.push(portrait);}
   for(const object of objects){object.signatureTag=true;object.signatureToken=shot.token;this.tracked(object,ttl+25);object.setAlpha(0);const x=object.x;object.x-=8;this.tweens.add({targets:object,x,alpha:1,duration:120,ease:'Sine.Out'});this.tweens.add({targets:object,alpha:0,duration:150,delay:Math.max(120,ttl-150),ease:'Sine.In'});}
  }
  syncSignatureEffects(shot){
   for(const object of [...this.effects]){if(!object.signatureTag)continue;if(shot.journey.moving||object.signatureToken!==shot.token){this.releaseEffect(object);continue;}const cue=object.signature;if(cue?.phase!=='cast')continue;
    if(cue.token!==shot.token||shot.p>=F.heroImpact){this.releaseEffect(object);continue;}const source=shot.heroPoses[shot.active.findIndex(h=>h.id===cue.attack.id)];if(!source){this.releaseEffect(object);continue;}
    object.setPosition(source.x+shot.journey.camera,source.y);cue.geometry=this.signatureGeometry(cue.attack,source,shot).geometry;
   }
  }
  supportPoint(entry,shot){const enemy=entry.kind==='binding',i=(enemy?shot.pack:shot.active).findIndex(h=>(enemy?h.key:h.id)===entry.id),q=(enemy?shot.enemyPoses:shot.heroPoses)[i];if(!q)return null;const actor=this.actors.get(enemy?'e:'+shot.enemy?.stage+':'+entry.id:'h:'+entry.id),sprite=actor?.sprite,bodyOffset=entry.kind==='shield'?Math.max(24,Math.min(58,sprite?.displayHeight*((sprite?.originY??1)-.5)||38)):0;return {x:q.x+shot.journey.camera,y:q.y-(q.elevation||0)-bodyOffset,depth:q.y+.5,flip:!!sprite?.flipX};}
  recipientPoint(entry,shot){const enemy=entry.kind!=='buff',i=(enemy?shot.pack:shot.active).findIndex(h=>(enemy?h.key:h.id)===entry.id),q=(enemy?shot.enemyPoses:shot.heroPoses)[i];if(!q)return null;return {x:q.x+shot.journey.camera,y:q.y-(q.elevation||0),depth:q.y+.6};}
  shamanTargetPoint(entry,shot){const i=shot.pack.findIndex(enemy=>enemy.key===entry.targetId),q=shot.enemyPoses[i];if(!q)return null;return {x:q.x+shot.journey.camera,y:q.y-(q.elevation||0),depth:q.y+.7};}
  shamanPassivePoint(entry,shot){const enemy=entry.kind==='curse',i=(enemy?shot.pack:shot.active).findIndex(h=>(enemy?h.key:h.id)===entry.targetId),q=(enemy?shot.enemyPoses:shot.heroPoses)[i];if(!q)return null;const actor=this.actors.get(enemy?'e:'+shot.enemy?.stage+':'+entry.targetId:'h:'+entry.targetId),sprite=actor?.sprite;return {x:q.x+shot.journey.camera,y:q.y-(q.elevation||0),depth:q.y+.7,flip:!!sprite?.flipX};}
  supportFX(attack,shot,phase){return this.supportVfx?.emit(attack,shot,phase)||new Set();}
  castSkill(attack,source,shot){if(!source||!effectsEnabled())return;const profile=skillStyle(attack),cam=shot.journey.camera,remaining=Math.max(1,(F.heroImpact-shot.p)*shot.event.duration);this.noteSkill(attack,'cast',shot);this.supportFX(attack,shot,'cast');
   if(this.signatureFX(attack,source,shot,'cast'))return;
   const label=this.floating(attack.skill.name,source.x+cam,source.y-119,profile.color,Math.min(1000,remaining+220));label.skillFx=true;label.setFontSize?.(attack.skill.ultimate?13:11);
   // One floor sigil supplements baked/split packs without redrawing a character.
   const radius=(25+profile.rank*4)*P.effectScale;
   this.graphicsFX(source.x+cam,source.y-3,remaining,(g,t,animated)=>{g.clear();const r=radius*(animated?1+t*.3:1);g.lineStyle(2,profile.color,.55);g.strokeEllipse(0,0,r*2,r*.7);g.lineStyle(1,profile.color,.3);g.strokeEllipse(0,0,r*2.6,r*.95);for(let i=0;i<(animated?6:3);i++){const a=i*Math.PI*2/(animated?6:3)+(animated?t*.6:0);g.lineBetween(Math.cos(a)*r*.75,Math.sin(a)*r*.25,Math.cos(a)*r*1.15,Math.sin(a)*r*.4);}},source.y-1);
  }
  skillImpact(attack,source,shot){if(!effectsEnabled()||shot.p<F.heroImpact)return;const profile=skillStyle(attack),cam=shot.journey.camera,targets=[],shamanTargets=this.shamanTargetVfx?.emit(attack,shot)||new Set(),shamanHandled=this.shamanPassiveVfx?.emit(attack,shot)||new Set(),support=this.supportFX(attack,shot,'impact'),recipient=this.recipientVfx?.emit(attack,shot,{skipStrike:!!root.SignatureSkillDesign?.profile(attack)||shamanTargets.size>0,skipKinds:shamanHandled.size&&[...shamanHandled].some(tag=>tag.startsWith('curse:'))?['curse']:[]})||new Set();for(const tag of shamanHandled)support.add(tag);
   if(this.signatureFX(attack,source,shot,'impact')){const points=this.signatureGeometry(attack,source,shot);this.noteSkill(attack,'impact',shot,[...points.targetIds,...points.allyIds]);return;}
   for(const hit of attack.impacts||[]){if(!(hit.damage>0))continue;const i=shot.pack.findIndex(e=>e.key===hit.id),q=shot.enemyPoses[i];if(!q)continue;targets.push(hit.id);if(!recipient.has('strike:'+hit.id)&&!shamanTargets.has('strike:'+hit.id))this.impactGlyph(q.x+cam,q.y-(q.elevation||0)-38,profile,profile.style);}
   const allyEffects=new Map();for(const heal of attack.skill.heals||[])allyEffects.set(heal.id,heal.revived?'revive':'heal');for(const shield of attack.skill.shields||[])if(!allyEffects.has(shield.id))allyEffects.set(shield.id,'shield');for(const buff of attack.skill.buffs||[])if(!allyEffects.has(buff.id))allyEffects.set(buff.id,'buff');
   for(const [id,kind]of allyEffects){const q=shot.heroPoses[shot.active.findIndex(h=>h.id===id)];if(!q)continue;targets.push(id);const key=(kind==='revive'?'heal':kind)+':'+id;if(support.has(key)||recipient.has(key))continue;this.impactGlyph(q.x+cam,q.y-30,profile,kind);if(!authoredSkill(attack)&&!['priest','knight','saint','fallen'].includes(attack.job))this.sheetFX(kind==='revive'?'fx-impact':'fx-support',kind==='revive'?2:kind==='shield'?1:0,q.x+cam,kind==='shield'?q.y-38:q.y+3,145+profile.rank*8);}
   for(const bind of attack.skill.bindings||[]){const q=shot.enemyPoses[shot.pack.findIndex(e=>e.key===bind.id)];if(q){targets.push(bind.id);if(!support.has('binding:'+bind.id))this.impactGlyph(q.x+cam,q.y-(q.elevation||0)-30,profile,'shadow');}}
   this.noteSkill(attack,'impact',shot,targets);
  }
  impactGlyph(x,y,profile,kind){const {color,rank,ultimate}=profile,r=(29+rank*5+(ultimate?13:0))*P.effectScale,ttl=ultimate?850:640;
   this.graphicsFX(x,y,ttl,(g,t,animated)=>{g.clear();const spread=animated?1+t*.7:1,rr=r*spread,n=animated?8:4;
    g.lineStyle(animated?3:2,color,.8);g.strokeEllipse(0,27,rr*2,rr*.7);
    if(kind==='heal'||kind==='revive'||kind==='buff'){g.lineStyle(3,0xfff5c8,.9);g.lineBetween(-9,0,9,0);g.lineBetween(0,-9,0,9);if(animated){g.lineStyle(2,color,.6);for(let i=-1;i<=1;i++)g.lineBetween(i*rr*.52,25,i*rr*.52,-rr*(.8+t));if(kind==='revive')g.strokeEllipse(0,-rr,rr*1.3,rr*.35);}}
    else if(kind==='shield'){g.lineStyle(3,color,.9);g.beginPath();g.moveTo(0,-rr);g.lineTo(rr*.65,-rr*.55);g.lineTo(rr*.5,rr*.2);g.lineTo(0,rr*.6);g.lineTo(-rr*.5,rr*.2);g.lineTo(-rr*.65,-rr*.55);g.closePath();g.strokePath();g.lineBetween(0,-rr*.7,0,rr*.25);}
    else if(kind==='slash'||kind==='dragon'){g.lineStyle(animated?8:4,color,.42);g.lineBetween(-rr,-rr*.75,rr,rr*.4);g.lineStyle(3,0xfff5d6,.95);g.lineBetween(-rr,-rr*.75,rr,rr*.4);if(animated){g.lineStyle(2,color,.85);g.lineBetween(-rr*.8,rr*.5,rr*.65,-rr);for(let i=0;i<3;i++){g.beginPath();g.arc(0,0,rr*(.7+i*.22),-.8+i*.18,1.8+i*.18);g.strokePath();}}}
    else if(kind==='holy'){g.fillStyle(color,animated?.12:.08);g.fillRect(-rr*.25,-rr*2.5,rr*.5,rr*3.1);g.lineStyle(3,0xfff5d6,.85);g.lineBetween(0,-rr*2.4,0,rr*.4);g.strokeEllipse(0,-rr*1.4,rr*1.25,rr*.3);}
    else if(kind==='shadow'){g.lineStyle(2,color,.7);g.strokeCircle(0,0,rr*.7);g.beginPath();for(let i=0;i<=5;i++){const a=i*Math.PI*.8-.5;const px=Math.cos(a)*rr*.8,py=Math.sin(a)*rr*.8;if(i===0)g.moveTo(px,py);else g.lineTo(px,py);}g.strokePath();}
    else if(kind==='lightning'){g.lineStyle(6,color,.4);g.beginPath();g.moveTo(8,-rr*2);g.lineTo(-12,-rr);g.lineTo(11,-rr*.8);g.lineTo(-5,0);g.lineTo(9,rr*.5);g.strokePath();g.lineStyle(2,0xffffff,.9);g.strokePath();}
    else if(kind==='cold'){g.fillStyle(color,.5);for(let i=-1;i<=1;i++)g.fillTriangle(i*rr*.55-8,20,i*rr*.55+8,20,i*rr*.55,-rr*(i===0?1.3:.8));}
    else{g.fillStyle(color,.3);g.fillCircle(0,0,rr*.55);g.fillStyle(0xfff3a9,.8);for(let i=0;i<n;i++){const a=i*Math.PI*2/n;g.fillTriangle(Math.cos(a)*rr*.35,Math.sin(a)*rr*.35,Math.cos(a+.2)*rr*.65,Math.sin(a+.2)*rr*.65,Math.cos(a)*rr,Math.sin(a)*rr);}}
    if(animated){g.lineStyle(2,color,.8);for(let i=0;i<n;i++){const a=i*2.399;g.lineBetween(Math.cos(a)*rr*.8,Math.sin(a)*rr*.6,Math.cos(a)*(rr+7),Math.sin(a)*(rr+7)*.75);}}
   });
  }
  releaseSkill(attack,source,shot,signal){if(!source||!effectsAnimated()||authoredSkill(attack))return;const heroAt=id=>shot.heroPoses[shot.active.findIndex(h=>h.id===id)],enemyAt=id=>{const q=shot.enemyPoses[shot.pack.findIndex(e=>e.key===id)];return q&&{...q,y:q.y-(q.elevation||0),elevation:0};},skill=attack.skill,cam=shot.journey.camera;
   if(root.SignatureSkillDesign?.profile(attack))return;
   this.skillSheetAge=Math.max(0,(shot.p-signal.at)*shot.event.duration);this.skillHitRemaining=Math.max(1,(F.heroImpact-shot.p)*shot.event.duration);
   const allies=[...new Set([...(skill.heals||[]),...(skill.shields||[])].map(e=>e.id))].map(heroAt).filter(Boolean),targets=(attack.impacts||[]).filter(h=>h.damage>0).map(h=>enemyAt(h.id)).filter(Boolean);
   if(attack.job==='fallen')for(const q of [...allies,...targets])this.fallenSkill(skill,q,cam);
   else if(attack.job==='saint')for(const q of [...allies,...targets])this.saintSkill(skill,q,cam);
   else if(attack.job==='priest')for(const q of allies)this.clericSkill(skill,q,cam);
   else if(attack.job==='mage')for(const q of targets)this.sorcererSkill(skill,source,q,cam);
   else if(attack.job==='warrior')for(const q of targets)this.fighterSkill(skill,source,q,cam);
   else if(attack.job==='knight'&&(targets[0]||allies[0]))this.knightSkill(skill,source,targets[0]||allies[0],cam,shot);
  }
  skillSprite(key,x,y,size,ground=true,travel=null){if(!effectsAnimated()||!this.textures.exists(key))return;const age=this.skillSheetAge||0,index=Math.min(15,Math.floor(age/20)),ttl=Math.max(100,SKILL_SHEET_DURATION+SKILL_SHEET_FADE-age),fx=this.tracked(this.add.sprite(x,y,key,String(index)).setOrigin(.5,ground?1:.5).setDepth(830),ttl);fx.skillFx=true;fx.setScale(size*P.effectScale/fx.width).setBlendMode(root.Phaser.BlendModes?.ADD??1);fx.play(key);const anim=this.anims.get(key);if(anim?.frames[index])fx.anims.setCurrentFrame(anim.frames[index]);this.tweens.add({targets:fx,alpha:0,duration:Math.min(SKILL_SHEET_FADE,ttl),delay:Math.max(0,ttl-SKILL_SHEET_FADE),ease:'Sine.In'});if(travel){const t=Math.min(1,age/160);fx.setPosition(x+(travel.x-x)*t,y+(travel.y-y)*t);this.tweens.add({targets:fx,x:travel.x,y:travel.y,duration:this.skillHitRemaining||160,ease:'Linear'});}return fx;}
  supportFeedback(event,shot){
   const allies=new Map(),bindings=new Map(),numbers=[],compact=n=>n>=1e8?(n/1e8).toFixed(1)+'억':n>=1e4?(n/1e4).toFixed(1)+'만':Math.round(n).toLocaleString('ko-KR');
   for(const attack of event.attacks||[]){const skill=attack.skill;if(!skill)continue;for(const [kind,entries]of [['heal',skill.heals],['shield',skill.shields],['buff',skill.buffs]])for(const e of entries||[]){let a=allies.get(e.id);if(!a){a={heal:0,shield:0,buff:0,revived:false};allies.set(e.id,a);}if(kind==='buff')a.buff=Math.max(a.buff,Number(e.power)||0);else if(kind==='shield')a.shield=Math.max(a.shield,Number(e.amount)||0);else a.heal+=Math.max(0,Number(e.amount)||0);a.revived=a.revived||!!e.revived;}for(const bind of skill.bindings||[])bindings.set(bind.id,Math.max(bindings.get(bind.id)||0,bind.duration));}
   let healed=false;for(const [id,e]of allies){const index=shot.active.findIndex(h=>h.id===id),q=shot.heroPoses[index];if(!q)continue;const lines=[],actualShield=event.partyShieldAfterAttacks?.[(event.partyIds||shot.active.map(h=>h.id)).indexOf(id)];if(e.revived)lines.push('부활');if(e.heal){lines.push('회복 +'+compact(e.heal));healed=true;}if(e.shield)lines.push('보호막 '+compact(Number.isFinite(actualShield)?actualShield:e.shield));if(e.buff)lines.push('공격력 +'+Math.round(e.buff*100)+'%');if(lines.length){numbers.push({text:lines.join('\n'),x:q.x,y:q.y+12,color:e.heal?0xb8cda3:0xb4cbd0,targetId:id});}}
   this.numberFeedback(numbers,shot.journey.camera);if(healed)root.BattleAudio?.play('heal');for(const [id,duration]of bindings){const q=shot.enemyPoses[shot.pack.findIndex(e=>e.key===id)];if(q)this.floating('속박 '+duration+'초',q.x+shot.journey.camera,q.y-(q.elevation||0)-95,0xffdf99);}
  }
  signals(shot){const event=shot.event;if(!event)return;const heroAt=id=>shot.heroPoses[shot.active.findIndex(h=>h.id===id)],enemyAt=id=>shot.enemyPoses[shot.pack.findIndex(e=>e.key===id)],cam=shot.journey.camera;
   const heroBody=id=>this.bodyPoint('h:'+id,heroAt(id),78),enemyBody=id=>this.bodyPoint('e:'+shot.enemy.stage+':'+id,enemyAt(id));
   for(const signal of shot.signals){const at=signal.at;
    if(signal.kind==='skill-cast'){this.castSkill(signal.attack,heroAt(signal.attack.id),shot);continue;}
    if(signal.kind==='skill-release'){this.releaseSkill(signal.attack,heroAt(signal.attack.id),shot,signal);continue;}
    if(signal.kind==='windup'){if(event.attacks?.length)root.BattleAudio?.play('windup');continue;}
    if(['opening','hero','enemy'].includes(signal.kind)){
     const plan=F.impactFeedback(event,at,{quality:effectQuality}),numbers=[];
     for(const hit of plan.hits){const q=enemyAt(hit.targetId),body=enemyBody(hit.targetId),a=this.actors.get('e:'+shot.enemy.stage+':'+hit.targetId);if(!q||!body)continue;numbers.push({text:(hit.critical?'치명 ':'')+compactAmount(hit.damage),x:q.x,y:q.y-(q.elevation||0)-(a?.presentation?.height||70)-12,color:colors[hit.element]||colors.physical,critical:hit.critical,targetId:hit.targetId});this.burst(body.x+cam,body.y,hit.element,hit.critical);for(const id of hit.sourceIds){const source=heroBody(id);if(source)this.directionalHit(source,body,hit.critical,a,cam);}}
     for(const support of plan.supports){const q=heroAt(support.heroId);if(!q)continue;const text=support.kind==='heal'?'회복 +'+compactAmount(support.amount):support.kind==='barrier'?'보호막 +'+compactAmount(support.amount):support.kind==='evade'?'회피':'막기';numbers.push({text,x:q.x,y:q.y+10,color:support.kind==='heal'?0xb8cda3:0xb4cbd0,targetId:support.heroId});}
     const retaliation=plan.retaliation;if(retaliation){const q=heroAt(retaliation.heroId),body=heroBody(retaliation.heroId),a=this.actors.get('h:'+retaliation.heroId);root.BattleAudio?.play(retaliation.evade?'evade':retaliation.blocked?'block':'enemy');if(q&&body&&retaliation.damage>0){numbers.push({text:'−'+compactAmount(retaliation.damage),x:q.x,y:q.y-(a?.presentation?.height||78)-12,color:0xd7b29f,targetId:retaliation.heroId});this.burst(body.x+cam,body.y);for(const id of retaliation.sourceIds){const source=enemyBody(id);if(source)this.directionalHit(source,body,false,a,cam);}}}
     this.numberFeedback(numbers,cam);this.hitPause=Math.max(this.hitPause||0,plan.holdMs);if(plan.shake.duration>0)this.cameras.main.shake(plan.shake.duration,plan.shake.intensity);
    }
    if(signal.kind==='hero'){
     const hits=event.attacks.filter(a=>a.damage>0),strong=hits.find(a=>a.skill)||hits[0];if(strong)root.BattleAudio?.play('hit',{critical:hits.some(a=>a.critical),element:strong.element,skill:!!strong.skill,ultimate:!!strong.skill?.ultimate});
     for(const attack of event.attacks)if(attack.skill)this.skillImpact(attack,heroAt(attack.id),shot);this.supportFeedback(event,shot);
    }
    for(const effect of event.itemEffects||[]){if(F.phase(effect)!==at)continue;const q=heroAt(effect.heroId),target=enemyAt(effect.impacts?.[0]?.id);
     if(q&&effect.kind==='barrier')this.sheetFX('fx-support',1,q.x+cam,q.y-43);if(q&&effect.kind==='heal')this.sheetFX('fx-support',0,q.x+cam,q.y);
     if(target&&effect.impacts?.length){this.sheetFX(effect.element==='holy'?'fx-support':'fx-impact',effect.element==='holy'?2:effect.element==='cold'?1:effect.element==='fire'?0:3,target.x+cam,target.y-(target.elevation||0)-40);if(effect.element==='cold')this.ring(target.x+cam,target.y-(target.elevation||0)-35,0x9bddff,85);if(effect.element==='lightning')this.chain(effect.impacts,shot,cam);if(effect.element==='fire'&&effect.impacts.length>1)this.wave(target.x+cam,target.y-(target.elevation||0)-38);}
    }
    if(signal.kind==='loot'&&event.loot?.length){const rare=event.loot.find(i=>['unique','set','mythic'].includes(i.rarity));if(rare){this.floating('희귀 발견 · '+(rare.name||'장비'),cam+380,100,0xffc46c,1300);this.ring(cam+535,310,0xffbb59,115);root.BattleAudio?.play('loot');}}
   }
  }
  enemyThreat(a,e,q,shot){const color=enemyTint(e.visualTint),level=e.threat||1,marked=e.elite||e.boss,scale=(a.presentation?.height||70)/84;this.tintActor(a);if(!a.threatAura)a.threatAura=this.add.graphics();const g=a.threatAura;
   g.clear().setScale(scale).setPosition(q.x+shot.journey.camera,q.y).setDepth(q.y-1).setAlpha(q.alpha??1);
   // Ground marks identify the enemy side without another outline around its body.
   g.lineStyle(marked?1.6:1,e.boss?0xc29171:e.elite?0xb49a70:0x9b7770,marked?.42:.2);g.strokeEllipse(0,1,e.boss?66:e.elite?54:43,e.boss?18:12);
   if(e.boss){g.lineStyle(1,0xc29171,.24);g.strokeEllipse(0,1,78,23);}
   if(q.state==='windup'){g.lineStyle(2,0xd99a7d,.64);g.strokeEllipse(0,0,78+level*5,25);const target=shot.heroPoses[Math.max(0,shot.active.findIndex(h=>h.id===shot.event?.target))];if(target){g.lineStyle(1,0xd99a7d,.42);g.strokeEllipse((target.x-q.x)/scale,(target.y-q.y)/scale,48,16);}}
   if(marked&&!F.reduced&&effectsAnimated())for(let i=0;i<Math.min(level,3);i++){const t=shot.clock*.001+i*2.4;g.fillStyle(color,.25);g.fillCircle(Math.sin(t)*22,-12-((t*12)%42),1);}
   if(a.bolt)a.bolt.setFillStyle(color);
  }
  divineAuras(shot){for(const h of shot.active){const a=this.actors.get('h:'+h.id);if(!a)continue;const sets=(h.sets||[]).filter(s=>s.count>=2).sort((a,b)=>b.count-a.count),set=sets[0];if(!set){a.divineAura?.setVisible(false);continue;}const data=root.GameData.sets[set.id],count=set.count,color=Phaser.Display.Color.HexStringToColor(data.color).color;if(!a.divineAura)a.divineAura=this.add.graphics();const g=a.divineAura;g.setVisible(true).clear().setScale(P.heroScale).setPosition(a.sprite.x,a.sprite.y).setDepth(a.sprite.depth-1);g.lineStyle(count>=8?3:2,color,count>=6?.65:.35);g.strokeEllipse(0,-5,55+count*4,15+count*2);if(count>=4){g.lineStyle(1,color,.5);g.strokeCircle(0,-52,37+count*2);}if(count>=6){g.lineStyle(2,0xffe5ab,.65);g.strokeCircle(0,-52,46+count*2);}if(count>=8){g.fillStyle(0xffedb5,.9);g.fillTriangle(-12,-115,12,-115,0,-132);}if(!root.CombatFeedback.reduced)for(let i=0;i<Math.min(count,6);i++){const t=shot.clock*1.5+i*Math.PI*2/Math.min(count,6);g.fillStyle(color,.7);g.fillCircle(Math.cos(t)*43,-50+Math.sin(t)*43,2);}}}
  dragonLayers(a,q,host,shot){
   const name=q.animation.state,clip=root.DragonKnightMotion?.clips[name];a.dragonLayers??={};
   for(const layer of ['back','front']){const key='dragon-pack-'+name+'-'+layer;let sprite=a.dragonLayers[layer];
    if(!effectsEnabled()||!clip?.effects[layer]||!this.textures.exists(key)){sprite?.setVisible(false);continue;}
    if(!sprite)sprite=a.dragonLayers[layer]=this.add.sprite(0,0,key,'0');
    sprite.setTexture(key,String(a.frame)).setVisible(true).setOrigin(.5,232/256).setScale(a.sprite.scaleX*2).setPosition(a.sprite.x,a.sprite.y).setFlipX(a.sprite.flipX).setAlpha(a.sprite.alpha).setDepth(a.sprite.depth+(layer==='back'?-.2:.2));
   }
   if(host){host.dataset.dragonState=name;host.dataset.dragonFrame=String(a.frame);host.dataset.dragonLayers=JSON.stringify(Object.entries(a.dragonLayers).map(([layer,s])=>({layer,texture:s.texture.key,frame:s.frame.name,visible:s.visible,flip:s.flipX,origin:[s.originX,s.originY],scale:s.scaleX,x:s.x,y:s.y})));host.dataset.dragonJudgment=JSON.stringify({action:name,frame:a.frame,phase:shot.p,judged:shot.p>=.48});}
  }
  rpgLayers(a,q,host,shot){const job=a.entity.job,name=q.animation.state,clip=root.RPGCharacterMotion.clips(job)[name];a.rpgLayers??={};
   for(const layer of ['back','front']){let sprite=a.rpgLayers[layer];if(!sprite){sprite=this.add.sprite(a.sprite.x,a.sprite.y,'rpg-'+job+'-attack-'+layer,'0');a.rpgLayers[layer]=sprite;}const key='rpg-'+job+'-'+name+'-'+layer,visible=effectsEnabled()&&!!clip?.effects?.[layer]&&this.textures.exists(key);sprite.setVisible(visible);if(visible)sprite.setTexture(key,String(a.frame));sprite.setOrigin(.5,232/256).setScale(a.sprite.scaleX).setPosition(a.sprite.x,a.sprite.y).setFlipX(a.sprite.flipX).setDepth(a.sprite.depth+(layer==='front'?.2:-.2)).setAlpha(a.sprite.alpha);}
   if(host){host.dataset[job+'Motion']=JSON.stringify({action:name,frame:a.frame,phase:shot.p,judged:shot.p>=.48,layers:Object.entries(a.rpgLayers).map(([name,s])=>({name,visible:s.visible,texture:s.texture.key,frame:s.frame.name,flip:s.flipX,x:s.x,y:s.y,scale:s.scaleX}))});}
  }
  dragonSkill(){/* Split authored layers are sampled with their character in dragonLayers(). */}
  fallenSkill(skill,target,cam){const rank=['타락의 구속','어둠의 치유','타락한 날개','저주받은 심판','영원의 제단','흑화한 천벌'].indexOf(skill.name)+1;if(!rank)return;this.skillSprite('fallen-skill-'+rank,target.x+cam,target.y+8,[165,175,190,220,230,265][rank-1]);const host=document.getElementById('scene');if(host)host.dataset.fallenSkill=skill.name;}
  saintSkill(skill,target,cam){const rank=['빛의 치유','천사의 축복','신성한 심판','천국의 문','천상의 강림'].indexOf(skill.name)+1;if(!rank)return;this.skillSprite('saint-skill-'+rank,target.x+cam,target.y+8,[145,180,210,240,265][rank-1]);const host=document.getElementById('scene');if(host)host.dataset.saintSkill=skill.name;}
  sorcererSkill(skill,source,target,cam){const rank=['작은 불꽃','화염구','화염폭풍','유성우'].indexOf(skill.name)+1;if(!rank)return;const projectile=rank<=2;this.skillSprite('sorcerer-skill-'+rank,(projectile?source.x:target.x)+cam,projectile?source.y-45:target.y+8,[110,160,200,235][rank-1],!projectile,projectile?{x:target.x+cam,y:target.y-45}:null);const host=document.getElementById('scene');if(host)host.dataset.sorcererSkill=skill.name;}
  clericSkill(skill,target,cam){const rank=['작은 치유','치유의 빛','성역','새벽의 기적'].indexOf(skill.name)+1;if(!rank)return;this.skillSprite('cleric-skill-'+rank,target.x+cam,target.y+8,[140,165,185,210][rank-1]);const host=document.getElementById('scene');if(host)host.dataset.clericSkill=skill.name;}
  knightSkill(skill,source,target,cam,shot){const rank=['방패 밀치기','수호의 검','왕실의 심판','불멸의 성벽'].indexOf(skill.name)+1;if(!rank)return;const targets=rank===4?shot.heroPoses:[rank===2?source:target];for(const q of targets)this.skillSprite('knight-skill-'+rank,(rank===1?source.x:q.x)+cam,(rank===1?source.y:q.y)+8,rank===4?175:rank===3?205:165,true,rank===1?{x:target.x+cam,y:target.y+8}:null);const host=document.getElementById('scene');if(host)host.dataset.knightSkill=skill.name;}
  fighterSkill(skill,source,target,cam){const rank=['강타','반월참','질풍검무','천공절단'].indexOf(skill.name)+1;if(!rank)return;const projectile=rank===2;this.skillSprite('fighter-skill-'+rank,(projectile?source.x:target.x)+cam,projectile?source.y-45:target.y+8,rank===4?245:rank===3?190:165,!projectile,projectile?{x:target.x+cam,y:target.y-45}:null);const host=document.getElementById('scene');if(host)host.dataset.fighterSkill=skill.name;}

  heroProjectile(a,h,q,shot){const attack=shot.event?.attacks?.find(hit=>hit.id===h.id&&hit.damage>0),targetKey=q.attackTargetId??attack?.impacts?.find(hit=>hit.damage>0&&shot.pack.some(e=>e.key===hit.id))?.id,targetIndex=shot.pack.findIndex(e=>e.key===targetKey),target=targetIndex>=0?shot.enemyPoses[targetIndex]:null;
   const flying=effectsAnimated()&&!root.RecentCharacterPack?.owns(h)&&!root.RPGCharacterMotion?.owns(h.job)&&h.job!=='high_priest'&&attack&&!attack.skill&&target&&!root.CombatMotion.melee(h,E)&&shot.p>=.30&&shot.p<.48&&!shot.journey.moving;
   if(!flying){a.bolt?.setVisible(false);return;}if(!a.bolt)a.bolt=this.add.circle(0,0,4,colors[attack.element]||colors.holy).setDepth(830);
   const source=this.bodyPoint('h:'+h.id,q,78),receiver=this.bodyPoint('e:'+shot.enemy.stage+':'+targetKey,target),t=(shot.p-.30)/.18;a.bolt.setVisible(true).setPosition(source.x+shot.journey.camera+(receiver.x-source.x)*t,source.y+(receiver.y-source.y)*t);
  }
  enemyProjectile(a,e,q,shot){const victimIndex=shot.active.findIndex(h=>h.id===shot.event?.target),victim=victimIndex>=0?shot.heroPoses[victimIndex]:null;
   if(!effectsAnimated()||q.projectile===null||q.projectile===undefined||!victim){a.bolt?.setVisible(false);return;}
   if(!a.bolt)a.bolt=this.add.circle(0,0,e.boss?5:3,colors.fire).setDepth(810);
   const source=this.bodyPoint('e:'+shot.enemy.stage+':'+e.key,q),receiver=this.bodyPoint('h:'+shot.active[victimIndex].id,victim,78),t=q.projectile;a.bolt.setVisible(true).setPosition(source.x+shot.journey.camera+(receiver.x-source.x)*t,source.y+(receiver.y-source.y)*t);
  }
  chain(impacts,shot,cam){if(!effectsEnabled())return;const points=impacts.map(hit=>shot.enemyPoses[shot.pack.findIndex(e=>e.key===hit.id)]).filter(Boolean).map(q=>({...q,y:q.y-(q.elevation||0)}));if(!points.length)return;const g=this.tracked(this.add.graphics().setDepth(850),300);g.lineStyle(3,0xc6b2ff);g.beginPath();points.forEach((q,i)=>{if(!i)g.moveTo(q.x+cam,q.y-45);else{const old=points[i-1];g.lineTo((old.x+q.x)/2+cam,(old.y+q.y)/2-62);g.lineTo(q.x+cam,q.y-45);}});g.strokePath();this.tweens.add({targets:g,alpha:0,duration:280});}
  wave(x,y){if(!effectsEnabled())return;const flame=this.tracked(this.add.ellipse(x,y,70,40,0xffa13a,.3).setStrokeStyle(4,0xffd07b).setDepth(840),520);this.tweens.add({targets:flame,x:x+(effectsAnimated()?100:0),scaleX:effectsAnimated()?2:1,alpha:0,duration:500});}
  levelsFX(shot){for(const h of state.heroes){const old=this.levels.get(h.id);this.levels.set(h.id,{level:h.level,tier:h.tier});if(!old||h.level<=old.level&&h.tier<=old.tier)continue;const q=shot.heroPoses[shot.active.findIndex(a=>a.id===h.id)];if(q){this.sheetFX('fx-growth',h.tier>old.tier?(h.job==='saint'?1:h.job==='fallen'?3:2):0,q.x+shot.journey.camera,q.y-60,155);this.floating(h.tier>old.tier?'승급!':'LEVEL UP',q.x+shot.journey.camera,q.y-135,0xffeaa3,1000);}}
  }
  render(shot){this.ensureRecentAssets(shot.active,shot.heroPoses);this.ensureBossMonsterAssets(shot);this.world(shot);this.travelBanner(shot);const keep=new Set(),A=root.PhaserBattleAssets,host=document.getElementById('scene');this.bossArtStatus(shot,host);
   shot.active.forEach((h,i)=>{const key='h:'+h.id,a=this.actor(key,true,h),q=shot.heroPoses[i],def=A?.heroes[A.heroKey(h)];a.entity=h;keep.add(key);this.setPose(a,def,q.animation,shot.clock);a.sprite.setFlipX(root.CombatMotion.heroFacingFlip(h,shot.journey.moving?shot.journey.retry:q.facing==='left',def?.reverseFacing,a.authoredFlip,a.sourceFacing)).setAlpha(1);this.move(a,q,shot.journey.camera);if(h.job==='grandmaster')this.dragonLayers(a,q,host,shot);if(root.RPGCharacterMotion?.owns(h.job))this.rpgLayers(a,q,host,shot);if(root.RecentCharacterPack?.owns(h))this.recentLayers(a,q,host,shot);if(root.SaintsCompleteArt?.supports(h))this.saintsCompleteLayers(a,q);this.health(a,shot.partyHp[i],E.stats(h).hp,shot.partyShield[i]);this.heroProjectile(a,h,q,shot);a.label.setText('Lv.'+h.level+' '+E.title(h));if(host&&['priest','saint','fallen','mage','high_priest'].includes(h.job)){const prefix=h.job==='priest'?'cleric':h.job==='high_priest'?'highPriest':h.job;host.dataset[prefix+'State']=q.animation.state;host.dataset[prefix+'Frame']=String(a.frame||0);host.dataset[prefix+'Tier']=String(h.tier);if(h.job==='high_priest'){const sk=shot.event?.attacks.find(a=>a.id===h.id)?.skill;host.dataset.highPriestJudgment=JSON.stringify({skill:sk?.name,frame:a.frame,phase:shot.p,hp:shot.partyHp,shield:shot.partyShield,heals:sk?.heals,shields:sk?.shields,buffs:sk?.buffs,bindings:sk?.bindings,judged:shot.p>=.48});}}});
   shot.pack.forEach((e,i)=>{const q=shot.enemyPoses[i];if(F.enemyHealth(e,shot.p,shot.healthEvent||shot.event)<=0&&(!shot.event||!e.wasAlive))return;const key='e:'+shot.enemy.stage+':'+e.key,a=this.actor(key,false,e),route=A?.routes[e.id]||e.kind,context={enemy:shot.enemy,pack:shot.pack},art=root.BossMonsterArt?.resolve(e,context),fallback=A?.monsters[route],def=art&&this.textures.exists(art.texture)?art:(fallback||art);a.entity=e;keep.add(key);this.setPose(a,def,{state:q.state,progress:q.progress,loop:['idle','walk','windup'].includes(q.state)},shot.clock);a.sprite.setFlipX(q.facing==='right').setAlpha(q.alpha??1).setRotation(q.lean||0);this.move(a,q,shot.journey.camera);this.enemyThreat(a,e,q,shot);this.health(a,F.enemyHealth(e,shot.p,shot.healthEvent||shot.event),e.max);a.bars.setAlpha(q.alpha??1);a.label.setAlpha(q.alpha??1);if(q.state==='windup')a.label.setText('강공 준비');else a.label.setText((e.boss?'♜ ':e.elite?'✦ ':'')+(e.name||'몬스터')+(e.bossPhase?' · '+e.bossPhase+'페이즈':''));this.enemyProjectile(a,e,q,shot);});
   for(const [key,a] of this.actors)if(!keep.has(key)){for(const obj of [a.shadow,a.contactShadow,a.sprite,a.bars,a.label,a.plate,a.bolt,a.divineAura,a.threatAura,a.saintsCompleteLayer,...Object.values(a.dragonLayers||{}),...Object.values(a.rpgLayers||{}),...Object.values(a.recentLayers||{})])obj?.destroy();a.motion?.remove();a.barTween?.remove();a.hitTween?.remove();this.actors.delete(key);}this.sweepBossMonsterTextures(shot);
   if(host&&root.BattlefieldLayout&&(!this.layoutMarkedAt||shot.clock-this.layoutMarkedAt>=200)){
    const framing=root.BattleHubUI?.cameraLayout?.()||{zoom:1,panX:0};host.dataset.battlefieldActors=JSON.stringify([...this.actors.values()].map(a=>({id:a.entity.id??a.entity.key,hero:a.hero,job:a.entity.job,boss:!!a.entity.boss,foot:root.BattlefieldLayout.screenPoint(a.shadow.x-shot.journey.camera+3,a.shadow.y-2,framing),height:a.presentation.height*framing.zoom,depth:a.sprite.depth,scale:a.sprite.scaleX,elevation:a.elevation||0,shadowY:a.shadow.y,bodyY:a.sprite.y})));this.layoutMarkedAt=shot.clock;
   }
   this.barrierVfx?.update(shot);if(host)host.dataset.barrierMageVfx=JSON.stringify(this.barrierVfx?.snapshot()||{active:[],history:[]});this.syncSignatureEffects(shot);this.divineAuras(shot);this.signals(shot);this.shamanTargetVfx?.update(shot);this.shamanPassiveVfx?.update(shot);this.supportVfx?.update(shot);this.recipientVfx?.update(shot);this.levelsFX(shot);if(host){host.dataset.nativeSpriteCount=String(this.actors.size);host.dataset.animationCount=String(this.anims.anims.size);host.dataset.missingTextures=String(this.missing.length);host.dataset.effectCount=String(this.effects.size+(this.barrierVfx?.size||0)+(this.shamanTargetVfx?.size||0)+(this.shamanPassiveVfx?.size||0)+(this.supportVfx?.size||0)+(this.recipientVfx?.size||0));host.dataset.shamanTargetVfx=JSON.stringify(this.shamanTargetVfx?.snapshot()||{active:[],history:[]});host.dataset.shamanTargetVfxCount=String(this.shamanTargetVfx?.size||0);host.dataset.shamanPassiveVfx=JSON.stringify(this.shamanPassiveVfx?.snapshot()||{active:[],history:[]});host.dataset.shamanPassiveVfxCount=String(this.shamanPassiveVfx?.size||0);host.dataset.supportVfx=JSON.stringify(this.supportVfx?.snapshot()||{active:[],history:[]});host.dataset.supportVfxCount=String(this.supportVfx?.size||0);host.dataset.recipientVfx=JSON.stringify(this.recipientVfx?.snapshot()||{active:[],history:[]});host.dataset.recipientVfxCount=String(this.recipientVfx?.size||0);host.dataset.effectQuality=effectQuality;host.dataset.skillFxCount=String([...this.effects].filter(f=>f.skillFx).length+(this.shamanTargetVfx?.size||0)+(this.shamanPassiveVfx?.size||0)+(this.supportVfx?.size||0)+(this.recipientVfx?.size||0));host.dataset.skillCastCount=String(this.skillCasts);host.dataset.skillImpactCount=String(this.skillHits);host.dataset.skillFx=JSON.stringify(this.skillHistory);host.dataset.signatureFx=JSON.stringify(this.signatureHistory||[]);host.dataset.signatureCutinCount=String(this.signatureCutinCount||0);host.dataset.signatureActiveIds=[...this.effects].filter(f=>f.signature).map(f=>root.SignatureSkillDesign.profile(f.signature.attack).id+':'+f.signature.phase).join(',');host.dataset.actors=JSON.stringify([...this.actors.values()].map(a=>({key:a.key,texture:a.sprite.texture.key,frame:a.sprite.frame.name,action:a.action,sourceFacing:a.sourceFacing,authoredFlip:a.authoredFlip,flipX:a.sprite.flipX,x:a.sprite.x,y:a.sprite.y,width:a.sprite.displayWidth,height:a.sprite.displayHeight,visible:a.sprite.visible,alpha:a.sprite.alpha,scale:a.sprite.scaleX,origin:[a.sprite.originX,a.sprite.originY],rank:a.hero?'hero':a.entity?.boss?'boss':a.entity?.elite?'elite':'normal',visualBounds:a.presentation,shadow:{x:a.shadow.x,y:a.shadow.y,width:a.presentation?.shadowWidth,height:a.presentation?.shadowHeight}})));}mark(shot);
  }
  update(time,delta){if(!state)return;if(this.lastReduced!==F.reduced){this.lastReduced=F.reduced;this.clearEffects();this.cameras.main.resetFX();}const frozenReason=state.paused?'paused':this.recentPending.size>0||this.bossPending.size>0?'loading-resources':document.hidden?'hidden':performance.now()-lastSubmit>250?'awaiting-visible-frame':'',frozen=!!frozenReason;const hold=frozen||!effectsAnimated()?0:Math.min(this.hitPause||0,Math.max(0,delta));if(!frozen)this.hitPause=Math.max(0,(this.hitPause||0)-hold);const visualDelta=frozen?0:Math.max(0,delta-hold),shot=model.update(frozen?{...state,paused:true}:state,visualDelta),clockScale=frozen?0:delta>0?(shot?.clockDelta??visualDelta)/delta:1;
   this.tweens.timeScale=clockScale;this.time.timeScale=clockScale;this.anims.globalTimeScale=clockScale;if(frozen&&!this.wasFrozen)this.cameras.main.resetFX();this.wasFrozen=frozen;
   const host=document.getElementById('scene');if(host)host.dataset.playbackFrozenReason=frozenReason;if(shot)this.render(shot);
  }
 }
 root.IdleSaviorBattleScene=BattleScene;
}
function boot(){if(booted||!root.Phaser)return;const parent=document.getElementById('scene');if(!parent)return;booted=true;
 game=new root.Phaser.Game({type:root.Phaser.AUTO,parent:'scene',width:760,height:430,resolution:2,backgroundColor:'#638576',scene:[root.IdleSaviorBattleScene],audio:{noAudio:true},render:{antialias:true,roundPixels:false},scale:{mode:root.Phaser.Scale.FIT,autoCenter:root.Phaser.Scale.CENTER_BOTH,width:760,height:430},fps:{target:60,forceSetTimeOut:false},input:{activePointers:2},callbacks:{postBoot:g=>{g.canvas.setAttribute('aria-label','Phaser 실시간 자동 전투');g.canvas.setAttribute('role','img');}}});
}
function draw(next){state=next;const now=typeof performance!=='undefined'?performance.now():0;lastSubmit=now;
 if(root.Phaser){boot();if(game&&scene){const key='IdleSaviorBattle';if(state.paused&&!game.scene.isPaused(key)){const shot=model.update(state,0);if(shot){scene.render(shot);mark(shot);}game.scene.pause(key);}else if(!state.paused&&game.scene.isPaused(key))game.scene.resume(key);mark(model.last);}return;}
 // Node-only DOM harness exercises the same packet timeline, never an alternate Canvas renderer.
 if(typeof window==='undefined'){const shot=model.update(state,Math.max(0,now-wall));wall=now;mark(shot);}
 else{const host=document.getElementById('scene');if(host)host.textContent='Phaser 엔진을 불러오지 못했습니다. vendor/phaser/phaser.min.js 파일을 확인해 주세요.';}
}
function reset(keepJourney=false){model.reset(keepJourney);wall=typeof performance!=='undefined'?performance.now():0;if(scene){scene.clearEffects();scene.travelBanner({journey:{}});scene.cameras.main.resetFX();}}
function configureEffects(options={}){const next=options.quality;if(['high','low','off'].includes(next)&&next!==effectQuality){effectQuality=next;scene?.clearEffects();scene?.cameras.main.resetFX();}return effectQuality;}
root.BattleArt={draw,enqueue:(e,speed)=>model.enqueue(e,speed),reset,configureEffects,setPresentationSpeedMultiplier:value=>model.setSpeedMultiplier(value),get presentationSpeedMultiplier(){return model.speedMultiplier;},presentationSpeedOptions:T.speedMultipliers,displayEnemy:s=>model.displayEnemy(s),snapshot:()=>model.last,get effectQuality(){return effectQuality;},get game(){return game;},get scene(){return scene;},renderer:'Phaser'};
root.PhaserBattle={pickAction,skillStyle,authoredSkill,actorPresentation,enemyTint};
})(globalThis);
