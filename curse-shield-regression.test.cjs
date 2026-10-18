'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),Power=require('./combat-power.js'),Rules=require('./combat-rules.js'),C=require('./combat-effects.js');
// All fixtures live in memory. No account database or saved progress is opened.
function fixture(order=[1,2],rank=0){
 const s=E.fresh();s.version=2;s.heroes=[
  {id:1,job:'fallen',tier:1,level:100,xp:0,cooldown:0,skillCursor:3,skillRanks:{fallen_skill_3:rank}},
  {id:2,job:'shaman',tier:1,level:100,xp:0,cooldown:0,skillCursor:1}
 ];s.party=order;s.stage=100;s.advance=false;
 const enemy={key:'curse-proof',hp:1e12,max:1e12,boss:true,nextAttackAt:1,attackPeriod:1,baseAttackPeriod:1,damageScale:1,element:'physical'};
 s.battle={second:0,enemies:[enemy],hp:enemy.hp,max:enemy.max,partyHp:[100000,100000],partyShield:[0,0]};return s;
}
function tick(s){let event;E.tick(s,1,e=>event=e,()=>.9);return event;}
function stopCasts(s){s.heroes.forEach(h=>h.cooldown=1000);}
function cast(s,id,index,rank){const h=s.heroes.find(h=>h.id===id);h.cooldown=0;h.skillCursor=index;if(rank!==undefined)h.skillRanks={[h.job+'_skill_'+index]:rank};}
const forward=fixture(),reverse=fixture([2,1]);const forwardEvent=tick(forward),reverseEvent=tick(reverse);
assert.equal(forward.battle.cursePower,.2);assert.equal(reverse.battle.cursePower,.2);assert.equal(forwardEvent.incoming,reverseEvent.incoming,'party order never lets a weaker curse replace a stronger simultaneous curse');
const trained=fixture([1,2],10),trainedEvent=tick(trained);assert(Math.abs(trained.battle.cursePower-.3)<1e-12);assert(trainedEvent.incoming<forwardEvent.incoming,'invested curse mitigation survives a later weaker teammate curse');
let s=fixture();s.heroes[1].cooldown=1000;tick(s);stopCasts(s);
for(let time=2;time<=8;time++){cast(s,2,1);tick(s);assert.equal(s.battle.cursePower,time<5?.2:.12,'weaker repeated casts cannot extend the original stronger curse at t='+time);}
stopCasts(s);for(let i=0;i<4;i++)tick(s);assert.equal(s.battle.cursePower,0);assert.equal(s.battle.curseTicks,0);assert.deepEqual(s.battle.curseEffects,{},'expired source records are removed');
s=fixture([1,2],10);s.heroes[1].cooldown=1000;tick(s);stopCasts(s);for(let time=2;time<=5;time++){cast(s,1,3,0);tick(s);assert(Math.abs(s.battle.cursePower-(time<5?.3:.2))<1e-12,'a weaker cast from the same hero/skill has its own strength expiry');}
s=fixture();s.heroes[1].cooldown=1000;tick(s);stopCasts(s);cast(s,2,1);tick(s);stopCasts(s);s=JSON.parse(JSON.stringify(s));tick(s);tick(s);assert.equal(s.battle.cursePower,.2);tick(s);assert.equal(s.battle.cursePower,.12,'serialized source expiry survives account JSON reload');tick(s);assert.equal(s.battle.cursePower,0);
s=fixture();stopCasts(s);s.combatTime=10;s.battle.curseTicks=4;s.battle.cursePower=.3;for(const expected of [3,2,1,0]){tick(s);assert.equal(s.battle.curseTicks,expected,'legacy aggregate duration keeps its original remaining ticks');assert.equal(s.battle.cursePower,expected?.3:0);}tick(s);assert.equal(s.battle.cursePower,0,'legacy fields never recreate an expired curse');
s=fixture();stopCasts(s);s.battle.curseTicks=1;s.battle.cursePower=.3;tick(s);assert.equal(s.battle.cursePower,0,'legacy curse on its last remaining tick expires as before');
function shield(barrier){
 const h={id:1,job:'knight',tier:1,level:100,xp:0,cooldown:0,skillRanks:{knight_skill_0:20,knight_skill_1:20,knight_skill_2:20,knight_skill_3:20},itemEffects:{stats:{barrier_power:barrier},procs:[]}};
 const state=E.fresh();state.heroes=[h];state.party=[1];state.stage=100;state.advance=false;const enemy={key:'shield-proof',hp:1e12,max:1e12,nextAttackAt:Infinity};state.battle={second:0,enemies:[enemy],hp:enemy.hp,max:enemy.max,partyHp:[E.stats(h).hp],partyShield:[0]};const event=tick(state);return {amount:event.attacks[0].skill.shields[0].amount,hp:E.stats(h).hp,power:Power.profile(h,E)};
}
const plain=shield(0),boosted=shield(100);assert.equal(plain.amount,plain.hp);assert.equal(boosted.amount,boosted.hp*2,'real barriers may exceed maximum HP');assert(boosted.power.sustainPerSecond>plain.power.sustainPerSecond,'displayed sustain includes the actual larger direct barrier');assert(boosted.power.total>plain.power.total,'stronger real direct shield raises displayed battle power');
function buffFixture(){
 const state=E.fresh();state.heroes=[
  {id:1,job:'high_priest',tier:1,level:100,xp:0,cooldown:0,skillCursor:2,skillRanks:{high_priest_skill_2:20}},
  {id:2,job:'priest_sd',tier:1,level:100,xp:0,cooldown:1000,skillCursor:5},
  {id:3,job:'warrior',tier:1,level:100,xp:0,cooldown:1000}
 ];state.party=[1,2,3];state.stage=100;state.advance=false;const enemy={key:'buff-proof',hp:1e12,max:1e12,nextAttackAt:Infinity};state.battle={second:0,enemies:[enemy],hp:enemy.hp,max:enemy.max,partyHp:state.heroes.map(h=>E.stats(h).hp),partyShield:[0,0,0]};return state;
}
const checkBuff=(state,power,message)=>assert(Math.abs((state.battle.attackBuffs?.[3]?.power||0)-power)<1e-12,message);
s=buffFixture();tick(s);stopCasts(s);const warriorAttack=E.stats(s.heroes[2]).attack;
for(let time=2;time<=9;time++){cast(s,2,5);const event=tick(s),power=time<6?.3:.1;checkBuff(s,power,'weak skill buffs cannot extend the strong 5-second blessing at t='+time);assert.equal(event.attacks.find(a=>a.id===3).damage,Math.round(warriorAttack*(1+power)),'actual server damage drops to the surviving weaker buff when the strong source expires');}
stopCasts(s);for(let i=0;i<5;i++)tick(s);checkBuff(s,0,'all skill buffs expire without new casts');assert.deepEqual(s.battle.attackBuffSources[3],{});
s=buffFixture();tick(s);stopCasts(s);cast(s,1,2,20);tick(s);stopCasts(s);for(let time=3;time<=6;time++)tick(s);checkBuff(s,.3,'identical source and strength recast refreshes its own expiry');tick(s);checkBuff(s,0);assert.equal(Object.keys(s.battle.attackBuffSources[3]).length,0);
s=buffFixture();tick(s);stopCasts(s);for(let time=2;time<=6;time++){cast(s,1,2,0);tick(s);checkBuff(s,time<6?.3:.15,'a weaker strength of the same character/skill cannot prolong its old stronger buff');}
function itemBuff(state,heroId,power,duration=4){
 const hero=state.heroes.find(h=>h.id===heroId);hero.itemEffects={stats:{},procs:[{id:'expiry-buff-proc',name:'만료 검증 축복',value:100,trigger:{event:'on_skill_cast',chance_percent:100,internal_cooldown_seconds:1},effect:{action:'attack_buff',amount:power*100,duration_seconds:duration}}]};
 C.hit(state,state.battle,hero,{damage:0,skill:{damage:0,tags:[]}},state.heroes,state.heroes.indexOf(hero),E,()=>0);
}
s=buffFixture();tick(s);stopCasts(s);for(let time=2;time<=9;time++){tick(s);itemBuff(s,2,.1);checkBuff(s,time<6?.3:.1,'weak equipment procs cannot extend a stronger skill buff at t='+time);}stopCasts(s);for(let i=0;i<4;i++)tick(s);checkBuff(s,0,'weak proc expires at its own duration');
s=buffFixture();stopCasts(s);tick(s);itemBuff(s,1,.3);for(let time=2;time<=7;time++){cast(s,2,5);tick(s);checkBuff(s,time<5?.3:.1,'weak skill buffs cannot extend a stronger equipment proc at t='+time);}
s=buffFixture();stopCasts(s);s.combatTime=1;s.battle.attackBuffs={3:{power:.3,until:6}};cast(s,2,5);tick(s);stopCasts(s);s=JSON.parse(JSON.stringify(s));for(let time=3;time<=5;time++){tick(s);checkBuff(s,.3,'legacy buff keeps its original absolute expiry after JSON reload');}tick(s);checkBuff(s,.1,'legacy stronger buff expires while a newer weaker source remains');tick(s);checkBuff(s,0,'the newer weak buff then expires independently');
const shared={};Rules.addAttackBuff(shared,1,'skill:one',.2,5,1);Rules.addAttackBuff(shared,1,'skill:one',.2,5,2);assert.equal(Object.keys(shared.attackBuffSources[1]).length,1,'identical recasts refresh one source record');Rules.addAttackBuff(shared,1,'proc:weak',.1,10,3);assert.deepEqual(shared.attackBuffs[1],{power:.2,until:7},'aggregate expiry belongs to the strongest active buff');assert.deepEqual(Rules.attackBuff(shared,1,7),{power:.1,until:13});assert.equal(Rules.attackBuff(shared,1,13),undefined);
console.log('PASS: independent curse strength/source expiry and legacy persistence; larger direct shields; skill and equipment blessing sources, weaker refresh/downgrade, identical recast, effective damage and legacy/JSON compatibility');
