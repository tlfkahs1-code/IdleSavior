'use strict';
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{Economy}=require('./economy.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-cleanup-')),game=new Economy(path.join(dir,'game.sqlite'),{now:()=>fixtureClock,rng:()=>.5}),owner='local-player';
try{prepareProfessorAccount(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-bulk-cleanup'});
 game.transaction(()=>{const s=game.read(owner);s.paused=true;game.write(owner,s);});
 const normal=game.createItem(owner,'gear_normal_000','fixture'),magic=game.createItem(owner,'gear_magic_000','fixture'),rare=game.createItem(owner,'gear_rare_000','fixture'),enhanced=game.createItem(owner,'gear_normal_001','fixture'),locked=game.createItem(owner,'gear_magic_001','fixture'),bound=game.createItem(owner,'gear_normal_002','fixture');
 game.db.prepare('UPDATE items SET enhance=10 WHERE id=?').run(enhanced.id);game.db.prepare('UPDATE items SET locked=1 WHERE id=?').run(locked.id);game.db.prepare('UPDATE items SET bound=1 WHERE id=?').run(bound.id);
 const q=game.quote(owner,{mode:'dismantle',grades:['normal','magic'],excludeEnhanced:true});assert(q.rows.some(i=>i.id===normal.id));assert(q.rows.some(i=>i.id===magic.id));for(const i of [rare,enhanced,locked,bound])assert(!q.rows.some(r=>r.id===i.id));assert.equal(q.excluded,3);assert.equal(game.item(owner,normal.id).state,'inventory','preview never consumes equipment');
 const before=game.read(owner).materials.shard;game.action(owner,'cleanup-confirm-001','dismantle',{quoteId:q.id});assert.equal(game.item(owner,normal.id).state,'dismantled');assert.equal(game.item(owner,magic.id).state,'dismantled');assert.equal(game.read(owner).materials.shard,before+q.materials.shard);assert.equal(game.item(owner,enhanced.id).enhance,10);for(const i of [rare,enhanced,locked,bound])assert.equal(game.item(owner,i.id).state,'inventory');
 for(const grades of [[],['normal','normal'],['fake'],['__proto__'],['normal',1]])assert.throws(()=>game.quote(owner,{mode:'sell',grades,excludeEnhanced:true}));assert.throws(()=>game.quote(owner,{mode:'upgrade',grades:['normal']}));assert.throws(()=>game.quote(owner,{mode:'sell',grades:['normal'],excludeEnhanced:'false'}));
 const legacy=game.quote(owner,{mode:'sell',grade:'normal'});assert(legacy.rows.some(i=>i.id===enhanced.id),'legacy single-grade rules are preserved');
 game.transaction(()=>{for(let i=0;i<510;i++)game.createItem(owner,'gear_magic_000','limit-fixture');});const capped=game.quote(owner,{mode:'sell',grades:['normal','magic'],excludeEnhanced:true});assert.equal(capped.count,500);assert(!capped.rows.some(i=>i.id===enhanced.id));
 game.db.prepare('UPDATE items SET locked=1 WHERE id=?').run(capped.rows[0].id);assert.throws(()=>game.action(owner,'cleanup-stale-001','sell',{quoteId:capped.id}));assert.equal(game.item(owner,capped.rows[1].id).state,'inventory');
 console.log('PASS multi-grade cleanup, preview without consumption, +10/locked/bound protection, actual rewards, invalid grades, 500-item limit, stale confirmation and legacy compatibility');
}finally{game.close();fs.rmSync(dir,{recursive:true,force:true});}
