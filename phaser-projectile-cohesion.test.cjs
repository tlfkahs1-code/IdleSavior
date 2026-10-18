/* Native basic-projectile/body feedback alignment. No HTTP, account DB or assets rewritten. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {ctx,fixture,Object2D,F}=require('./phaser-skill-effects.test.cjs');
vm.runInContext(fs.readFileSync('world-scene.js','utf8'),ctx,{filename:'world-scene.js'});
Object.assign(Object2D.prototype,{setTint(...colors){this.tintColors=colors;return this;},setFillStyle(color){this.fillColor=color;return this;}});
let checks=0;const check=(value,message)=>{assert(value,message);checks++;},near=(a,b,message)=>check(Math.abs(a-b)<1e-7,message);
const f=fixture(),scene=f.scene,hero={id:'caster',job:'mage'},ally={id:'defender',job:'warrior'},target={key:'boss',boss:true},other={key:'other'};
const actor=(key,height)=>{const a={sprite:new Object2D('sprite'),shadow:new Object2D('ellipse'),contactShadow:new Object2D('ellipse'),presentation:{height}};scene.actors.set(key,a);return a;};
const caster=actor('h:caster',48),defender=actor('h:defender',42),boss=actor('e:8:boss',78);actor('e:8:other',46);
const shot={enemy:{stage:8},event:{target:'defender',attacks:[{id:'caster',damage:12,element:'arcane',impacts:[{id:'boss',damage:12}]}]},pack:[other,target],active:[hero,ally],heroPoses:[{x:190,y:324,attackTargetId:'boss'},{x:345,y:333}],enemyPoses:[{x:520,y:321},{x:596,y:329}],journey:{camera:160,moving:false},p:.30};
const saved=JSON.stringify(shot),sourceY=324-48*.53,targetY=329-78*.53;
ctx.BattleArt.configureEffects({quality:'high'});F.configure(false);
scene.heroProjectile(caster,hero,shot.heroPoses[0],shot);
near(caster.bolt.x,350,'basic cast starts at the actual caster with one camera offset');near(caster.bolt.y,sourceY,'launch shares the measured body point used by impact feedback');
scene.heroProjectile(caster,hero,shot.heroPoses[0],{...shot,p:.39});near(caster.bolt.x,(190+596)/2+160,'projectile follows the explicit second enemy, not the first pack member');near(caster.bolt.y,(sourceY+targetY)/2,'midflight connects the two actual body heights');
scene.heroProjectile(caster,hero,shot.heroPoses[0],{...shot,p:.48-1e-10});near(caster.bolt.y,targetY,'the last visible sample meets the boss hit-feedback point');
scene.heroProjectile(caster,hero,shot.heroPoses[0],{...shot,p:.48});check(!caster.bolt.visible,'basic bolt ends at the existing authoritative .48 cue');
const enemyPose={...shot.enemyPoses[1],projectile:0};
scene.enemyProjectile(boss,target,enemyPose,shot);near(boss.bolt.x,756,'counter begins at its actual attacking enemy');near(boss.bolt.y,targetY,'counter launch uses measured boss body height');
scene.enemyProjectile(boss,target,{...enemyPose,projectile:1},shot);near(boss.bolt.x,505,'counter targets the actual second party member');near(boss.bolt.y,333-42*.53,'counter ends at the same victim body point as damage and recoil');
scene.enemyProjectile(boss,target,{...enemyPose,projectile:1},{...shot,event:{...shot.event,target:'not-in-party'}});check(!boss.bolt.visible,'missing victim IDs never aim at a guessed first hero');
scene.heroProjectile(caster,hero,{...shot.heroPoses[0],attackTargetId:'missing'},shot);check(!caster.bolt.visible,'missing enemy IDs never aim at a guessed first enemy');
const objectCount=f.objects.length;
for(const mode of ['low','off']){
 ctx.BattleArt.configureEffects({quality:mode});scene.heroProjectile(caster,hero,shot.heroPoses[0],shot);scene.enemyProjectile(boss,target,enemyPose,shot);
 check(!caster.bolt.visible&&!boss.bolt.visible,mode+' suppresses both moving projectile paths');
}
ctx.BattleArt.configureEffects({quality:'high'});F.configure(true);scene.heroProjectile(caster,hero,shot.heroPoses[0],shot);scene.enemyProjectile(boss,target,enemyPose,shot);check(!caster.bolt.visible&&!boss.bolt.visible,'reduced motion suppresses both moving projectile paths');
F.configure(false);scene.heroProjectile(caster,hero,shot.heroPoses[0],shot);scene.enemyProjectile(boss,target,enemyPose,shot);check(caster.bolt.visible&&boss.bolt.visible,'high motion restores existing projectile objects');
for(let n=0;n<1000;n++){scene.heroProjectile(caster,hero,shot.heroPoses[0],shot);scene.enemyProjectile(boss,target,enemyPose,shot);}check(f.objects.length===objectCount,'sustained projectile rendering adds no new transient objects, timers or trails');
check(JSON.stringify(shot)===saved,'native trajectory never changes targets, HP, phases or the input packet');
for(const map of ['journey','abyss'])for(const region of [0,2,3,5])for(const isHero of [true,false]){
 const a=isHero?caster:boss;a.hero=isHero;a.entity=isHero?hero:target;scene.fieldJourney={map,region};
 const before=[a.shadow.x,a.shadow.y,a.shadow.alpha,a.contactShadow.x,a.contactShadow.y,a.contactShadow.alpha];scene.tintActor(a);
 const expected=ctx.BattleWorld.fieldTreatment(scene.fieldJourney).floor;
 check(a.shadow.fillColor===expected&&a.contactShadow.fillColor===expected,'both teams share the current terrain shadow color: '+map+'/'+region);
 check(JSON.stringify(before)===JSON.stringify([a.shadow.x,a.shadow.y,a.shadow.alpha,a.contactShadow.x,a.contactShadow.y,a.contactShadow.alpha]),'relighting preserves foot positions and opacity');
}
scene.fieldJourney=null;scene.tintActor(caster);check(caster.shadow.fillColor===0x15211e&&caster.contactShadow.fillColor===0x15211e,'missing field profile safely restores the existing neutral shadow');
// Sound receives the real strongest skill metadata at the unchanged hero cue.
const sounds=[];ctx.BattleAudio={play:(kind,details)=>sounds.push({kind,details})};
scene.burst=scene.directionalHit=scene.numberFeedback=scene.skillImpact=scene.supportFeedback=()=>{};
const skillShot={...shot,p:.48,event:{...shot.event,enemy:{stage:8,enemies:[other,target]},enemyAttackers:[],itemEffects:[],attacks:[shot.event.attacks[0],{id:'defender',job:'warrior',damage:20,element:'dark',impacts:[{id:'boss',damage:20}],skill:{ultimate:true}}]},signals:[{kind:'hero',at:.48}]};
const skillSaved=JSON.stringify(skillShot);scene.signals(skillShot);const hit=sounds.find(s=>s.kind==='hit');
check(hit.details.element==='dark'&&hit.details.skill&&hit.details.ultimate,'skill and ultimate sound identity follows the actual damaging skill rather than the first basic attack');check(JSON.stringify(skillShot)===skillSaved,'audio metadata does not modify authoritative attack data');
sounds.length=0;scene.signals({...skillShot,event:{...skillShot.event,attacks:[shot.event.attacks[0]]}});const basic=sounds.find(s=>s.kind==='hit');check(!basic.details.skill&&!basic.details.ultimate&&basic.details.element==='arcane','basic attacks retain their actual element and stay distinct from skills');
delete ctx.BattleAudio;scene.clearEffects();F.configure(false);ctx.BattleArt.configureEffects({quality:'high'});
console.log('phaser-projectile-cohesion: '+checks+' native body endpoints, actual receivers, bounded objects, quality/reduced parity, shared terrain shadows and actual skill audio checks passed');
