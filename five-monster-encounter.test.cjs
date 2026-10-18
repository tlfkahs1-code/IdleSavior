'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('./engine'),W=require('./world-progression');
let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
const ctx={console};vm.createContext(ctx);for(const file of ['battlefield-layout.js','combat-motion.js','phaser-assets.js','hero-visual-sizes.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
const L=ctx.BattlefieldLayout,M=ctx.CombatMotion,A=ctx.PhaserBattleAssets;
for(const d of W.difficulties)for(const stage of [1,2,5,9,11,15,21,101,149,301,999,49999]){
 const descriptor=W.describe(stage,d.id),state=E.fresh();state.stage=stage;state.map='journey';W.ensure(state);state.adventure.difficulty=d.id;state.adventure.tracks[d.id].stage=stage;state.paused=false;E.tick(state,0);
 const pack=state.battle.enemies;check(pack.length===5,stage+' '+d.id+' spawns five actual server enemies');check(new Set(pack.map(e=>e.key)).size===5,'all five have independent server target IDs');check(pack.every(e=>e.hp>0&&e.hp===e.max),'all five start with real HP');check(state.battle.hp===pack.reduce((n,e)=>n+e.hp,0),'aggregate HP matches the five actual entities');check(E.monsterParty(stage,descriptor).every(m=>m.minStage<=stage),'existing early-game monster gates are preserved');
}
for(const stage of [10,20,30,140,150]){const pack=E.monsterParty(stage,W.describe(stage,'normal'));check(pack.length===3,'region boss and two adds retain their encounter contract');}
for(const map of ['abyss','damageboss']){const s=E.fresh();s.map=map;s.stage=30;s.paused=false;E.tick(s,0);check(s.battle.enemies.length===1,map+' keeps its single-boss contract');}
for(const [key,def]of Object.entries(A.monsters)){
 const h=def.idleBounds.height;
 for(const elite of [false,true])check(Math.abs(M.monsterScale({elite},h,def)*h-58)<1e-8,key+' normal/elite has the same visible body height');
 for(const authoredHeight of [78,106,168,300])check(Math.abs(M.monsterScale({boss:true},h,{...def,bossHeight:authoredHeight})*h-119)<1e-8,key+' boss normalization ignores original atlas padding and species target size');
 const slots=M.formation(M.battleEnemies,0,L),boxes=slots.map(([x,y])=>{const p=L.screenPoint(x,y),k=M.monsterScale({},h,def)*.72,b=def.idleBounds;return {l:p.x+b.left*k,r:p.x+b.right*k,t:p.y+b.top*k,b:p.y+b.bottom*k};});
 for(const box of boxes)check(box.l>410&&box.r<650&&box.t>165&&box.b<322,key+' five normal bodies fit the central opposing side of the battle floor');
 for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){const a=boxes[i],b=boxes[j],area=Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));check(area===0,key+' five normal silhouettes do not overlap');}
}
const old=[[370,-90],[430,-6],[145,-124],[224,-56],[150,9]],width=points=>Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]));check(width(L.party)<width(old)*.8,'party formation is over 20% narrower');check(M.monsterScale({kind:'tutorial_professor'},84)*84===88,'professor NPC size stays unchanged');
console.log('PASS: '+checks+' actual five-enemy spawn, unique target, real HP, stage gate, boss exception, measured size and compact formation checks.');
