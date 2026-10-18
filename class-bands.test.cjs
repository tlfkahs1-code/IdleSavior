const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),D=require('./game-data'),E=require('./engine'),R=require('./recruitment.cjs'),{Economy}=require('./economy.cjs'),config=require('./class-release.json');
assert.deepEqual(D.initialClasses.filter(id=>config.released.includes(id)&&D.jobs[id].acquisition==='mission'),['warrior','knight','priest','mage']);
for(const id of D.initialClasses){const j=D.jobs[id];for(const b of j.titleStages)for(let tier=b.minTier;tier<=b.maxTier;tier++)assert.equal(E.title({job:id,tier}),b.name);}
assert.deepEqual([1,4,5,7,8,9].map(tier=>E.title({job:'warrior',tier})),Array(6).fill('검사'));
const file=path.join(__dirname,'work','class-bands-'+Date.now()+'.sqlite'),game=new Economy(file,{now:()=>fixtureClock});const owner='local-player';
try{prepareProfessorAccount(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-class-bands'});
 assert.equal(game.get(owner).state.heroes.length,1);
 game.transaction(()=>{const s=game.read(owner);s.paused=true;s.best=999;s.kills=20;s.progress.bosses=0;game.write(owner,s);});
 assert.throws(()=>game.action(owner,'cleric-before-boss','claim-character',{id:'recruit-priest'}));
 assert.throws(()=>game.action(owner,'archer-reserved','claim-character',{id:'recruit-archer'}));
 game.action(owner,'knight-new-mission','claim-character',{id:'recruit-knight'});
 game.action(owner,'sorcerer-new-mission','claim-character',{id:'recruit-mage'});
 game.transaction(()=>{const s=game.read(owner);s.progress.bosses=1;game.write(owner,s);});
 const result=game.action(owner,'cleric-after-boss','claim-character',{id:'recruit-priest'});
 assert.equal(result.state.heroes.length,4);assert.equal(result.state.gold,720);
 assert.deepEqual(game.action(owner,'cleric-after-boss','claim-character',{id:'recruit-priest'}),result);
 assert.throws(()=>game.action(owner,'cleric-duplicate','claim-character',{id:'recruit-priest'}));
 assert.deepEqual(result.gacha.banners[0].pool,['saint','fallen']);
 const s=game.read(owner);s.heroes.push({id:99,job:'rogue',tier:9,level:300,xp:0});assert.ok(R.owned(s).includes('rogue'));
 console.log('PASS: fixed class names, 4 initial classes, real boss requirement, mission claims, idempotency, reserved acquisition, legacy ownership.');
}finally{game.close();for(const p of [file,file+'-wal',file+'-shm'])if(fs.existsSync(p))fs.unlinkSync(p);}
