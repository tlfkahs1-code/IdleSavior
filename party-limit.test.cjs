'use strict';
let fixtureClock=1000;
const {completeProfessorTutorial}=require('./professor-tutorial-test-helper.cjs');
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto'),{gzipSync}=require('node:zlib');
const {Economy}=require('./economy.cjs'),E=require('./engine'),D=require('./game-data');
const owner='local-player',firstFive=[1,2,3,4,5];

function fixture(fn){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-party-limit-')),file=path.join(dir,'fixture.sqlite');
 let game=new Economy(file,{now:()=>fixtureClock,rng:()=>.5});
 const restart=()=>{game.close();game=new Economy(file,{now:()=>fixtureClock,rng:()=>.5});return game;};
 try{const pending=game.get(owner);assert.equal(pending.state.heroes.length,0);assert.equal(pending.starterSelection.status,'pending');const selected=game.action(owner,'party-limit-starter-choice','starter-select',{job:'warrior'});assert.deepEqual(selected.state.heroes.map(hero=>hero.job),['warrior']);completeProfessorTutorial(game,{keyPrefix:'party-limit-tutorial',initial:selected,advance:seconds=>{fixtureClock+=seconds*1000;}});return fn(game,restart);}finally{game.close();const target=path.resolve(dir);assert(target.startsWith(path.resolve(os.tmpdir())+path.sep));fs.rmSync(target,{recursive:true,force:true});}
}
function records(game){return {
 accounts:game.db.prepare('SELECT * FROM accounts ORDER BY id').all(),
 items:game.db.prepare('SELECT * FROM items ORDER BY id').all(),
 ledger:game.db.prepare('SELECT * FROM ledger ORDER BY id').all(),
 operations:game.db.prepare('SELECT * FROM operations ORDER BY key').all()
};}
function roster(game,jobs=['warrior','knight','priest','mage','saint','fallen']){
 const s=game.read(owner),original=s.heroes[0];s.paused=true;s.lastTick=1000;s.retiredClasses=[];s.unlockedClasses=[];
 s.heroes=jobs.map((job,index)=>({...structuredClone(original),id:index+1,uuid:randomUUID(),job,tier:3,level:100,xp:100+index,growth:30000+index,cooldown:2,gear:index===0?{...original.gear}:{}}));
 s.party=firstFive.slice();s.nextId=s.heroCounter=jobs.length+1;s.gold=10000;s.battle=null;s.events=[];
 game.bonuses(owner,s);game.write(owner,s);return game.read(owner);
}
function legacySix(game){
 const weapon=game.createItem(owner,'iron_blade','party-sixth-weapon',false),armor=game.createItem(owner,'leather_armor','party-sixth-armor',false);
 const options=JSON.stringify({schema:2,affixes:[{id:'attack_flat',value:19},{id:'fire_infusion',value:11}]});
 game.db.prepare("UPDATE items SET state='equipped',bound=1,locked=1,enhance=3,item_revision=7,options=? WHERE id IN (?,?)").run(options,weapon.id,armor.id);
 const s=roster(game);s.heroes[5].gear={weapon:weapon.id,armor:armor.id};game.bonuses(owner,s);game.write(owner,s);
 const legacy=game.read(owner);legacy.party=[1,2,3,4,5,6];legacy.battle={legacySix:true,partyHp:[100,100,100,100,100,100]};legacy.events=[{partyIds:[1,2,3,4,5,6]}];
 // Bypass the new writer to represent an authentic old, over-cap saved state.
 game.db.prepare('UPDATE accounts SET state=? WHERE id=?').run(JSON.stringify(legacy),owner);
 return {legacy:structuredClone(legacy),sixthItems:[weapon.id,armor.id]};
}
function preservedBench(state,legacy){
 assert.deepEqual(state.party,firstFive);assert.equal(state.heroes.length,6);
 assert.deepEqual(state.heroes,legacy.heroes,'all companion UUIDs, progress and gear survive the cap');
 assert(!state.party.includes(state.heroes[5].id),'sixth companion waits on the bench');
}

