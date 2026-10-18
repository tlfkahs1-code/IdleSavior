'use strict';
// Disposable real-server art review. Never opens a live account database.
const path=require('node:path'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {Economy}=require(path.join(root,'economy.cjs')),{createGameServer}=require(path.join(root,'server-v2.cjs'));
const G=require(path.join(root,'stat-growth.js')),W=require(path.join(root,'world-progression.js'));
const {prepareProfessorAccount}=require(path.join(root,'professor-tutorial-test-helper.cjs'));
// Separate loopback host keeps this review cookie out of the 4177/4186 accounts.
const host='127.0.0.2',port=4189,dir=path.join(root,'work','knight-basic-demo-'+randomUUID());fs.mkdirSync(dir,{recursive:true});
let clock=Date.now()-100000;const file=path.join(dir,'isolated.sqlite'),game=new Economy(file,{now:()=>clock,rng:()=>.99});
prepareProfessorAccount(game,{advance:n=>clock+=n*1000,keyPrefix:'knight-basic-art-review'});
game.transaction(()=>{
 const s=game.read('local-player');s.heroes=['knight','warrior','mage','saint','fallen'].map((job,i)=>{
  const h={id:i+1,uuid:randomUUID(),job,tier:4,level:60,xp:0,cooldown:i===0?5:2,growth:0,gear:{},skillRanks:{},source:'isolated-knight-art-review'};
  G.initialize(h);return h;
 });
 s.party=[1,2,3,4,5];s.nextId=6;s.stage=11;s.best=59;s.map='journey';s.hold=true;s.advance=false;s.paused=false;
 s.battle=null;s.events=[];s.lastTick=Date.now();W.ensure(s,{fresh:true});game.write('local-player',s);
});
game.now=()=>Date.now();
const server=createGameServer({root,game});
// The shared handler recognizes localhost/127.0.0.1. Only this exact isolated
// origin is translated; other origins retain the shared handler's rejection.
server.prependListener('request',req=>{if(req.headers.origin==='http://'+host+':'+port)req.headers.origin='http://127.0.0.1:'+port;});
server.listen(port,host,()=>console.log(JSON.stringify({url:'http://'+host+':'+port+'/',pid:process.pid,dataFile:file,isolated:true,reviewOnly:true})));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
