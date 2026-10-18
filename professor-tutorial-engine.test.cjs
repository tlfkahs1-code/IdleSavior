'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),E=require('./engine.js');
const copy=value=>JSON.parse(JSON.stringify(value));let checks=0;
for(const job of ['warrior','priest','knight']){
 const h={id:1,uuid:randomUUID(),job,tier:1,level:1,xp:0,growth:0,cooldown:0,gear:{},skillRanks:{},skillPoints:0,life:1},before=copy(h),battle=E.createProfessorBattle(h,randomUUID());
 assert.equal(battle.mode,'professor_tutorial');assert.equal(battle.phase,0);assert.equal(battle.partyHp[0],E.stats(h).hp);
 const attack=E.professorBattleStep(battle,h,1);assert.equal(attack.attacks.length,1);assert.equal(attack.attacks[0].job,job);assert.equal(attack.attacks[0].swings,1);assert(!attack.attacks[0].skill);assert(attack.attacks[0].damage>0);assert(battle.hp>=1);assert.equal(attack.enemyAttackers.length,0);assert.equal(attack.retaliation,0);
 const afterAttack=copy(battle);assert.throws(()=>E.professorBattleStep(battle,h,1));assert.deepEqual(battle,afterAttack);
 const counter=E.professorBattleStep(battle,h,2);assert.equal(counter.attacks.length,0);assert.equal(counter.enemyAttackers.length,1);assert.equal(counter.partyHpAfter[0],0);assert.equal(counter.incoming,counter.partyHpBefore[0]);assert.equal(counter.absorbed,0);assert.equal(battle.partyHp[0],0);assert(battle.hp>0);assert.deepEqual(h,before,'temporary tutorial never changes real hero SP, equipment, growth, skill cursor, healing or cooldown');
 for(const packet of [attack,counter])assert(!/Infinity|NaN/.test(JSON.stringify(packet)));checks++;
}
const h={id:1,uuid:randomUUID(),job:'warrior',tier:1,level:1,xp:0},battle=E.createProfessorBattle(h,randomUUID()),saved=copy(battle);
for(const [actor,phase]of [[{...h,id:2},1],[{...h,uuid:randomUUID()},1],[h,2],[h,3]]){assert.throws(()=>E.professorBattleStep(battle,actor,phase));assert.deepEqual(battle,saved);}
assert.throws(()=>E.createProfessorBattle({...h,job:'mage'},randomUUID()));
const normal=E.fresh(),original=copy(normal);normal.map='journey';E.tick(normal,1);assert(!normal.battle.mode);assert(normal.battle.enemies.every(enemy=>enemy.id!=='professor_jeong'));assert.equal(original.heroes[0].job,'warrior');
console.log('PASS professor engine: '+checks+' original classes, one basic attack and one finite counter; isolated HP, no passive/equipment/SP/cooldown mutation, strict phase/identity and ordinary monster separation');
