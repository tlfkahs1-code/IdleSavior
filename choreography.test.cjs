'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.resolve(process.argv[2]||__dirname),M=require(path.join(dir,'combat-motion')),E=require(path.join(dir,'engine')),A=require(path.join(dir,'phaser-assets'));
for(const [job,keys] of [['saint',['saint:1','saint:2','saint:3','saint:high']],['fallen',['fallen:1','fallen:2','fallen:3','fallen:4','fallen:5','fallen:6','fallen:7','fallen:high']]]){
 for(const key of keys){const def=A.heroes[key];assert(def,job+' has an asset definition for '+key);for(const [action,frames]of Object.entries(def.actions||{}))for(const frame of frames){assert(['left','right'].includes(frame.sourceFacing),key+' '+action+' records original artwork direction');for(const targetLeft of [false,true]){const flip=M.heroFacingFlip({job},targetLeft,def.reverseFacing,frame.authoredFlip,frame.sourceFacing),displayedLeft=(Number(frame.sourceFacing==='left')^Number(!!frame.authoredFlip)^Number(flip))===1;assert.equal(displayedLeft,targetLeft,key+' '+action+' source, baked and runtime mirroring face the target');}}}
 assert.equal(M.heroFacingFlip({job},false,true,false),true,job+' honors explicit reverseFacing metadata');
}
for(const job of ['saint','fallen']){const def=A.heroes[job+':2'],flip=action=>{const frame=def.actions[action][0];return M.heroFacingFlip({job},false,def.reverseFacing,frame.authoredFlip,frame.sourceFacing);};assert.equal(flip('idle'),true,job+' tier2 left-facing idle must be mirrored');assert.equal(flip('walk'),false,job+' tier2 walk was already normalized in the atlas');assert.equal(flip('attack'),false,job+' tier2 right-facing attack must not be mirrored');}
assert.deepEqual(A.heroes['saint:high'].actions.attack.map(f=>M.heroFacingFlip({job:'saint'},false,undefined,f.authoredFlip,f.sourceFacing)),[true,true,true,false,false,false,false,true],'high Saint windup/strike/recovery frames keep the same facing');
assert.equal(M.heroFacingFlip({job:'warrior'},false,undefined,false),false,'other authored hero direction is preserved');
assert.equal(M.heroFacingFlip({job:'warrior'},false,undefined,true),true,'other jobs keep their per-frame authored flip behavior');
assert(fs.readFileSync(path.join(dir,'phaser-battle.js'),'utf8').includes('def?.reverseFacing,a.authoredFlip,a.sourceFacing)'),'Phaser renderer applies the final selected frame direction');
const h={id:1,job:'warrior'},home=[278,340],focus=[510,316];
for(const target of [2,1]){
 const event={attacks:[{id:1,job:'warrior',damage:10}],target,incoming:4,retaliation:4};
 for(let step=0;step<=100;step++)assert.equal(M.hero(h,0,step/100,event,home,focus,E).facing,'right','combat cycle keeps facing the enemy at phase '+step);
 const arrived=M.hero(h,0,.28,event,home,focus,E);
 for(let step=28;step<=67;step++){
  const q=M.hero(h,0,step/100,event,home,focus,E);
  assert.equal(q.x,arrived.x,'finish the strike and recovery before returning');
  assert.equal(q.y,arrived.y,'attack feet stay anchored');
  assert(!q.moving,'walk animation cannot interrupt an active strike');
 }
 const returning=M.hero(h,0,target===1?.95:.80,event,home,focus,E);
 assert(returning.x<arrived.x&&returning.x>home[0]);
 assert.equal(returning.facing,'right','return walk keeps facing the enemy while backpedaling');
 assert.equal(M.hero(h,0,1,event,home,focus,E).x,home[0]);
}
const e={key:'goblin',kind:'goblin',hp:100},event={enemyAttackers:[{key:e.key}]};
for(let index=0;index<5;index++)for(const victimX of [280,480,540,740]){
 const origin=[510,316],victim=[victimX,335];let previous=Math.abs(victimX-origin[0]);
 for(let step=55+index*1.2;step<=73+index*1.2;step+=.5){
  const q=M.enemy(e,index,step/100,event,origin,victim);
  const distance=Math.abs(victimX-q.x);
  assert(distance<=previous+1e-7,'approach cannot move away from its victim');previous=distance;
  if(q.state==='walk')assert.equal(q.facing,victimX>=origin[0]?'right':'left','approach art faces the victim');
 }
 const hit=M.enemy(e,index,.82+index*.012,event,origin,victim);
 assert.equal(hit.facing,victimX>=origin[0]?'right':'left');
 if(Math.abs(victimX-origin[0])<=44+index*18)assert.equal(hit.x,origin[0],'already in reach: no retreat to create a gap');
}
// Exercise real renderer branches with loaded-art doubles; pixel artwork is not available here.
for(const kind of ['warrior','spellblade','archer','mage','saint','sheet-mage','sheet-saint','sheet-fallen']){
 let now=0,last=null,scaleX=1;const scales=[];
 const ctx=new Proxy({save(){scales.push(scaleX);},restore(){scaleX=scales.pop();},scale(x){scaleX*=x;},createLinearGradient:()=>({addColorStop(){}})}, {get:(o,k)=>k in o?o[k]:(()=>{})});
 const canvas={dataset:{},getContext:()=>ctx};
 const record=(x,pose)=>last={x,pose,scaleX};
 const pose=(p,attacking)=>({p,attacking});
 const sheet={ready:()=>true,step:()=>({state:'idle',frame:0}),pose:(...args)=>({state:typeof args[0]==='string'?args[0]:args[1],frame:0}),draw:(c,x,y,size,q)=>record(x,q)};
 const box={performance:{now:()=>now},document:{getElementById:()=>canvas,createElement:()=>canvas,querySelector:()=>({classList:{toggle(){}}})},IdleEngine:E,JourneyDirector:require(path.join(dir,'journey')),CanvasQuality:{begin:()=>ctx},MonsterArt:{draw(){}},SkillFX:{draw(){}},ProvidedFX:{draw(){}},SaintArt:{has:()=>false,ready:()=>false,effects(){}},SaintAnimation:{ready:()=>false},SaintTierArt:{ready:()=>false},FallenAnimation:{ready:()=>false},FallenTierArt:{ready:()=>false},FighterArt:{ready:()=>false},MageAnimation:{ready:()=>false},SpellbladeArt:{ready:false},ArcherArt:{ready:false},MageArt:{ready:false}};
 if(kind==='warrior')box.FighterArt={ready:()=>true,pose,variant:()=>'',draw:(c,h,x,y,size,index)=>record(x,index)};
 if(kind==='spellblade')box.SpellbladeArt={ready:true,pose,draw:(c,x,y,size,index)=>record(x,index)};
 if(kind==='archer')box.ArcherArt={ready:true,frames:[{id:'idle'},{id:'walk'}],pose:(p,a)=>{last={p,a};return 0;},draw:(c,x)=>last={...last,x,scaleX}};
 if(kind==='mage')box.MageArt={ready:true,draw:(c,x,y,size,index)=>record(x,index)};
 if(kind==='saint')box.SaintTierArt={ready:()=>true,pose,draw:(c,h,x,y,size,index)=>record(x,index)};
 if(kind==='sheet-mage')box.MageAnimation={...sheet,draw:(c,h,x,y,size,q)=>record(x,q)};
 if(kind==='sheet-saint')box.SaintAnimation=sheet;
 if(kind==='sheet-fallen'){box.FallenAnimation=sheet;box.FallenTierArt={ready:()=>true};}
 vm.createContext(box);for(const file of ['world-scene.js','combat-motion.js','combat-feedback.js','combat.js'])vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),box,{filename:file});
 box.CombatFeedback.configure(true);
 const state=E.fresh(),hero=state.heroes[0];hero.job=kind.replace('sheet-','');hero.tier=kind.startsWith('sheet-')?8:1;state.stage=2;E.tick(state,0);
 const enemy=state.battle.enemies[0],packet={enemy:{...state.battle,stage:2,focusId:enemy.key,enemies:state.battle.enemies.map(e=>({...e,hpBefore:e.hp,hpAfterOpening:e.hp}))},attacks:[{id:hero.id,job:hero.job,damage:1,impacts:[{id:enemy.key,damage:1}]}],target:999,incoming:0,retaliation:0,partyHpBefore:[100],partyHpAfterAttacks:[100],partyHpAfter:[100],enemyAttackers:[],itemEffects:[]};
 box.BattleArt.enqueue(packet);box.BattleArt.draw(state,()=>{});
 function render(p){const until=p*900;while(now<until){now=Math.min(until,now+10);box.BattleArt.draw(state,()=>{});}return box.BattleArt.snapshot();}
 let scene=render(.48);assert.equal(last.x,scene.heroPoses[0].x,kind+' has no added backward body drift');
 scene=render(.72);
 if(['warrior','spellblade','saint'].includes(kind)&&!scene.heroPoses[0].moving)assert.equal(last.pose.attacking,false,kind+' is done attacking before return');
 if(kind==='archer')assert.equal(last.a,false);
 if(kind==='mage')assert.equal(last.pose,0);
 if(kind.startsWith('sheet-'))assert(!['attack','cast','ultimate'].includes(last.pose.state),kind+' action cannot continue after recovery begins');
 if(scene.heroPoses[0].moving){assert.equal(scene.heroPoses[0].facing,'right');assert.equal(last.scaleX,1,'renderer keeps return art facing the enemy while backpedaling');}
}
console.log('PASS: stationary strike/recovery, no early retreat or caster drift, approach toward victims on either side, correct facing and all loaded-art renderer branches');
