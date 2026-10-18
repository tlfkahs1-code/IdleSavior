const assert=require('node:assert/strict'),E=require('./engine');
function ready(){const s=E.fresh();s.heroes=['warrior','knight','rogue'].map((job,i)=>({id:i+1,job,tier:9,level:90,xp:0,growth:432000,cooldown:0}));s.party=[1,2,3];s.nextId=4;s.gold=100000;s.essence=2000;s.best=250;for(const stage of [100,150,200,250])E.dropBoss(s,stage);for(const [id,item]of [[1,'emperor_blade'],[2,'sovereign_armor'],[3,'phantom_dagger']])assert(E.equip(s,id,item));return s;}
assert(E.baseJobs.includes('knight'));assert.equal(E.recipe('rogue','warrior','knight')[3],'grandmaster');assert(!E.recipe('warrior','knight'));assert(!E.recipe('warrior','warrior','rogue'));
for(const alter of [s=>s.heroes[0].tier=8,s=>s.heroes[1].level=89,s=>s.heroes[2].equipment=undefined,s=>s.inventory.origin_seal=0,s=>s.gold=49999,s=>s.essence=999,s=>s.best=249]){const s=ready();alter(s);const before=JSON.stringify(s);assert(!E.fuse(s,1,2,3));assert.equal(JSON.stringify(s),before,'Failed fusion must not consume anything');}
let s=ready();assert(!E.fuse(s,1,1,3));assert(!E.equip(s,2,'phantom_dagger'));assert(E.unequip(s,1));assert.equal(s.inventory.emperor_blade,1);assert(E.equip(s,1,'emperor_blade'));assert.equal(s.inventory.emperor_blade,0);
assert(E.stats(s.heroes[0]).attack>E.stats({...s.heroes[0],equipment:undefined}).attack);
assert(E.fusionStatus(s,[3,1,2]).ok);const h=E.fuse(s,3,1,2);assert.equal(h.tier,10);assert.equal(h.job,'grandmaster');assert.equal(E.title(h),'그레이트마스터');assert.equal(s.heroes.length,1);assert.deepEqual(s.party,[4]);assert.equal(s.gold,50000);assert.equal(s.essence,1000);assert.equal(s.inventory.origin_seal,0);assert(!E.evolve(s,h.id));assert.equal(E.load(E.save(s)).heroes[0].tier,10);
const restored=E.load(E.save(ready()));assert.equal(restored.heroes[1].equipment,'sovereign_armor');assert.equal(restored.inventory.origin_seal,1);
// Verify the actual boss kill path, not just the drop helper.
s=E.fresh();s.stage=100;E.tick(s,0);s.battle.enemies.forEach(e=>e.hp=1);s.battle.hp=3;E.tick(s,1);assert.equal(s.inventory.emperor_blade,1);
console.log('PASS: three-job recipe, every hard requirement, equipment, boss drops, atomic consumption and tier-10 save/load');