test('engine normalizes only an oversized party and keeps the full roster',()=>{
 assert.equal(D.maxParty,5);assert.equal(E.maxParty,5);
 const s=E.fresh();s.heroes=['warrior','knight','priest','mage','saint','fallen'].map((job,index)=>({...structuredClone(s.heroes[0]),id:index+1,job,uuid:randomUUID(),gear:{weapon:randomUUID()},xp:100+index}));
 s.party=[1,2,3,4,5,6];s.battle={legacy:true};s.events=[{legacy:true}];
 const heroes=structuredClone(s.heroes),gold=s.gold;
 assert.equal(E.normalizeParty(s),true);assert.deepEqual(s.party,firstFive);assert.equal(s.battle,null);assert.deepEqual(s.events,[]);assert.deepEqual(s.heroes,heroes);assert.equal(s.gold,gold);
 const unchanged=structuredClone(s);assert.equal(E.normalizeParty(s),false);assert.deepEqual(s,unchanged,'repeated normalization is a no-op');
 assert.equal(E.toggleParty(s,6),false);assert.deepEqual(s.party,firstFive);
 const raw=E.fresh();raw.heroes=heroes;raw.party=[1,2,3,4,5,6];raw.battle={legacy:true};raw.events=[{legacy:true}];raw.paused=true;
 E.tick(raw,0);assert.deepEqual(raw.party,firstFive);assert.equal(raw.battle,null);assert.deepEqual(raw.events,[]);assert.deepEqual(raw.heroes,heroes,'paused ticks still remove only the extra party slot');
 raw.paused=false;let event;E.tick(raw,1,packet=>{event=packet;},()=>.99);assert.deepEqual(event.partyIds,firstFive);assert.deepEqual(event.attacks.map(a=>a.id),firstFive);
 const saved=E.fresh();saved.heroes=heroes;saved.party=[1,2,3,4,5,6];saved.paused=true;saved.lastSaved=1000;
 const loaded=E.load(JSON.stringify(saved),1000);assert.deepEqual(loaded.party,firstFive);assert.equal(loaded.heroes.length,6);assert.equal(loaded.heroes[5].job,'fallen');assert.equal(loaded.heroes[5].xp,heroes[5].xp);
});

