'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('./engine'),P=require('./monster-profiles'),W=require('./world-progression');
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function state(stage=21){const s=E.fresh(),base=s.heroes[0];s.heroes=Array.from({length:6},(_,i)=>({...copy(base),id:i+1,job:'warrior',level:100,tier:1,xp:0,cooldown:99}));s.party=[1,2,3,4,5];s.paused=false;s.stage=stage;s.map='journey';s.advance=false;W.ensure(s);return s;}
function context(){const ctx={console};vm.createContext(ctx);for(const f of ['monster-profiles.js','battlefield-layout.js','combat-motion.js','phaser-assets.js','hero-visual-sizes.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});return ctx;}

test('25 species have ordered size/strength/XP; goblin and unknown saved monsters retain the 1x baseline',()=>{
 assert.deepEqual(Object.keys(P.profiles).sort(),E.monsters.map(m=>m.id).sort());assert.equal(P.get('goblin'),P.profiles.goblin);
 assert.deepEqual(P.get('goblin'),{size:1,hp:1,damage:1,xp:1,lift:0});assert.equal(P.get('unknown'),P.neutral);
 for(const id of ['stone_golem','yeti','mech_golem']){const q=P.get(id);assert(q.size>1&&q.hp>1&&q.damage>1&&q.xp>1);}
 assert(P.get('green_slime').xp<P.get('goblin').xp);assert(P.get('yeti').xp>P.get('stone_golem').xp);
 assert.equal(P.experience([{id:'yeti'}]),1);assert.equal(P.experience([]),1);
 assert.equal(P.experience(Array(5).fill({experienceWeight:1})),1);
 near(P.experience([{experienceWeight:.8},{experienceWeight:1.6}]),1.2);
 assert.equal(P.get({id:'red_dragon',kind:'tutorial_professor'}),P.neutral);
});

test('ordinary server spawn weights HP/damage/XP once; isolated boss and dungeon combat stay unchanged',()=>{
 const seen=new Set();for(const legacy of [false,true])for(let stage=1;stage<=300;stage++){
  const normal=state(stage);if(legacy)delete normal.adventure;const baseline=copy(normal);E.tick(normal,0);E.tick(baseline,0,null,()=>.99,{encounterOnly:true});
  normal.battle.enemies.forEach((e,i)=>{seen.add(e.id);const old=baseline.battle.enemies[i],p=P.get(e);assert.equal(e.experienceWeight,p.xp);assert(Math.abs(e.hp-old.hp*p.hp)<=1.5,'integer HP rounding stays bounded');near(e.damageScale,old.damageScale*p.damage);assert.equal(old.experienceWeight,1);});
 }
 assert.equal(seen.size,25);
 for(const map of ['abyss','relic']){const a=state(60),b=copy(a);a.map=b.map=map;E.tick(a,0);E.tick(b,0,null,()=>.99,{encounterOnly:true});assert.deepEqual(a.battle,b.battle);assert(a.battle.enemies.every(e=>e.experienceWeight===1));}
});

test('real kill XP uses the mean species share and preserves party/bench, difficulty, map and equipment multipliers',()=>{
 const results={};for(const id of ['green_slime','goblin','stone_golem','yeti']){
  const s=state(1);s.xpMultiplier=1.2;E.tick(s,0);const e=s.battle.enemies[0];s.battle.enemies=Array.from({length:5},(_,i)=>({...e,id,key:id+'-'+i,hp:1,max:1,experienceWeight:P.get(id).xp}));s.battle.hp=s.battle.max=5;s.heroes[0].itemEffects={stats:{experience_bonus:25}};
  E.tick(s,1,null,()=>.99);assert.equal(s.kills,5);const expected=8*W.combat(1,s.adventure.difficulty).xp*1.2*P.get(id).xp;
  near(s.heroes[0].xp,expected*1.25);near(s.heroes[1].xp,expected);near(s.heroes[5].xp,expected*.4);results[id]=s.heroes[1].xp;
 }
 assert(results.green_slime<results.goblin&&results.goblin<results.stone_golem&&results.stone_golem<results.yeti);
 console.log('actual XP for the same round/map/difficulty:',results);
 const isolated=state(1);E.tick(isolated,0,null,()=>.99,{encounterOnly:true});isolated.battle.enemies.forEach(e=>e.hp=1);isolated.battle.hp=5;const result=E.tick(isolated,1,null,()=>.99,{encounterOnly:true});assert.equal(result.outcome,'VICTORY');assert(isolated.heroes.every(h=>h.xp===0));assert.equal(isolated.kills,0);
 const lost=state();E.tick(lost,0);lost.battle.partyHp.fill(0);E.tick(lost,1);assert(lost.heroes.every(h=>h.xp===0));
});

test('measured species sizes preserve aspect, goblin height, flight shadow plane and centered five-enemy slots',()=>{
 const c=context(),M=c.CombatMotion,A=c.PhaserBattleAssets,L=c.BattlefieldLayout;
 for(const e of E.monsters){const d=A.monsters[A.monsterKey(e)],h=M.monsterScale(e,d.idleBounds.height,d)*d.idleBounds.height;near(h,58*P.get(e).size);assert(h>=49&&h<=87.1);
  const before=JSON.stringify(e),pose=M.enemy({...e,key:e.id,hp:100},0,0,null,[634,282],[245,240],false,1500,false,true);assert.equal(pose.y,282);assert.equal(JSON.stringify(e),before);
  if(P.get(e).lift){assert(pose.elevation>20);assert.notEqual(pose.elevation,M.enemy({...e,hp:100},0,0,null,[634,282],[245,240],false,2000).elevation);const dead=M.enemy({...e,hp:0},0,1,null,[634,282],[245,240]);assert.equal(dead.elevation,0);}else assert.equal(pose.elevation,0);
 }
 near(M.monsterScale({id:'goblin'},84)*84,58);near(M.monsterScale({id:'stone_golem'},84)*84,75.4);near(M.monsterScale({id:'yeti'},84)*84,81.2);
 // All species share the authored slots. A floating settings panel is not a
 // reason to shift the monsters or their actual VFX target positions.
 c.IdleEngine=E;c.CombatFeedback=require('./combat-feedback');c.JourneyDirector=require('./journey');c.WorldProgression=W;
 vm.runInContext(fs.readFileSync('phaser-timeline.js','utf8'),c);
 for(const id of ['goblin','stone_golem','yeti','mech_golem','harpy']){const s=state(21);E.tick(s,0);s.battle.enemies=s.battle.enemies.map((e,i)=>({...e,...E.monsters.find(m=>m.id===id),key:id+'-'+i}));const before=JSON.stringify(s),shot=new c.PhaserTimeline.Timeline().update(s,0),d=A.monsters[A.monsterKey({id})],b=d.idleBounds,k=M.monsterScale({id},b.height,d);
  assert.equal(shot.pack.length,5);shot.enemyPoses.forEach((q,i)=>{assert.equal(q.home[0],L.enemies[i][0],'species size does not move the assigned slot');assert(L.screenPoint(q.x+b.right*k,q.y).x<745,'large body remains inside the full canvas');});assert.equal(JSON.stringify(s),before);
 }
});

test('native actor elevation leaves the shadow grounded and raises real impact, status VFX and damage labels',()=>{
 const {fixture,Object2D,ctx}=require('./phaser-skill-effects.test.cjs'),f=fixture(),q={x:552,y:282,elevation:40,bob:0,home:[552,282],destination:[552,282],travel:0};
 Object2D.prototype.setSize=function(){return this;};const obj=()=>new Object2D('test');
 const a={position:{x:552,y:282},motionKey:'552,282,552,282',motion:{seek(){}},sprite:obj(),shadow:obj(),contactShadow:obj(),bars:obj(),label:obj(),plate:obj(),presentation:{height:58,shadowWidth:40,shadowHeight:6},visualNameplateHeight:70,entity:{id:'harpy'}};a.label.width=80;f.scene.actors.set('e:21:harpy-0',a);
 f.scene.move(a,q,0);near(a.sprite.y,242);near(a.shadow.y,284);near(a.contactShadow.y,283);near(a.contactShadow.alpha,0);near(a.label.y,172);near(f.scene.bodyPoint('e:21:harpy-0',q).y,242-58*.53);
 const shot={pack:[{key:'harpy-0'}],active:[],enemy:{stage:21},enemyPoses:[q],heroPoses:[],journey:{camera:0}};
 near(f.scene.shamanTargetPoint({targetId:'harpy-0'},shot).y,242);near(f.scene.recipientPoint({id:'harpy-0',kind:'strike'},shot).y,242);near(f.scene.supportPoint({id:'harpy-0',kind:'binding'},shot).y,242);
 near(ctx.PhaserBattle.actorPresentation({idleBounds:{height:84,width:84,top:-84,bottom:0}},false,{id:'goblin'}).height,46);
});
