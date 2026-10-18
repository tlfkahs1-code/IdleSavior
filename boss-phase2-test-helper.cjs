'use strict';

const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Economy}=require('./economy.cjs'),Boss=require('./boss-attempts.cjs');
const Inventory=require('./inventory-economy.cjs'),D=require('./game-data.js');
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
const owner='local-player';
function createFixture({strong=false,jobs=['warrior','knight','priest','paladin','shaman'],level=70}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-boss-phase2-')),file=path.join(dir,'fixture.sqlite');let now=1000000,game=new Economy(file,{now:()=>now,rng:()=>.99});
 const context={executionId:randomUUID(),sessionId:'phase2-test-auth'};
 prepareProfessorAccount(game,{advance:seconds=>{now+=seconds*1000;},keyPrefix:'phase2-professor'});
 // Durability-only boundary data in a new OS-temp DB allows both timed patterns
 // to execute. No boss HP, outcome, completion, currency or school goal is set.
 game.transaction(()=>{
  const s=game.read(owner),first=s.heroes[0];s.heroes=jobs.map((job,index)=>({...(index===0?first:{}),id:index+1,uuid:index===0?first.uuid:randomUUID(),job,level:strong?200:level,tier:strong?9:1,xp:0,growth:0,cooldown:0,skillCursor:0,gear:{},skillRanks:{}}));
  if(!strong){
   const [definition,item]=Object.entries(D.items).find(([,d])=>d.slot==='armor');
   for(const h of s.heroes){const row=Inventory.createItem(game,owner,definition,'phase2-boundary-armor',false);game.db.prepare("UPDATE items SET options=?,state='equipped' WHERE id=?").run(JSON.stringify({hp:100000}),row.id);h.gear[item.slot]=row.id;}
  }
  s.party=s.heroes.map(h=>h.id);s.nextId=s.heroes.length+1;s.map='journey';s.stage=3;s.best=100;s.paused=true;s.hold=true;s.battle=null;s.events=[];s.lastTick=now;
  for(const track of Object.values(s.adventure.tracks)){track.stage=3;track.cleared=99;}
  game.write(owner,s);
 });
 const ctx={owner,dir,file,context,get game(){return game;},get now(){return now;},advance(ms){now+=ms;},
  request(verb,args={},key=randomUUID(),identity=context){return game.action(owner,key,'boss-attempt',{verb,...args},identity);},
  state(identity=context){return game.get(owner,identity);},stored(id){return Boss.read(game,owner,id);},
  tick(id,ms=1000){now+=ms;return ctx.request('heartbeat',{attemptId:id}).bossAttempt;},
  enter(manualSkills=[]){return ctx.request('enter',{stage:strong?10:100,difficulty:strong?'normal':'hell',manualSkills}).bossAttempt;},
  reserve(heroId=1,skillId){const h=game.read(owner).heroes.find(h=>h.id===heroId);return {heroId,heroUuid:h.uuid,skillId:skillId||h.job+'_skill_3'};},
  manual(run,choice,targetId=run.battle.enemies[0].key,patternId){return {attemptId:run.attemptId,...choice,targetId,...(patternId?{patternId}:{})};},
  until(run,predicate,max=60){let current=run;for(let i=0;i<max&&!predicate(current);i++){assert.equal(current.status,'ACTIVE');current=ctx.tick(run.attemptId);}assert(predicate(current),'requested natural combat state was reached');return current;},
  reopen(){game.close();game=new Economy(file,{now:()=>now,rng:()=>.99});},
  close(){if(game.db.isOpen)game.close();assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});}
 };
 ctx.state();return ctx;
}
function fixture(run,options){const ctx=createFixture(options);try{return run(ctx);}finally{ctx.close();}}
module.exports={createFixture,fixture};