test('legacy six-person stored state caps on read/get/restart without changing equipped bench items or ledger',()=>fixture((game,restart)=>{
 const {legacy,sixthItems}=legacySix(game),before=records(game),read=game.read(owner);
 preservedBench(read,legacy);assert.equal(read.battle,null);assert.deepEqual(read.events,[]);
 assert.deepEqual(records(game).items,before.items);assert.deepEqual(records(game).ledger,before.ledger);
 const snapshot=game.get(owner);preservedBench(snapshot.state,legacy);assert.equal(snapshot.state.battle,null);assert.deepEqual(snapshot.state.events,[]);
 assert.deepEqual(JSON.parse(game.db.prepare('SELECT state FROM accounts WHERE id=?').get(owner).state).party,firstFive,'the next normal write persists the cap');
 for(const id of sixthItems){assert.equal(game.item(owner,id).state,'equipped');assert(snapshot.items.some(item=>item.id===id&&item.state==='equipped'),'bootstrap still exposes equipped bench gear');}
 assert.deepEqual(records(game).items,before.items);assert.deepEqual(records(game).ledger,before.ledger);
 const canonical=game.read(owner);game.get(owner);assert.deepEqual(game.read(owner).heroes,canonical.heroes,'repeated get does not repeat migration side effects');
 game=restart();preservedBench(game.read(owner),legacy);assert.deepEqual(records(game).items,before.items);assert.deepEqual(records(game).ledger,before.ledger);
 assert.equal(game.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
}));

test('restart itself normalizes an old stored six-person party while preserving UUIDs and item values',()=>fixture((game,restart)=>{
 const {legacy}=legacySix(game),before=records(game);game=restart();preservedBench(game.read(owner),legacy);
 assert.deepEqual(JSON.parse(game.db.prepare('SELECT state FROM accounts WHERE id=?').get(owner).state).party,firstFive);
 assert.deepEqual(records(game).items,before.items);assert.deepEqual(records(game).ledger,before.ledger);
}));

test('server rejects sixth deploy and stale six-slot formations, then supports atomic five-slot swap and reorder',()=>fixture(game=>{
 const {legacy}=legacySix(game);game.get(owner);const before=records(game);
 assert.throws(()=>game.action(owner,'party-limit-sixth-deploy','deploy',{id:6}),/최대 5/);assert.deepEqual(records(game),before,'failed deploy rolls back settlement and all records');
 assert.throws(()=>game.action(owner,'party-limit-six-stale','party-formation',{expectedParty:[1,2,3,4,5,6],party:[1,2,3,4,6]}));assert.deepEqual(records(game),before);
 assert.throws(()=>game.action(owner,'party-limit-six-target','party-formation',{expectedParty:firstFive,party:[1,2,3,4,5,6]}));assert.deepEqual(records(game),before);
 const args={expectedParty:firstFive,party:[1,2,3,4,6]},swapped=game.action(owner,'party-limit-swap-five','party-formation',args);
 assert.deepEqual(swapped.state.party,args.party);assert.deepEqual(swapped.state.heroes,legacy.heroes);assert.deepEqual(records(game).items,before.items);
 const retryBefore=records(game);assert.deepEqual(game.action(owner,'party-limit-swap-five','party-formation',args),swapped);assert.deepEqual(records(game),retryBefore,'swap retry records no second operation');
 const reordered=game.action(owner,'party-limit-reorder-five','party-formation',{expectedParty:args.party,party:[6,4,3,2,1]});assert.deepEqual(reordered.state.party,[6,4,3,2,1]);assert.deepEqual(reordered.state.heroes,legacy.heroes);assert.deepEqual(records(game).items,before.items);
}));

test('legacy cached idempotent responses return five slots without rewriting old operations',()=>fixture(game=>{
 const {legacy}=legacySix(game),args={id:6},type='deploy',hash=createHash('sha256').update(JSON.stringify({type,args})).digest('hex');
 for(const compressed of [false,true]){
  const key='party-limit-old-cache-'+compressed,result={state:structuredClone(legacy),items:[],message:'legacy six-slot response'},json=JSON.stringify(result),stored=compressed?'gzip:'+gzipSync(json).toString('base64'):json;
  game.db.prepare('INSERT INTO operations(owner,key,hash,result) VALUES(?,?,?,?)').run(owner,key,hash,stored);
  const before=records(game),returned=game.action(owner,key,type,args);preservedBench(returned.state,legacy);assert.equal(returned.state.battle,null);assert.deepEqual(returned.state.events,[]);
  assert.deepEqual(records(game),before,'cached response normalization changes neither account, items, ledger nor stored response');
 }
}));

test('mission recruitment and hidden summoning preserve a full five-person party and bench the additions',()=>fixture(game=>{
 const s=roster(game,['warrior','knight','priest','mage','saint']),before=structuredClone(s.heroes),items=records(game).items;
 const mission=D.recruitMissions.find(m=>m.job==='high_priest');assert(mission,'the released high priest mission is defined');
 const recruited=game.action(owner,'party-limit-full-mission','claim-character',{id:mission.id}),missionHero=recruited.state.heroes.find(h=>h.job==='high_priest');
 assert(missionHero?.uuid);assert.equal(missionHero.source,'mission');assert.deepEqual(recruited.state.party,firstFive);assert(!recruited.state.party.includes(missionHero.id));assert.deepEqual(recruited.state.heroes.slice(0,5),before);
 const summoned=game.action(owner,'party-limit-full-summon','summon',{banner:'hidden',count:1}),newIds=summoned.state.lastDraw;
 assert.equal(newIds.length,1);assert.deepEqual(summoned.state.party,firstFive);assert(!summoned.state.party.includes(newIds[0]));assert(summoned.state.heroes.find(h=>h.id===newIds[0])?.uuid);assert.deepEqual(records(game).items,items);
}));

test('fusion of benched inputs preserves an already full party and benches the result',()=>fixture(game=>{
 const s=roster(game,['mage','saint','fallen','high_priest','paladin','warrior','knight','priest']);for(const h of s.heroes.slice(5))h.tier=9;
 const returned=game.createItem(owner,'iron_blade','party-limit-fusion-gear',false);s.heroes[5].gear={weapon:returned.id};game.db.prepare("UPDATE items SET state='equipped',bound=1 WHERE id=?").run(returned.id);
 game.bonuses(owner,s);game.write(owner,s);const gold=s.gold,materials=structuredClone(s.materials),active=structuredClone(s.heroes.slice(0,5));
 const result=game.action(owner,'party-limit-full-fusion','fusion',{id:'dragonmaster'}),dragon=result.state.heroes.find(h=>h.job==='grandmaster');
 assert(dragon?.uuid);assert.equal(dragon.tier,10);assert.equal(dragon.source,'fusion');assert.deepEqual(result.state.party,firstFive);assert(!result.state.party.includes(dragon.id));assert.deepEqual(result.state.heroes.slice(0,5),active);
 assert.deepEqual([...result.state.retiredClasses].sort(),['knight','priest','warrior']);assert.equal(result.state.heroes.length,6);assert.equal(result.state.gold,gold);assert.deepEqual(result.state.materials,materials);assert.equal(game.item(owner,returned.id).state,'inventory');
 const beforeRetry=records(game);assert.deepEqual(game.action(owner,'party-limit-full-fusion','fusion',{id:'dragonmaster'}),result);assert.deepEqual(records(game),beforeRetry);
}));
