'use strict';
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1234567890;
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),os=require('node:os');
const E=require('./engine'),D=require('./game-data'),M=require('./rpg-character-motion'),R=require('./recruitment.cjs'),release=require('./class-release.json');
const ctx={Image:class{},globalThis:null};ctx.globalThis=ctx;vm.createContext(ctx);for(const p of ['phaser-assets.js','rpg-character-config.js','rpg-character-assets.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx);
let count=0;
for(const job of ['paladin','shaman']){
 assert(release.released.includes(job));assert.equal(D.jobs[job].acquisition,'mission');assert.equal(D.jobs[job].titles.length,9);assert.equal(D.skills[job].spells.length,5);
 const def=ctx.PhaserBattleAssets.heroes['rpg:'+job];assert.equal(def.reverseFacing,job==='paladin');
 for(const [name,c] of Object.entries(M.clips(job))){let t=0;for(let i=0;i<c.frame_count;i++){assert.equal(M.frame(job,name,t),i);assert.equal(M.frame(job,name,t+c.durations_ms[i]-.01),i);const f=def.actions[name][i];assert.equal(f.duration,c.durations_ms[i]);assert.deepEqual([...f.origin],[.5,232/256]);assert.equal(f.scale,def.actions.idle[0].scale);t+=c.durations_ms[i];count++;}assert.equal(M.frame(job,name,t),c.loop?0:c.frame_count-1);}
 for(let cursor=0;cursor<5;cursor++){
  const s=E.fresh();s.version=2;s.stage=10;s.heroes=[job,'warrior'].map((job,i)=>({...E.fresh().heroes[0],id:i+1,job,level:100,tier:1,cooldown:i?100:0,skillCursor:cursor,flatHp:5000}));s.party=[1,2];s.battle=null;E.tick(s,0);for(const e of s.battle.enemies)e.hp=e.max=1e10;s.battle.hp=s.battle.max=s.battle.enemies.reduce((n,e)=>n+e.hp,0);s.battle.partyHp=s.heroes.map(h=>Math.floor(E.stats(h).hp*.5));let event;E.tick(s,1,e=>event=e,()=>.99);const a=event.attacks[0];assert.equal(a.skill.animation,D.skills[job].spells[cursor].animation);assert.equal(s.heroes[0].skillCursor,cursor+1);if(a.skill.healing)assert(a.skill.heals.length);if(a.skill.shield)assert.equal(a.skill.shields.length,2);if(a.skill.curse)assert.equal(s.battle.cursePower,a.skill.curse);
  const before=JSON.stringify(event),duration=M.packetDuration(event,900);const packet={...event,start:0,duration,token:cursor+1};const clock=.48*duration,memory=new Map(),q={x:100,moving:false},journey={moving:false,camera:0};const pose=M.pose(s.heroes[0],q,packet,event.partyHpAfterAttacks[0],clock,memory,journey);assert.equal(pose.state,a.skill.animation);assert.equal(pose.frame,cursor===4?10:6);assert.equal(JSON.stringify(event),before,'visual sampler cannot apply duplicate damage');
  const dead=M.pose(s.heroes[0],q,null,0,clock,memory,journey);assert.equal(dead.frame,0);assert.equal(M.pose(s.heroes[0],q,null,0,clock+5000,memory,journey).frame,11,'death stays on final pose');assert.equal(M.pose(s.heroes[0],q,null,100,clock+5100,memory,journey).state,'idle','server revival permits leaving death');
 }
}
assert.equal(count,268);assert.equal(ctx.PhaserBattleAssets.atlases.filter(a=>a.texture.startsWith('rpg-')).length,48);
for(const a of ctx.PhaserBattleAssets.atlases.filter(a=>a.texture.startsWith('rpg-'))){assert(fs.existsSync(a.png));const j=JSON.parse(fs.readFileSync(a.atlas));assert(Object.keys(j.frames).length>=6);}
const {Economy}=require('./economy.cjs'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'rpg-recruit-')),g=new Economy(path.join(dir,'test.sqlite'),{now:()=>fixtureClock});
try{prepareProfessorAccount(g,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-rpg-character'});const s=g.read('local-player');s.heroes[0].level=30;s.best=60;s.kills=260;g.write('local-player',s);for(const job of ['paladin','shaman']){const m=R.missions(s,release).find(m=>m.job===job);assert(m.ready);g.action('local-player','recruit-'+job,'claim-character',{id:m.id});const next=g.read('local-player');assert(next.heroes.some(h=>h.job===job));assert(R.owned(next).includes(job));assert.throws(()=>R.validate(next,release,m.id),/이미/);}}
finally{g.close();assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));assert(path.basename(dir).startsWith('rpg-recruit-'));fs.rmSync(dir,{recursive:true,force:true});}
console.log('PASS RPG pack: 268 authored poses / 48 native atlases, fixed pivot/scale, 10 skill strikes at server phase .48, heal/shield/curse/death/revival, one-time recruitment.');
