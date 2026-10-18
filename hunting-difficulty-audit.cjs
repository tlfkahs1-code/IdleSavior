/* Short, reproducible five-person combat audit. In-memory fixtures only. */
'use strict';
const E=require('./engine.js'),W=require('./world-progression.js'),P=require('./progression.cjs');
const jobs=['knight','warrior','mage','priest','high_priest'];
function seeded(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
function fixture({stage=30,difficulty='normal',level=15,tier=2,basicBonuses=false}={}){
 const s=E.fresh();s.heroes=jobs.map((job,i)=>({id:i+1,job,tier,level,xp:0,growth:0,cooldown:2+i%3,gear:{},...(basicBonuses?{attackPct:.25,hpPct:.25}:{})}));s.party=s.heroes.map(h=>h.id);s.nextId=6;s.map='journey';s.stage=stage;s.best=Math.max(100,stage);s.hold=true;s.advance=false;W.ensure(s);s.adventure.tracks[difficulty].cleared=stage;W.select(s,{difficulty,stage,hold:true});return s;
}
function encounter(args,seed=51){
 const s=fixture(args),rng=seeded(seed);E.tick(s,0);const initial=s.battle,initialGold=s.gold,initialXp=s.heroes.reduce((n,h)=>n+h.xp,0),enemyHp=initial.max,firstEnemyHp=initial.enemies[0].max,damageScale=initial.enemies[0].damageScale;let incoming=0,wipes=0,casts=0,firstClear=null,lastHp=[];
 for(let seconds=1;seconds<=180;seconds++){
  E.tick(s,1,e=>{incoming+=e.incoming||0;casts+=e.attacks.filter(a=>a.skill).length;lastHp=e.partyHpAfter;if(lastHp.every(hp=>hp<=0))wipes++;},rng);
  if(s.kills){firstClear=seconds;break;}
 }
 return {...args,seed,party:s.party.length,enemyHp,firstEnemyHp,damageScale,clearSeconds:firstClear,wipes,incoming,alive:lastHp.filter(hp=>hp>0).length,gold:s.gold-initialGold,xp:s.heroes.reduce((n,h)=>n+h.xp,0)-initialXp,casts,lastEnemyHp:firstClear?0:s.battle.hp,stats:s.heroes.map(h=>({job:h.job,...E.stats(h)}))};
}
function progression(args,seconds=120){
 const s=fixture(args),rng=seeded(51),start=args.stage,gold=s.gold;s.hold=false;s.advance=true;let wipes=0;
 for(let t=0;t<seconds;t++){
  const kills=s.kills;E.tick(s,1,e=>{if(e.partyHpAfter.every(hp=>hp<=0))wipes++;},rng);
  if(s.kills>kills)for(const hero of s.heroes){const tier=P.automaticTier(hero);if(hero.tier!==tier){hero.tier=tier;s.battle=null;}}
 }
 return {...args,seconds,fromStage:start,toStage:s.stage,kills:s.kills,wipes,gold:s.gold-gold,levels:s.heroes.map(h=>h.level),tiers:s.heroes.map(h=>h.tier),travelSerial:s.adventure.travelSerial};
}
function audit(){
 const scenarios=[{stage:1,level:1,tier:1},{stage:5,level:1,tier:1},{stage:10,level:1,tier:1},{stage:25,level:15,tier:2},{stage:30,level:15,tier:2},{stage:55,level:35,tier:3},{stage:60,level:35,tier:3},{stage:95,level:60,tier:4},{stage:100,level:60,tier:4}];
 return {assumptions:{party:jobs,partySize:5,gear:'none',schoolBonuses:'none',secondsPerEncounter:180,seeds:[23,51,97],progression:'120-second advance runs using engine XP and the same server automatic tier rule, fixed seed 51',lateBonuses:'a separate comparison adds 25% attack/HP only; no gear, procs or skill investment',scope:'isolated in-memory engine encounters; not a complete progression or production economy simulation'},difficulties:W.difficulties,encounters:scenarios.flatMap(args=>W.difficulties.flatMap(d=>[23,51,97].map(seed=>encounter({...args,difficulty:d.id},seed)))),progression:[{stage:21,level:15,tier:2},{stage:51,level:35,tier:3},{stage:91,level:60,tier:4}].flatMap(args=>W.difficulties.map(d=>progression({...args,difficulty:d.id}))),lateEncounters:[500,5000,50000].flatMap(stage=>[false,true].flatMap(basicBonuses=>W.difficulties.map(d=>encounter({stage,level:300,tier:9,basicBonuses,difficulty:d.id},51))))};
}
if(require.main===module)console.log(JSON.stringify(audit(),null,2));
module.exports={jobs,seeded,fixture,encounter,progression,audit};
