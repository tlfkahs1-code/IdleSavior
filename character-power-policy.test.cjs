'use strict';
// Only temporary SQLite files are used. No running server or account DB is touched.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const Policy=require('./character-power-policy.js'),D=require('./game-data.js');
// Engine startup later installs its existing item catalog into this singleton.
// Compare the policy's catalog before those unrelated runtime enrichments.
const nodeCatalog=JSON.parse(JSON.stringify(D));
const E=require('./engine.js'),G=require('./stat-growth.js');
const copy=value=>JSON.parse(JSON.stringify(value));
const free=['warrior','knight','shaman','priest','mage','barrier_mage'];
const paid=Object.keys(D.jobs).filter(job=>!free.includes(job));

// Reconstruct the literal definitions and existing addon installers without
// applying the new policy. This catches accidental edits to the old balance,
// skills, prices or acquisition rules instead of blessing today's output.
function originalData(){
 const source=fs.readFileSync(path.join(__dirname,'game-data.js'),'utf8');
 const match=source.match(/const data=(\{[\s\S]*?\});const highPriest=/);
 assert(match,'game-data definition literal must remain inspectable');
 const data=JSON.parse(match[1]);
 for(const file of ['high-priest-data.js','rpg-character-data.js','recent-character-data.js','barrier-mage-class.js'])require('./'+file).install(data);
 return data;
}
const original=originalData();

test('six free jobs stay exact; paid jobs meet a 30 percent floor against the strongest free base',()=>{
 assert.equal(Policy.version,1);assert.equal(Policy.minimumBonusPercent,30);assert.deepEqual([...Policy.freeJobs],free);
 const expected={baseline:{attack:18,hp:145},floor:{attack:25,hp:190},roundingGuard:1};
 assert.deepEqual(copy(Policy.minimumBase(original.jobs)),expected);
 for(const job of free)assert.deepEqual(D.jobs[job],original.jobs[job],job+' free definition changed');
 assert(paid.includes('saint')&&paid.includes('fallen')&&paid.includes('sword_saint'));
 for(const job of paid){
  assert.equal(D.jobs[job].base,Math.max(original.jobs[job].base,25),job+' attack floor');
  assert.equal(D.jobs[job].hp,Math.max(original.jobs[job].hp,190),job+' HP floor');
  assert(D.jobs[job].base>=18*1.3);assert(D.jobs[job].hp>=145*1.3);
 }
});

test('raw source definitions, skills, acquisition, costs and all unrelated data are retained',()=>{
 assert.equal(original.jobs.saint.base,10);assert.equal(original.jobs.saint.hp,105);
 assert.equal(original.jobs.fallen.base,13);assert.equal(original.jobs.fallen.hp,98);
 const restored=copy(nodeCatalog);delete restored.characterPowerPolicy;
 for(const job of paid){restored.jobs[job].base=original.jobs[job].base;restored.jobs[job].hp=original.jobs[job].hp;}
 assert.deepEqual(restored,original);
 assert.deepEqual(D.skills,original.skills,'coefficients, support effects and cooldowns are preserved');
});

test('install is idempotent, preserves stronger classes, and does not multiply saved heroes',()=>{
 const data=copy(original),originalJobKeys=Object.keys(data.jobs);
 const heroes=[{id:8,uuid:'preserved-hero-id',job:'fallen',tier:9,level:100,gear:{weapon:'preserved-item-id'},skillRanks:{fallen_skill_0:3}}];
 data.fixtureHeroes=heroes;const beforeHeroes=copy(heroes);
 assert.equal(Policy.install(data),data);const once=copy(data);
 assert.equal(Policy.install(data),data);assert.deepEqual(data,once);
 assert.deepEqual(Object.keys(data.jobs),originalJobKeys);assert.deepEqual(heroes,beforeHeroes);
 for(const job of paid){if(original.jobs[job].base>=25)assert.equal(data.jobs[job].base,original.jobs[job].base);if(original.jobs[job].hp>=190)assert.equal(data.jobs[job].hp,original.jobs[job].hp);}
 assert.deepEqual(copy(data.characterPowerPolicy),{version:1,freeJobs:free,minimumBonusPercent:30,...Policy.minimumBase(original.jobs),basis:'strongest-free-per-stat-before-equipment',scope:'intrinsic-attack-and-hp'});
});

