const assert=require('node:assert/strict'),E=require('./engine'),freshParty=require('./test-party.cjs');
let s=freshParty();E.simulate(s,60);assert(s.kills>0);assert(s.gold>240);assert(s.heroes[0].level>1);
s.gold=1e7;s.essence=1e7;s.heroes.forEach(h=>h.level=99);E.grow(s,E.growthSeconds[8]);
for(let i=0;i<8;i++){assert(E.evolve(s,1));assert(E.evolve(s,2));}
assert.equal(s.heroes[0].tier,9);assert(!E.evolve(s,1));assert(!E.fuse(s,1,1));assert(!E.fuse(s,1,3));
assert(!E.fuse(s,1,2));assert(!E.recipe('warrior','mage'));
let restored=E.load(E.save(s,100000),100000);assert.deepEqual(restored.heroes,s.heroes);assert.deepEqual(restored.party,s.party);
restored=E.load(E.save(s,100000),100000+9*3600000);assert.equal(restored.offline.seconds,28800);assert(restored.gold>s.gold);
s.paused=true;assert(!E.load(E.save(s,100000),200000).offline);
assert.equal(E.load('invalid').heroes.length,1);const broken=freshParty();broken.party=[999,1,1];broken.heroes[0].tier=50;restored=E.load(JSON.stringify(broken));assert.deepEqual(restored.party,[1]);assert.equal(restored.heroes[0].tier,9);
const recruits=freshParty();recruits.gold=100000;for(let i=3;i<E.maxRoster;i++)assert(E.summon(recruits,()=>.6));assert(!E.summon(recruits));assert(!E.toggleParty(recruits,4));
console.log('PASS: combat, nine tiers, fusion, resource cost, save/load, offline cap, invalid data, party and recruitment limits');

const rounds=freshParty();rounds.stage=5;E.tick(rounds,0);assert.equal(rounds.battle.boss,false);rounds.stage=10;rounds.battle=null;E.tick(rounds,0);assert.equal(rounds.battle.boss,true);rounds.stage=60;rounds.battle=null;E.tick(rounds,0);assert.equal(rounds.battle.name,'폐허의 흑마법사');assert.equal(E.load(E.save({...rounds,stage:999,best:999})).stage,999);assert.equal(E.zone(101).name,'서리 협곡');assert.equal(E.maxStage,1000);
const quests=freshParty();assert(!E.claimMission(quests,'hunt'));quests.kills=5;const gold=quests.gold;assert(E.claimMission(quests,'hunt'));assert.equal(quests.gold,gold+120);assert(!E.claimMission(quests,'hunt'));quests.progress.evolutions=1;assert(!E.claimMission(quests,'evolve'));assert(E.recruit(quests,'priest'));assert(E.claimMission(quests,'recruit'));assert(E.claimMission(quests,'evolve'));assert.deepEqual(E.load(E.save(quests)).claimed,quests.claimed);assert.equal(E.load(E.save(quests)).progress.recruits,1);console.log('PASS: ten-round bosses, regions, 1000 rounds, ordered missions, one-time rewards and migration');

const animated=freshParty(),events=[];E.tick(animated,1,e=>events.push(e));assert.equal(events.length,1);assert.equal(events[0].attacks.length,3);assert.equal(events[0].enemy.hp,0);assert.equal(events[0].retaliation,0);animated.stage=10;animated.battle=null;E.tick(animated,1,e=>events.push(e));assert(events[1].retaliation>0);assert.equal(events[1].enemy.stage,10);animated.paused=true;E.tick(animated,1,e=>events.push(e));assert.equal(events.length,2);console.log('PASS: real combat animation events, killing blows, retaliation and pause');
