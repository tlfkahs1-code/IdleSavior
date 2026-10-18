'use strict';
// Real engine and HTTP handler with a disposable, deliberately durable art fixture.
// This helper never reads or writes the production or existing test account DB.
const path=require('node:path'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {Economy}=require(path.join(root,'economy.cjs')),{createGameServer}=require(path.join(root,'server-v2.cjs'));
const G=require(path.join(root,'stat-growth.js')),W=require(path.join(root,'world-progression.js')),E=require(path.join(root,'engine.js'));
const {prepareProfessorAccount}=require(path.join(root,'professor-tutorial-test-helper.cjs'));
const host='127.0.0.3',port=4190,dir=path.join(root,'work','dragon-reborn-demo-'+randomUUID());fs.mkdirSync(dir,{recursive:true});
let clock=Date.now()-100000;const file=path.join(dir,'isolated.sqlite'),game=new Economy(file,{now:()=>clock,rng:()=>.99});
prepareProfessorAccount(game,{advance:n=>clock+=n*1000,keyPrefix:'dragon-reborn-art-review'});
game.transaction(()=>{
 const s=game.read('local-player');s.heroes=['grandmaster','saint','fallen','shaman','warrior'].map((job,i)=>{
  const h={id:i+1,uuid:randomUUID(),job,tier:job==='grandmaster'?10:9,level:90,xp:0,cooldown:i===0?0:2,skillCursor:0,growth:0,gear:{},skillRanks:{},source:'isolated-dragon-art-review'};
  G.initialize(h);return h;
 });
 s.party=[1,2,3,4,5];s.nextId=6;s.stage=11;s.best=59;s.map='journey';s.hold=true;s.advance=false;s.paused=false;
 s.battle=null;s.events=[];s.lastTick=Date.now();W.ensure(s,{fresh:true});
 E.tick(s,0,undefined,()=>.99);
 // Only fixture durability differs. All attacks, skills, timers and VFX events
 // still originate from the unchanged engine. No reward is fabricated.
 for(const e of s.battle.enemies){e.hp=e.max=1000000000;e.hpBefore=e.hp;}
 s.battle.hp=s.battle.max=s.battle.enemies.reduce((n,e)=>n+e.hp,0);
 game.write('local-player',s);
});
game.now=()=>Date.now();
const server=createGameServer({root,game});
server.prependListener('request',req=>{if(req.headers.origin==='http://'+host+':'+port)req.headers.origin='http://127.0.0.1:'+port;});
server.listen(port,host,()=>console.log(JSON.stringify({url:'http://'+host+':'+port+'/',pid:process.pid,dataFile:file,isolated:true,reviewOnly:true,durableMonsterFixture:true})));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
