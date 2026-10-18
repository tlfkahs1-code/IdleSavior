'use strict';
let fixtureClock=1000;
const {completeProfessorTutorial}=require('./professor-tutorial-test-helper.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {Economy}=require('./economy.cjs'),E=require('./engine.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-party-formation-')),owner='local-player';
const game=new Economy(path.join(dir,'fixture.sqlite'),{now:()=>fixtureClock,rng:()=>.5});
function records(){return {accounts:game.db.prepare('SELECT * FROM accounts').all(),items:game.db.prepare('SELECT * FROM items ORDER BY id').all(),ledger:game.db.prepare('SELECT * FROM ledger ORDER BY id').all(),operations:game.db.prepare('SELECT * FROM operations ORDER BY key').all()};}
try{
 const pending=game.get(owner);assert.equal(pending.state.heroes.length,0);assert.equal(pending.starterSelection.status,'pending');const selected=game.action(owner,'party-formation-starter-choice','starter-select',{job:'warrior'});assert.deepEqual(selected.state.heroes.map(hero=>hero.job),['warrior']);completeProfessorTutorial(game,{keyPrefix:'party-formation-tutorial',initial:selected,advance:seconds=>{fixtureClock+=seconds*1000;}});
 game.transaction(()=>{const s=game.read(owner);s.paused=true;const jobs=['knight','priest','mage','saint','fallen','high_priest'];for(let n=2;n<=7;n++)s.heroes.push({...E.fresh().heroes[0],id:n,uuid:randomUUID(),job:jobs[n-2],gear:{}});s.party=[1,2,3,4,5];s.battle={test:true};s.events=[{test:true}];game.write(owner,s);});
 game.transaction(()=>{const s=game.read(owner);game.bonuses(owner,s);game.write(owner,s);});
 const before=game.read(owner),itemBefore=records().items;
 const args={expectedParty:[1,2,3,4,5],party:[1,2,3,4,7]},result=game.action(owner,'party-swap-fixture-001','party-formation',args);
 assert.deepEqual(result.state.party,args.party);assert.equal(result.state.battle,null);assert.deepEqual(result.state.events,[]);
 assert.deepEqual(records().items,itemBefore,'no item ownership, equipment or item values are changed');
 assert.deepEqual(game.read(owner).heroes,before.heroes,'companion progress/UUIDs/gear stay intact');
 const stored=records();assert.deepEqual(game.action(owner,'party-swap-fixture-001','party-formation',args),result);assert.deepEqual(records(),stored,'network retry is idempotent');
 assert.throws(()=>game.action(owner,'party-swap-fixture-001','party-formation',{...args,party:[7]}));
 for(const party of [[],[1,1],[1,2,3,4,5,6],[1,2,3,4,5,6,7],[999],['1'],[1.5]]){const snapshot=records();assert.throws(()=>game.action(owner,'party-invalid-'+JSON.stringify(party),'party-formation',{party,expectedParty:args.party}));assert.deepEqual(records(),snapshot,'invalid party rolls back all changes');}
 const snapshot=records();assert.throws(()=>game.action(owner,'party-stale-fixture-001','party-formation',{party:[1],expectedParty:[1,2,3,4,5]}),/바뀌/);assert.deepEqual(records(),snapshot);
 const reordered=game.action(owner,'party-order-fixture-001','party-formation',{expectedParty:args.party,party:[7,1,2,3,4]});assert.deepEqual(reordered.state.party,[7,1,2,3,4]);
 const solo=game.action(owner,'party-solo-fixture-001','party-formation',{expectedParty:[7,1,2,3,4],party:[1]});assert.deepEqual(solo.state.party,[1]);
 game.transaction(()=>{const s=game.read(owner);s.retiredClasses=['knight'];game.write(owner,s);});
 const retired=records();assert.throws(()=>game.action(owner,'party-retired-fixture-001','party-formation',{party:[1,2],expectedParty:[1]}),/보유/);assert.deepEqual(records(),retired);
 game.transaction(()=>{const s=game.read(owner);s.map='damageboss';s.damageBoss={complete:false};game.write(owner,s);});
 const challenge=records();assert.throws(()=>game.action(owner,'party-challenge-fixture-001','party-formation',{party:[1,7],expectedParty:[1]}),/도전/);assert.deepEqual(records(),challenge);
 console.log('PASS party formation: atomic swap/order/bench, 1–5 members, progress and item preservation, ownership/retirement, stale snapshots, retry idempotency, challenge lock and rollback');
}finally{game.close();fs.rmSync(dir,{recursive:true,force:true});}
