/* Reproducible progression audit. Temporary SQLite only; never opens data/. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{Economy}=require('./economy.cjs'),E=require('./engine'),D=require('./game-data'),P=require('./progression.cjs'),Recruitment=require('./recruitment.cjs');
function rng(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
function simulate({seconds=3600,team=false,gear=false,seed=51}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-balance-'));let time=1000,operations=0,previousLevel=1;const game=new Economy(path.join(dir,'audit.sqlite'),{now:()=>time,rng:rng(seed)}),owner='local-player',samples=[],milestones=[];
 try{
  for(let elapsed=10;elapsed<=seconds;elapsed+=10){time=1000+elapsed*1000;let result=game.get(owner),s=result.state;
   if(team){for(const m of Recruitment.missions(s,game.releaseConfig).filter(m=>m.ready)){game.action(owner,'audit-recruit-'+(++operations),'claim-character',{id:m.id});}s=game.read(owner);const party=['warrior','mage','priest'].map(job=>s.heroes.find(h=>h.job===job)).filter(Boolean).map(h=>h.id);if(party.length>1&&party.join(',')!==s.party.join(',')){game.transaction(()=>{s.party=party;s.battle=null;game.write(owner,s);});}}
   if(gear&&elapsed%60===0){s=game.read(owner);const candidates=game.db.prepare("SELECT * FROM items WHERE owner=? AND state='inventory' ORDER BY created DESC LIMIT 80").all(owner);for(const h of s.heroes.filter(h=>s.party.includes(h.id)))for(const slot of Object.keys(require('./loot-rules').slots)){const choices=candidates.filter(i=>D.items[i.definition]?.slot===slot&&D.items[i.definition].level<=h.level);let best=null,score=0;for(const i of choices){if(game.item(owner,i.id).state!=='inventory')continue;const c=game.compare(owner,i.id,h.id),delta=(c.after.attack-c.before.attack)+(c.after.hp-c.before.hp)*.12;if(delta>score){score=delta;best=i;}}if(best&&game.item(owner,best.id).state==='inventory')game.action(owner,'audit-equip-'+(++operations),'equip',{heroId:h.id,itemId:best.id});}}
   s=game.read(owner);const hero=s.heroes[0];if(hero.level>previousLevel){for(const level of D.upgradeLevels.filter(l=>l>previousLevel&&l<=hero.level))milestones.push({level,seconds:elapsed,tier:P.automaticTier({...hero,level})});previousLevel=hero.level;}
   if([60,300,900,1800,3600,7200,14400,28800].includes(elapsed)||elapsed===seconds)samples.push({seconds:elapsed,stage:s.stage,best:s.best,kills:s.kills,gold:s.gold,level:hero.level,tier:hero.tier,attack:E.stats(hero).attack,hp:E.stats(hero).hp,party:s.party.length,shard:s.materials.shard,essence:s.materials.essence,sunstone:s.materials.sunstone});
  }
  return {assumptions:{seconds,team,gear,seed,automaticHiddenSummons:false,upgrades:false,promotions8And9:false,selection:'Warrior, mage, priest when mission requirements are met; every 60s replace eligible gear in all ten slots if attack + 12% HP improves; no real saves'},samples,milestones};
 }finally{game.close();fs.rmSync(dir,{recursive:true,force:true});}
}
function costs(){return {experienceToLevel:Object.fromEntries([10,30,60,100,150,200,240,300].map(level=>{let total=0;for(let l=1;l<level;l++)total+=E.need({level:l});return [level,total];})),upgradeExample:[1,10].map(step=>({step,gold:(100+20*4)*step,shard:step*2,essence:Math.floor(step/3)})),firstUniquePerKill:.28*(1-.035)*.003,firstSetPerKill:.28*.035};}
if(require.main===module){const seconds=Number(process.argv[2]||3600);if(!Number.isInteger(seconds)||seconds<60||seconds>28800)throw Error('Seconds must be between 60 and 28800');console.log(JSON.stringify({costs:costs(),scenarios:[simulate({seconds}),simulate({seconds,team:true,gear:true})]},null,2));}
module.exports={simulate,costs,rng};
