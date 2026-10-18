'use strict';
const {completeProfessorTutorial}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),os=require('node:os'),fs=require('node:fs'),path=require('node:path'),Rules=require('./enhancement-rules.js'),{Economy}=require('./economy.cjs'),D=require('./game-data.js'),E=require('./engine.js');
assert.deepEqual(Array.from({length:11},(_,i)=>Rules.value(100,i)),[100,150,225,337.5,506.25,1012.5,2025,4050,8100,81000,810000]);
assert.equal(Rules.value(0,10),0);assert.equal(Rules.value(100,50),Rules.value(100,10));
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'enhancement-')),file=path.join(folder,'test.sqlite');let game=new Economy(file,{now:()=>fixtureClock,rng:()=>.5});
try{const owner='local-player';game.action(owner,'enhancement-fixture-starter-choice','starter-select',{job:'warrior'});completeProfessorTutorial(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-enhancement'});const s=game.read(owner),h=s.heroes[0],item=game.createItem(owner,'iron_blade','enhance-fixture',false),base=D.items.iron_blade.attack;game.db.prepare("UPDATE items SET state='equipped',bound=1 WHERE id=?").run(item.id);h.gear={weapon:item.id};const original=game.item(owner,item.id).options;
for(let step=0;step<=10;step++){game.db.prepare('UPDATE items SET enhance=? WHERE id=?').run(step,item.id);game.bonuses(owner,s);assert.equal(h.flatAttack,Rules.value(base,step));assert(Number.isFinite(E.stats(h).attack));assert.equal(game.item(owner,item.id).options,original);assert.equal(game.item(owner,item.id).id,item.id);}
game.write(owner,s);game.close();game=new Economy(file,{now:()=>fixtureClock});const saved=game.read(owner);game.bonuses(owner,saved);assert.equal(saved.heroes[0].flatAttack,Rules.value(base,10));assert.equal(game.item(owner,item.id).enhance,10);
console.log('PASS enhancement: cumulative multipliers and tenfold final steps; real equipped server stats through +10, finite combat stats, UUID/options and restart persistence');
}finally{game.close();fs.rmSync(folder,{recursive:true,force:true});}
