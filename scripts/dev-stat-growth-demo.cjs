'use strict';
// Fresh disposable account only. Never opens or copies the real account DB.
const path=require('node:path'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..'),{Economy}=require(path.join(root,'economy.cjs')),{createGameServer}=require(path.join(root,'server-v2.cjs')),G=require(path.join(root,'stat-growth.js'));
const {prepareProfessorAccount}=require(path.join(root,'professor-tutorial-test-helper.cjs'));
const port=Number(process.env.GROWTH_DEMO_PORT||4186);if(!Number.isInteger(port)||port<1024||[4177,4178].includes(port))throw Error('Use a separate test port.');
const resume=process.env.GROWTH_DEMO_DB,dir=resume?path.dirname(path.resolve(resume)):path.join(root,'work','stat-growth-demo-'+randomUUID()),file=path.join(dir,'isolated.sqlite');
if(resume&&(!dir.startsWith(path.join(root,'work','stat-growth-demo-'))||path.resolve(resume)!==file||!fs.existsSync(file)))throw Error('Only an existing isolated growth demo DB may be resumed.');
fs.mkdirSync(dir,{recursive:true});let setupClock=resume?Date.now():Date.now()-100000;const game=new Economy(file,{now:()=>setupClock,rng:()=>.99});
if(!resume){prepareProfessorAccount(game,{advance:n=>setupClock+=n*1000,keyPrefix:'growth-demo-professor'});
game.transaction(()=>{const s=game.read('local-player'),first=s.heroes[0];s.heroes=['warrior','knight','priest','mage','shaman','saint','fallen'].map((job,index)=>{
 const hero={id:index+1,uuid:index===0?first.uuid:randomUUID(),job,level:['saint','fallen'].includes(job)?60:100,tier:['saint','fallen'].includes(job)?4:5,xp:23,cooldown:0,gear:index===0?first.gear:{},skillRanks:{},source:'isolated-growth-demo'};
 G.initialize(hero,{legacy:true});return hero;
});s.nextId=8;s.party=[1,2,3,4,5];s.gold=12345;s.paused=true;s.best=100;s.battle=null;s.events=[];s.lastTick=Date.now();game.write('local-player',s);});}game.now=()=>Date.now();
const server=createGameServer({root,game});server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({url:'http://localhost:'+port+'/',dataFile:file,isolated:true})));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
