const assert=require('node:assert/strict'),E=require('./engine'),D=require('./game-data');
assert.equal(D.drawPool.length,9);
for(const job of ['saint','fallen']){const def=D.skills[job];for(let cursor=0;cursor<def.spells.length;cursor++){const h={job,level:100,skillCursor:cursor};assert.equal(E.skill(h).name,def.spells[cursor].name);}assert.equal(E.skill({job,level:1,skillCursor:99}).name,def.spells[0].name);}
function setup(job,cursor=0){const s=E.fresh();s.version=2;s.stage=10;s.heroes=[{id:1,job,tier:1,level:100,xp:0,cooldown:0,skillCursor:cursor},{id:2,job:'warrior',tier:1,level:1,xp:0,cooldown:4}];s.party=[1,2];E.tick(s,1);s.heroes[0].cooldown=0;s.heroes[0].skillCursor=cursor;return s;}
let s=setup('saint',0);s.battle.partyHp[1]=1;let event;E.tick(s,1,e=>event=e);assert.ok(event.attacks[0].skill.heals.some(h=>h.id===2));
s=setup('saint',1);s.battle.partyHp=[10,10];E.tick(s,1,e=>event=e);assert.equal(event.attacks[0].skill.shields.length,2);assert.equal(event.attacks[0].skill.heals.length,2);
s=setup('fallen',4);s.battle.partyHp[1]=0;E.tick(s,1,e=>event=e);assert.ok(event.attacks[0].skill.heals.some(h=>h.id===2&&h.revived));
s=setup('fallen',3);for(const enemy of s.battle.enemies)enemy.hp=enemy.max=10000;s.battle.hp=s.battle.max=s.battle.enemies.reduce((n,e)=>n+e.hp,0);E.tick(s,1,e=>event=e);assert.ok(event.attacks[0].impacts.length>1);assert.equal(s.battle.cursePower,.2);
s=setup('fallen',0);s.battle.partyHp[0]=10;E.tick(s,1,e=>event=e);assert.ok(event.attacks[0].skill.heals.some(h=>h.id===1));
console.log('PASS: nine classes, skill unlocks and cycles, targeted/team healing, shields, resurrection, AoE, curses and drain');
