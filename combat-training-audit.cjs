'use strict';
// Trusted local audit. Live SQLite is opened read-only; only cloned states are simulated.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const E=require('./engine.js'),Tree=require('./skill-tree-data.js'),P=require('./skill-progression.cjs'),D=require('./game-data.js');
const release=require('./class-release.json').released;
const clone=x=>JSON.parse(JSON.stringify(x)),round=x=>Math.round(x*100)/100;
function random(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function hero(job,id=1,level=100){return {id,job,level,tier:job==='grandmaster'?10:9,xp:0,growth:0,cooldown:0,skillRanks:{}};}
function invest(h,id,n){const s={heroes:[h]};for(let i=0;i<n;i++)P.invest(s,{heroId:h.id,nodeId:id,expectedRank:h.skillRanks[id]||0});}
function training(h,build){
 h.skillRanks={};
 if(build==='attack30')invest(h,h.job+'_passive_attack',30);
 if(build==='vitality30')invest(h,h.job+'_passive_vitality',30);
 if(build==='focus30'){invest(h,h.job+'_passive_attack',3);invest(h,h.job+'_passive_focus',27);}
 if(build==='active30'){
  const nodes=Tree.definitions(h.job).filter(n=>n.kind==='active'&&n.level<=h.level);let left=30;
  while(left)for(const node of nodes)if(left&&(h.skillRanks[node.id]||0)<node.maxRank){invest(h,node.id,1);left--;}
 }
 if(build==='balanced'){
  let left=Tree.budget(h).earned;
  for(const [suffix,count]of [['attack',75],['focus',75],['vitality',75]]){const n=Math.min(count,left);invest(h,h.job+'_passive_'+suffix,n);left-=n;}
  const nodes=Tree.definitions(h.job).filter(n=>n.kind==='active'&&n.level<=h.level);
  while(left)for(const node of nodes)if(left&&(h.skillRanks[node.id]||0)<node.maxRank){invest(h,node.id,1);left--;}
 }
 return h;
}
function state(heroes,map='damageboss',stage=1){const s=E.fresh();Object.assign(s,{version:2,heroes,party:heroes.map(h=>h.id),map,stage,best:stage,advance:false,paused:false,combatTime:0,damageBoss:{elapsed:0,damage:0}});return s;}
function initializePressure(s,raw=0,period=3){
 E.tick(s,0);const b=s.battle;
 // Keep the actual incoming formula and target selection; use one reproducible, unkillable enemy.
 const enemy={...b.enemies[0],hp:1e14,max:1e14,boss:true,elite:false,element:'physical',resistances:{},nextAttackAt:period,attackPeriod:period,baseAttackPeriod:period,damageScale:raw/(6*1.6*.8)};
 b.enemies=[enemy];b.hp=b.max=enemy.hp;b.boss=true;s.map='training-audit';
}
function simulate(input,seconds,seed=7,{stopOnWipe=true}={}){
 const s=clone(input),rng=random(seed),active=s.party.map(id=>s.heroes.find(h=>h.id===id)),metrics={seconds:0,damage:0,healing:0,reviveHealing:0,shieldGenerated:0,shieldAbsorbed:0,incoming:0,hpLost:0,casts:0,deaths:0,firstDeath:null,wipes:0,clears:0,skills:{},byHero:{}};
 for(const h of active)metrics.byHero[h.id]={job:h.job,damage:0,healing:0,reviveHealing:0,casts:0,aliveSeconds:0};
 for(let i=0;i<seconds&&!s.paused;i++){
  let wiped=false;const oldKills=s.kills;
  E.tick(s,1,e=>{
   metrics.seconds++;metrics.incoming+=e.incoming;metrics.hpLost+=e.retaliation;metrics.shieldAbsorbed+=e.absorbed;
   metrics.shieldGenerated+=e.partyShieldAfterAttacks.reduce((n,v,j)=>n+Math.max(0,v-e.partyShieldAfterOpening[j]),0);
   for(const a of e.attacks){const row=metrics.byHero[a.id];row.damage+=a.damage;metrics.damage+=a.damage;
    if(a.skill){metrics.casts++;row.casts++;metrics.skills[a.skill.name]=(metrics.skills[a.skill.name]||0)+1;
     for(const heal of a.skill.heals||[]){const field=heal.revived?'reviveHealing':'healing';metrics[field]+=heal.amount;row[field]+=heal.amount;}
    }
   }
   for(const fx of e.itemEffects||[]){if(fx.kind==='heal'){metrics[fx.revived?'reviveHealing':'healing']+=fx.amount||0;}if(fx.impacts)metrics.damage+=fx.impacts.reduce((n,hit)=>n+hit.damage,0);}
   for(let j=0;j<active.length;j++){
    if(e.partyHpBefore[j]>0)metrics.byHero[active[j].id].aliveSeconds++;
    if(e.partyHpAfterAttacks[j]>0&&e.partyHpAfter[j]<=0){metrics.deaths++;metrics.firstDeath??=metrics.seconds;}
   }
   wiped=e.partyHpAfter.every(hp=>hp<=0);if(wiped)metrics.wipes++;
  },rng);
  if(s.kills>oldKills)metrics.clears++;
  if(wiped&&stopOnWipe)break;
 }
 metrics.dps=round(metrics.damage/Math.max(1,metrics.seconds));metrics.hps=round(metrics.healing/Math.max(1,metrics.seconds));metrics.shieldPerSecond=round(metrics.shieldAbsorbed/Math.max(1,metrics.seconds));
 return metrics;
}
function readLive(file){const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(file,{readOnly:true});try{return db.prepare('SELECT state FROM accounts').all().map(row=>JSON.parse(row.state));}finally{db.close();}}
function run({liveFile=null}={}){
 const normalized=release.map(job=>{
  const builds=['none','attack30','active30','focus30','vitality30'].map(build=>{
   const h=training(hero(job),build),s=state([h]);const damage=simulate(s,60);
   const pressure=state([clone(h)],'training-audit');initializePressure(pressure,E.stats(hero('warrior')).hp*.2);
   const survival=simulate(pressure,180);
   const support=state([hero('warrior',1),{...clone(h),id:2},hero('mage',3),hero('mage',4),hero('mage',5),hero('mage',6)],'training-audit');initializePressure(support,E.stats(hero('warrior')).hp*.2);
   const party=simulate(support,180);
   return {build,spent:Tree.budget(h).spent,stats:E.stats(h),cooldown:E.skill(h).cooldown,damage,survival,party};
  });return {job,name:D.jobs[job].name,builds};
 });
 const live=liveFile?readLive(liveFile).map(saved=>{
  const sourceHash=crypto.createHash('sha256').update(JSON.stringify(saved)).digest('hex');
  function setup(build){const s=clone(saved);s.paused=false;s.advance=false;s.battle=null;s.damageBoss={elapsed:0,damage:0};s.combatTime=0;
   for(const h of s.heroes){h.cooldown=0;h.skillCursor=0;for(const k of ['attackCharge','lifeCharge','regenCharge','dragonReviveAt','procCooldowns'])delete h[k];if(build==='balanced')training(h,build);}
   return s;
  }
  const builds=['none','balanced'].map(build=>{
   const hunting=setup(build),boss=setup(build);boss.map='damageboss';
   return {build,spent:saved.party.map(id=>Tree.budget(hunting.heroes.find(h=>h.id===id)).spent),damageBoss:simulate(boss,60),hunting:simulate(hunting,180,7,{stopOnWipe:false})};
  });
  if(sourceHash!==crypto.createHash('sha256').update(JSON.stringify(saved)).digest('hex'))throw new Error('Audit mutated input snapshot');
  return {stage:saved.stage,best:saved.best,map:saved.map,party:saved.party.map(id=>{const h=saved.heroes.find(h=>h.id===id);return {job:h.job,level:h.level,tier:h.tier,equippedSlots:Object.keys(h.gear||{}).length,stats:E.stats(h)};}),inputUnchanged:true,builds};
 }):[];
 return {generatedAt:new Date().toISOString(),engineSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'engine.js'))).digest('hex'),method:{normalized:'Lv100, tier9 (Dragon Knight tier10), no gear. Equal 30-SP comparisons allocated by server validation.',damage:'Actual 60-second infinite-boss E.tick judgment; seed7. Not combat-power estimate.',pressure:'Actual E.tick incoming/target/heal/shield on fixed physical enemy: 20% reference fighter HP every3s, up to180s. Same enemy for all classes. Party: fighter front, tested class, four sorcerers.',healing:'Effective HP restoration only; revival separately; no overheal. Shield generated is positive actual barrier increase; absorbed is real incoming shield absorption.',live:'Read-only SQLite snapshot, cloned states only; up to180s at saved stage/map. Balanced allocation is a hypothetical preview; not spent in the live save.',limits:['Controlled short tests, no gear in normalized fixtures','Solo survival is not a full role rating','Not exhaustive PvE, player experience or long-running memory verification']},normalized,live};
}
if(require.main===module){const args=process.argv.slice(2),report=run({liveFile:args[0]||null});if(args[1])fs.writeFileSync(args[1],JSON.stringify(report,null,2)+'\n');for(const row of report.normalized){const base=row.builds[0];console.log(row.job,JSON.stringify(row.builds.map(b=>({build:b.build,dps:b.damage.dps,delta:round((b.damage.dps/base.damage.dps-1)*100),casts:b.damage.casts,soloSurvival:b.survival.seconds,partyFirstDeath:b.party.firstDeath,partyHealing:b.party.healing,partyAbsorbed:b.party.shieldAbsorbed}))));}for(const row of report.live)console.log('live',JSON.stringify(row));}
module.exports={run,simulate,state,hero,training,initializePressure,readLive};
