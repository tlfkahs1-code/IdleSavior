'use strict';
const assert=require('node:assert/strict');
global.IdleEngine=require('./engine');global.CombatMotion=require('./combat-motion');global.CombatFeedback=require('./combat-feedback');global.JourneyDirector=require('./journey');
const E=global.IdleEngine,M=global.CombatMotion,T=require('./phaser-timeline');
const state=E.fresh(),base=state.heroes[0];state.heroes=['warrior','knight','priest','mage','saint'].map((job,i)=>({...base,id:i+1,job,tier:8,level:100}));state.party=state.heroes.map(h=>h.id);state.paused=false;E.tick(state,0);
const timeline=new T.Timeline(),before=JSON.stringify(state),shot=timeline.update(state,0);
assert.equal(JSON.stringify(state),before,'layout cannot change the save or combat stats');
assert.equal(shot.heroPoses.length,5);assert.equal(new Set(shot.heroPoses.map(q=>q.x)).size,5);
assert(Math.min(...shot.heroPoses.slice(0,2).map(q=>q.x))>Math.max(...shot.heroPoses.slice(2).map(q=>q.x)),'two front slots are closer to enemies than all three rear slots');
for(const q of shot.heroPoses)assert(q.x<350);
for(const q of shot.enemyPoses)assert(q.x>480&&q.x<730);
const onTerrace=points=>{
 for(const [,y]of points)assert(y>=314&&y<=361,'feet remain on the illustrated stone terrace, clear of vegetation and dock');
 assert(Math.max(...points.map(q=>q[1]))-Math.min(...points.map(q=>q[1]))<=22,'front and rear share a shallow strip of the same path');
};
for(const camera of [0,160,768,-100]){
 const homes=M.formation(M.battleParty,camera,T.surface),enemyHomes=M.formation(M.battleEnemies,camera,T.surface);
 onTerrace(homes);onTerrace(enemyHomes);
 assert(Math.min(...homes.slice(0,2).map(q=>q[0]))>Math.max(...homes.slice(2).map(q=>q[0])),'camera travel preserves two enemy-facing slots and three rear slots');
 for(let i=0;i<5;i++){
  const home=homes[i],h={...state.heroes[i],job:'warrior'},event={attacks:[{id:h.id}],target:99},sample=p=>M.hero(h,i,p,event,home,enemyHomes[0],E,false,100,true),hit=sample(.48);
  assert(hit.x-home[0]>34&&hit.x-home[0]<=144,'an out-of-reach melee attack closes more than the old idle hop, with bounded travel');
  assert(hit.x<=enemyHomes[0][0]-32,'the attacking silhouette stops in front of its actual receiver');
  for(const p of [0,.15,.28,.48,.67,.8,1]){const q=sample(p);assert(q.x>=home[0]&&q.x<=home[0]+144);assert.equal(q.y,home[1],'a planted approach retains its ground lane');}
  assert.equal(sample(.28).x,hit.x,'windup and the actual hit share the planted foot');assert.equal(sample(.67).x,hit.x,'strike recovery completes before returning');
  assert.equal(sample(1).x,home[0],'melee returns to the same assigned slot');assert.equal(sample(1).y,home[1]);
  const caster=M.hero({...h,job:'mage'},i,.48,event,home,enemyHomes[0],E,false,100,true);assert.equal(caster.x,home[0],'ranged casting does not drag the rear formation toward enemies');
  for(const focus of [[home[0]+20,home[1]],[home[0]-40,home[1]]])assert.deepEqual(M.heroDestination(home,focus,i,true),home,'already adjacent or rearward receivers cannot make melee retreat');
  const enemy={key:'enemy-'+i,kind:'goblin',hp:100},retaliation={enemyAttackers:[{key:enemy.key}]},enemyHome=enemyHomes[i],enemyPose=p=>M.enemy(enemy,i,p,retaliation,enemyHome,homes[0],false,100,false,true);
  const counter=enemyPose(.82);assert(counter.x<enemyHome[0]&&enemyHome[0]-counter.x<=30,'ordinary enemies use a short grounded counter step');assert.equal(counter.y,enemyHome[1]);
  assert.equal(enemyPose(1).x,enemyHome[0],'enemies restore their own slot after the counter');
 }
 const sharedTarget=enemyHomes[0],frontHits=homes.slice(0,2).map((home,i)=>{
  const hero={...state.heroes[i],job:'warrior'};return M.hero(hero,i,.48,{attacks:[{id:hero.id}]},home,sharedTarget,E,false,100,true);
 });
 assert(frontHits[1].x-frontHits[0].x>=40,'two front melee silhouettes striking the same normal target remain separated');
 assert(frontHits[0].x<frontHits[1].x,'the first front slot remains behind the second during a shared-target strike');
 const [bossX,bossLane]=M.battleBoss,bossY=T.surface.ground(bossX,bossLane,camera);assert(bossX>480&&bossX<730);assert(bossY>=314&&bossY<=361,'single bosses use the same illustrated floor');
}
// Presentation spacing must not move the authoritative damage/reaction phases.
const feedback=global.CombatFeedback,packet={partyHpBefore:[100],partyHpAfterOpening:[95],partyHpAfterAttacks:[95],partyHpAfter:[70]},enemy={hpBefore:80,hpAfterOpening:75,hp:50},saved=JSON.stringify({packet,enemy});
assert.equal(feedback.enemyHealth(enemy,.479,packet),75);assert.equal(feedback.enemyHealth(enemy,.48,packet),50);
assert.equal(feedback.partyHealth(packet,.819,0,0),95);assert.equal(feedback.partyHealth(packet,.82,0,0),70);
assert.equal(JSON.stringify({packet,enemy}),saved,'formation and presentation do not alter server damage or HP records');
assert.equal(JSON.stringify(state),before,'all path and movement samples preserve the source account state');
console.log('PASS: five shallow stone-path slots across camera positions, separate enemy side, short planted-foot attacks and return, ranged stability, boss grounding and unchanged server damage/save data.');