test('displayed/server stats retain at least 30 percent for every Lv.1-300 and tier 1-9, including rounding',()=>{
 let comparisons=0;
 for(const initialized of [false,true])for(let tier=1;tier<=9;tier++)for(let level=1;level<=300;level++){
  const make=job=>{const h={id:1,job,tier,level};if(initialized)G.initialize(h,{legacy:true});return h;};
  const freeStats=free.map(job=>E.stats(make(job)));
  const maxAttack=Math.max(...freeStats.map(s=>s.attack)),maxHp=Math.max(...freeStats.map(s=>s.hp));
  for(const job of paid){const s=E.stats(make(job));
   assert(s.attack>=maxAttack*1.3,`${job} Lv.${level} tier ${tier} attack ${s.attack} vs ${maxAttack}`);
   assert(s.hp>=maxHp*1.3,`${job} Lv.${level} tier ${tier} HP ${s.hp} vs ${maxHp}`);comparisons+=2;
  }
 }
 assert.equal(comparisons,2*9*300*paid.length*2);
});

test('Node and real browser-global script loading produce identical definitions and policy metadata',()=>{
 const context=vm.createContext({});
 for(const file of ['high-priest-data.js','rpg-character-data.js','recent-character-data.js','barrier-mage-balance.js','barrier-mage-class.js','character-power-policy.js','game-data.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context,{filename:file});
 }
 assert.deepEqual(copy(context.GameData),nodeCatalog);
 assert.deepEqual(copy(context.CharacterPowerPolicy.minimumBase(original.jobs)),copy(Policy.minimumBase(original.jobs)));
 const before=copy(context.GameData);context.CharacterPowerPolicy.install(context.GameData);assert.deepEqual(copy(context.GameData),before);
});

test('isolated SQLite save/reopen preserves hero identities, gear, SP, tiers, XP and growth allocations',()=>{
 const {Economy}=require('./economy.cjs'),{prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'idle-premium-policy-')),file=path.join(directory,'isolated.sqlite');
 let clock=1000000,game;
 try{
  game=new Economy(file,{now:()=>clock,rng:()=>.99});
  prepareProfessorAccount(game,{advance:n=>clock+=n*1000,keyPrefix:'premium-policy-professor'});
  game.transaction(()=>{const s=game.read('local-player');s.paused=true;s.lastTick=clock;
   Object.assign(s.heroes[0],{tier:5,level:100,xp:73,skillRanks:{warrior_passive_attack:4}});
   for(const [job,tier] of [['saint',4],['fallen',9]]){const h={id:s.nextId++,uuid:randomUUID(),job,tier,level:100,xp:37,growth:72000,cooldown:3,gear:{},skillRanks:{[job+'_skill_0']:3}};G.initialize(h,{legacy:true});h.statGrowth.allocation.int=20;s.heroes.push(h);}
   s.party=s.heroes.map(h=>h.id);game.write('local-player',s);
  });
  const before=game.read('local-player');game.transaction(()=>game.write('local-player',before));
  const items=copy(game.db.prepare('SELECT * FROM items ORDER BY id').all());
  const projection=s=>copy({heroes:s.heroes,party:s.party,gold:s.gold,essence:s.essence,materials:s.materials,school:s.school,unlockedClasses:s.unlockedClasses,retiredClasses:s.retiredClasses});
  const expected=projection(before);game.close();game=new Economy(file,{now:()=>clock,rng:()=>.99});
  assert.deepEqual(projection(game.read('local-player')),expected);
  assert.deepEqual(copy(game.db.prepare('SELECT * FROM items ORDER BY id').all()),items);
  for(const h of game.read('local-player').heroes){assert(h.uuid);assert.equal(h.skillPoints.spent,h.job==='warrior'?4:3);assert.equal(h.level,100);}
 }finally{
  if(game)game.close();const resolved=path.resolve(directory);assert.equal(path.dirname(resolved),path.resolve(os.tmpdir()));assert(path.basename(resolved).startsWith('idle-premium-policy-'));fs.rmSync(resolved,{recursive:true,force:true});
 }
});
