/* Real native Scene methods with an inert Phaser object harness; no browser, HTTP or saves. */
'use strict';
const assert=require('node:assert/strict'),{ctx,fixture,stateFor,packetFor,F,E}=require('./phaser-skill-effects.test.cjs');
const originals={impactFeedback:F.impactFeedback,layoutNumbers:F.layoutNumbers,strikeCue:F.strikeCue},calls={plans:[],labels:[],strikes:[]};
F.impactFeedback=(...args)=>{const plan=originals.impactFeedback(...args);calls.plans.push({at:args[1],plan});return plan;};F.layoutNumbers=(...args)=>{const labels=originals.layoutNumbers(...args);if(labels.length)calls.labels.push(labels);return labels;};F.strikeCue=(...args)=>{const cue=originals.strikeCue(...args);calls.strikes.push(cue);return cue;};
try{
 for(const mode of ['high','low','off','reduced']){
  ctx.BattleArt.configureEffects({quality:mode==='reduced'?'high':mode});F.configure(mode==='reduced');calls.plans=[];calls.labels=[];calls.strikes=[];
  const native=fixture(),state=stateFor('warrior'),event=packetFor(state,null),pack=Array.from({length:5},(_,index)=>({...state.battle.enemies[0],key:'receiver-'+index}));event.enemy.enemies=pack;event.attacks[0].damage=50;event.attacks[0].impacts=pack.map(enemy=>({id:enemy.key,damage:10}));const before=JSON.stringify(event),graphics=native.objects.filter(object=>object.type==='graphics').length;
  const shot={token:1,event,enemy:event.enemy,p:.48,active:state.heroes,pack,heroPoses:[{x:320,y:316}],enemyPoses:pack.map(()=>({x:540,y:316})),journey:{camera:0},signals:[{kind:'hero',at:.48,token:1,event}]};native.scene.signals(shot);
  assert.equal(calls.plans[0].at,.48);assert.equal(calls.plans[0].plan.hits.length,5);assert.equal(calls.labels[0].length,5,mode+' native scene keeps all real receivers');assert.equal(new Set(calls.labels[0].map(label=>label.x+':'+label.y)).size,5,mode+' native damage text uses separate lanes');assert.equal(calls.strikes.length,5,'direction cues originate at the actual attacker for every hit receiver');assert.equal(JSON.stringify(event),before,'native feedback leaves packet damage and HP untouched');
  if(mode==='off'){assert(calls.strikes.every(cue=>cue===null));assert.equal(native.objects.filter(object=>object.type==='graphics').length,graphics,'off mode adds no contact or spark geometry');}
  if(mode==='reduced'){assert(calls.strikes.every(cue=>!cue.animated&&cue.recoil.x===0&&cue.recoil.y===0));assert.equal(calls.plans[0].plan.holdMs,0);assert.equal(calls.plans[0].plan.shake.intensity,0);}
  native.scene.clearEffects();
 }
 ctx.BattleArt.configureEffects({quality:'high'});F.configure(false);calls.plans=[];
 const native=fixture(),hero={id:1,uuid:'native-feedback-professor',job:'warrior',tier:1,level:1,xp:0},battle=E.createProfessorBattle(hero,'native-feedback-run'),basic=E.professorBattleStep(battle,hero,1),counter=E.professorBattleStep(battle,hero,2),shotFor=(event,kind,at)=>({token:3,event,enemy:event.enemy,p:at,active:[hero],pack:event.enemy.enemies,heroPoses:[{x:320,y:316}],enemyPoses:[{x:540,y:316}],journey:{camera:0},signals:[{kind,at,token:3,event}]});
 native.scene.signals(shotFor(basic,'hero',.48));assert.equal(calls.plans.at(-1).plan.hits[0].targetId,'professor_jeong','native professor basic uses the approved explicit single focus');native.scene.signals(shotFor(counter,'enemy',.82));assert.equal(calls.plans.at(-1).plan.retaliation.heroId,hero.id);assert.equal(calls.plans.at(-1).plan.retaliation.damage,counter.retaliation);native.scene.clearEffects();
 console.log('PASS native combat feedback: actual Phaser signals consume plans/layout/directional contacts, all five recipients in every quality, reduced/off bounds, immutable packets and real professor basic/counter phases');
}finally{Object.assign(F,originals);F.configure(false);ctx.BattleArt.configureEffects({quality:'high'});}
