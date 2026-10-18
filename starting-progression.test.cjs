const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('./engine');
const D=require('./game-data');
const P=require('./progression.cjs');
const {Economy}=require('./economy.cjs');
const {completeProfessorTutorial}=require('./professor-tutorial-test-helper.cjs');
let now=500000;
function temp(name){return path.join(__dirname,'work',name+'-'+Date.now()+'.sqlite');}
function remove(file){for(const f of [file,file+'-wal',file+'-shm'])if(fs.existsSync(f))fs.unlinkSync(f);}
for(const job of D.classLibrary){let prior=null;for(let tier=1;tier<=9;tier++){const stats=E.stats({id:1,job,tier,level:60,xp:0,cooldown:0});if(prior){assert(stats.attack>prior.attack,job+' attack rises at tier '+tier);assert(stats.hp>prior.hp,job+' HP rises at tier '+tier);}prior=stats;}}
for(const key of ['attack','hp']){const one=E.stats({id:1,job:'warrior',tier:1,level:60})[key],two=E.stats({id:1,job:'warrior',tier:2,level:60})[key];assert(two/one<1.06,'one tier adds only a small '+key+' increase');}
for(const job of ['saint','fallen']){assert.equal(D.jobs[job].startingTier,4);assert.equal(D.jobs[job].startingLevel,D.upgradeLevels[3]);assert.equal(P.automaticTier({job,tier:1,level:1}),4);const restored=E.load(JSON.stringify({...E.fresh(),heroes:[{id:7,job,tier:1,level:1,xp:19,cooldown:2}]}),now);assert.deepEqual([restored.heroes[0].tier,restored.heroes[0].level,restored.heroes[0].xp],[4,60,19]);}
const gachaUi=fs.readFileSync(path.join(__dirname,'gacha-ui.js'),'utf8');assert(gachaUi.includes('tier:j.startingTier||1,level:j.startingLevel||1'),'class gallery previews use the actual starting tier');assert(gachaUi.includes("j.startingTier+'단 Lv.'+j.startingLevel+' 시작'"),'hidden saint class cards disclose their starting tier and level');const gachaHtml=fs.readFileSync(path.join(__dirname,'game-v2.html'),'utf8');assert(gachaHtml.includes('id="summon-start-info"'),'summon result caption is dynamic');assert(gachaUi.includes('카드에 표시된 단계와 레벨로 합류합니다.'),'summon result no longer claims every hero starts at tier one');
const playFile=temp('starting-progression-play');let play=new Economy(playFile,{now:()=>now,rng:()=>0});
try{
 play.action('local-player','starting-progression-starter-choice','starter-select',{job:'warrior'});completeProfessorTutorial(play,{advance:seconds=>{now+=seconds*1000;},keyPrefix:'starting-tier-test'});
 play.transaction(()=>{const s=play.read('local-player');s.gold=10000;s.paused=true;play.write('local-player',s);});
 let result=play.action('local-player','starting-progression-draw-saint','summon',{banner:'hidden'});let saint=result.state.heroes.at(-1);assert.deepEqual([saint.job,saint.tier,saint.level],['saint',4,60]);
 result=play.action('local-player','starting-progression-draw-fallen','summon',{banner:'hidden'});let fallen=result.state.heroes.at(-1);assert.deepEqual([fallen.job,fallen.tier,fallen.level],['fallen',4,60]);
 assert.equal(result.state.heroes[0].tier,1,'existing starter stays unchanged');
}finally{play.close();remove(playFile);}
const legacyFile=temp('starting-progression-legacy');let legacy=new Economy(legacyFile,{now:()=>now});
try{
 legacy.action('local-player','legacy-tier-starter-choice','starter-select',{job:'warrior'});completeProfessorTutorial(legacy,{advance:seconds=>{now+=seconds*1000;},keyPrefix:'legacy-tier-test'});
 legacy.transaction(()=>{const s=legacy.read('local-player');s.paused=true;s.gold=321;s.kills=17;s.progress.evolutions=6;s.progress.highestTier=2;s.battle={stage:4};s.events=[{sequence:4}];s.heroes.push({id:2,uuid:'legacy-saint-uuid',job:'saint',tier:1,level:1,xp:53,cooldown:2,gear:{weapon:'old-item'},source:'legacy',skillRanks:{saint_passive_attack:2}},{id:3,uuid:'legacy-fallen-uuid',job:'fallen',tier:2,level:30,xp:71,cooldown:1,gear:{orb:'old-orb'},source:'legacy'});s.nextId=4;legacy.write('local-player',s);});
 let migrated=legacy.get('local-player').state;const saint=migrated.heroes.find(h=>h.uuid==='legacy-saint-uuid'),fallen=migrated.heroes.find(h=>h.uuid==='legacy-fallen-uuid');
 assert.deepEqual([saint.tier,saint.level,saint.xp,saint.uuid,saint.gear.weapon,saint.source],[4,60,53,'legacy-saint-uuid','old-item','legacy']);assert.equal(saint.skillRanks.saint_passive_attack,2);assert.equal(saint.skillPoints.available,57);
 assert.deepEqual([fallen.tier,fallen.level,fallen.xp,fallen.uuid,fallen.gear.orb],[4,60,71,'legacy-fallen-uuid','old-orb']);assert.equal(migrated.gold,321);assert.equal(migrated.kills,17);assert.equal(migrated.progress.evolutions,6);assert.equal(migrated.progress.highestTier,4);assert.equal(migrated.battle,null);assert.deepEqual(migrated.events,[]);
 assert.equal(legacy.db.prepare("SELECT count(*) AS n FROM ledger WHERE owner=? AND type='hero_starting_progression'").get('local-player').n,2);legacy.get('local-player');assert.equal(legacy.db.prepare("SELECT count(*) AS n FROM ledger WHERE owner=? AND type='hero_starting_progression'").get('local-player').n,2,'migration is idempotent');
 legacy.close();legacy=new Economy(legacyFile,{now:()=>now});migrated=legacy.get('local-player').state;assert.deepEqual(migrated.heroes.filter(h=>['saint','fallen'].includes(h.job)).map(h=>[h.tier,h.level]),[[4,60],[4,60]],'migration persists after reopening the isolated account database');
}finally{legacy.close();remove(legacyFile);}
const leveling=E.fresh(),hero=leveling.heroes[0];E.simulate(leveling,120);assert(leveling.kills>0);assert(hero.level>1,'normal battle kills grant experience and level up');assert(hero.xp>=0&&hero.xp<E.need(hero),'XP remainder stays below the next-level threshold');
console.log('PASS: modest monotonic tier stats for every class; saint/fallen start and legacy migration at tier 4/Lv.60; preserved records/idempotency/reconnect; normal battle XP level-up');


