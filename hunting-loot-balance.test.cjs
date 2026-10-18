'use strict';
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const B=require('./hunting-loot-rules'),D=require('./loot-rules').install(require('./game-data')),{Economy}=require('./economy.cjs');
for(const map of D.maps)for(const kind of ['normal','elite','boss'])for(const bonus of [0,.5,2,20]){
 const old=Math.min(.85,map.loot*(1+bonus)*(kind==='boss'?1.8:kind==='elite'?1.3:1));
 assert(Math.abs(B.chance(map,bonus,kind)-old*.1)<1e-12,'Every hunting roll is exactly 90% lower');
}
assert(Math.abs(B.partyFind({party:[1,2],heroes:[{id:1,bonuses:{find:.1},itemEffects:{stats:{magic_item_find:40}}},{id:2,bonuses:{find:.2},itemEffects:{stats:{magic_item_find:20}}},{id:3,itemEffects:{stats:{magic_item_find:500}}}]})-.45)<1e-12);
assert.equal(B.partyFind({party:[1],heroes:[{id:1,itemEffects:{stats:{magic_item_find:1000}}}]}),2,'find capped at 200%');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idle-loot-balance-'));const game=new Economy(path.join(dir,'test.sqlite'),{now:()=>fixtureClock,rng:()=>.5}),owner='local-player';
try{prepareProfessorAccount(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-hunting-loot-balance'});
 const map=D.maps.find(m=>m.id==='journey');
 for(const find of [0,50])for(const offset of [-.000001,0,.000001]){
  const s=game.read(owner);s.map='journey';s.heroes[0].itemEffects={stats:{magic_item_find:find},procs:[]};s.heroes[0].bonuses={find:0};s.events=[{}];
  const p=B.chance(map,find/100),sequence=[.99,p+offset,.99,.99,0];game.rng=()=>sequence.length?sequence.shift():.5;
  const before=game.db.prepare('SELECT count(*) AS n FROM items').get().n;
  game.transaction(()=>game.loot(owner,s,1,false,1,[{}]));
  const after=game.db.prepare('SELECT count(*) AS n FROM items').get().n;
  assert.equal(after-before,offset<0?1:0,'Actual server threshold and item-find option');
 }
 // Guaranteed dungeon completion and explicitly granted challenge rewards stay separate.
 const s=game.read(owner);s.map='relic';s.dungeonReward=true;s.events=[{}];game.rng=()=>.99;
 const before=game.db.prepare('SELECT count(*) AS n FROM items').get().n;
 game.transaction(()=>game.loot(owner,s,1,true,10,[{boss:true}]));
 assert.equal(game.db.prepare('SELECT count(*) AS n FROM items').get().n-before,1);
 assert.equal(game.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 console.log('PASS 90% random equipment reduction, actual server boundaries, active-party find/cap, guaranteed dungeon reward, SQLite integrity');
}finally{game.close();fs.rmSync(dir,{recursive:true,force:true});}
