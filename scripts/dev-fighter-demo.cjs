'use strict';
// Fresh isolated account for mission recruitment and animation integration QA.
const path=require('node:path'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {Economy}=require(path.join(root,'economy.cjs')),{createGameServer}=require(path.join(root,'server-v2.cjs'));
const G=require(path.join(root,'stat-growth.js')),W=require(path.join(root,'world-progression.js'));
const {prepareProfessorAccount}=require(path.join(root,'professor-tutorial-test-helper.cjs'));
const port=4191,dir=path.join(root,'work','fighter-demo-'+randomUUID());fs.mkdirSync(dir,{recursive:true});
let clock=Date.now()-100000;const file=path.join(dir,'isolated.sqlite'),game=new Economy(file,{now:()=>clock,rng:()=>.99});
prepareProfessorAccount(game,{advance:n=>clock+=n*1000,keyPrefix:'fighter-mission-art-review'});
game.transaction(()=>{
 const s=game.read('local-player');s.heroes=['warrior','knight','priest','mage'].map((job,i)=>{
  const h={id:i+1,uuid:randomUUID(),job,tier:1,level:25,xp:0,cooldown:2,growth:0,gear:{},skillRanks:{},source:'isolated-fighter-review'};G.initialize(h);return h;
 });
 s.party=[1,2,3,4];s.nextId=5;s.stage=11;s.best=90;s.kills=440;s.map='journey';s.hold=true;s.advance=false;s.paused=false;
 s.unlockedClasses=['warrior','knight','priest','mage'];s.battle=null;s.events=[];s.lastTick=Date.now();W.ensure(s,{fresh:true});game.write('local-player',s);
});
game.now=()=>Date.now();const server=createGameServer({root,game});
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({url:'http://127.0.0.1:'+port+'/',pid:process.pid,dataFile:file,isolated:true,reviewOnly:true,newFighterInitiallyOwned:false})));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
