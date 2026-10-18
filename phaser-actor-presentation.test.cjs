'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {ctx,fixture,Object2D,E,M,F}=require('./phaser-skill-effects.test.cjs');
ctx.Image=class{};
for(const file of ['fallen-right-assets.js','knight-motion-assets.js','hero-visual-sizes.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
const A=ctx.PhaserBattleAssets,profile=ctx.PhaserBattle.actorPresentation;
let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
const near=(a,b,message)=>check(Math.abs(a-b)<1e-6,message);
Object.assign(Object2D.prototype,{
 setTexture(key,frame){this.texture={key};this.frame={name:frame};return this;},
 setTint(color){this.tint=color;return this;},setInteractive(){return this;},
 setOrigin(x,y=x){this.originX=x;this.originY=y;return this;},setFillStyle(color){this.fillColor=color;return this;},
 setSize(width,height){this.width=width;this.height=height;return this;},setText(text){this.text=text;return this;},
 add(children){this.children=children;return this;}
});
const f=fixture();f.scene.add.container=(x,y)=>new Object2D('container',x,y);
// The user's tier2 idle and attack art face opposite ways. Exercise native
// frame selection in sequence, including high-tier overrides and windup frames.
for(const job of ['saint','fallen']){
 const hero={id:100+(job==='saint'?1:2),job,tier:2,level:13},def=A.heroes[A.heroKey(hero)],actor=f.scene.actor('h:'+hero.id,true,hero);actor.entity=hero;
 const flips=[];for(const action of ['idle','attack','idle','walk','attack']){f.scene.setPose(actor,def,{state:action,frame:0},0);check(actor.sourceFacing===def.actions[action][0].sourceFacing,job+' native '+action+' selects its own source direction');flips.push(M.heroFacingFlip(hero,false,def.reverseFacing,actor.authoredFlip,actor.sourceFacing));}
 check(flips.join(',')==='true,false,true,false,false',job+' idle/attack/idle/walk/attack never turns away from enemies');
}
for(const [job,tier]of [['saint',4],['fallen',8]]){
 const hero={id:110+(job==='saint'?1:2),job,tier,level:70},def=A.heroes[A.heroKey(hero)],actor=f.scene.actor('h:'+hero.id,true,hero);actor.entity=hero;
 for(const [action,frames]of Object.entries(def.actions))for(let i=0;i<frames.length;i++){f.scene.setPose(actor,def,{state:action,frame:i},0);const frame=frames[i],flip=M.heroFacingFlip(hero,false,def.reverseFacing,actor.authoredFlip,actor.sourceFacing);check(actor.sourceFacing===frame.sourceFacing,job+' high '+action+' frame '+i+' uses exact frame metadata');check((Number(frame.sourceFacing==='left')^Number(!!frame.authoredFlip)^Number(flip))===0,job+' high '+action+' frame '+i+' is rendered toward the enemy');}
}
const ground=(x,lane=0,camera=0)=>ctx.PhaserTimeline.surface.ground(x,lane,camera);
const heroes=['warrior','knight','priest','mage','saint'].map((job,i)=>({...E.fresh().heroes[0],id:i+1,job,tier:8,level:100}));
const rectangles=[];
for(const [i,h]of heroes.entries()){
 const def=A.heroes[A.heroKey(h)],idle=def.actions.idle[0],before=JSON.stringify(idle),visual=profile(def,true,h),[x,lane]=M.battleParty[i],y=ground(x,lane),bounds=def.idleBounds;
 const a=f.scene.actor('h:'+h.id,true,h);a.entity=h;f.scene.setPose(a,def,{state:'idle',loop:true},0);
 check(JSON.stringify(idle)===before,'visual sizing never edits authored action coordinates');near(a.sprite.originX,idle.origin[0],'native x pivot preserved');near(a.sprite.originY,idle.origin[1],'native foot pivot preserved');near(a.sprite.scaleX,idle.scale*def.displayScale*M.presentation.heroScale,'one fixed uniform scale applies to every authored frame');near(a.sprite.scaleX,a.sprite.scaleY,'native aspect ratio preserved');
 for(const name of ['attack','hurt'])if(def.actions[name]?.length){const frame=def.actions[name][0],source=JSON.stringify(frame);f.scene.setPose(a,def,{state:name,frame:0},0);near(a.sprite.originX,frame.origin[0],name+' preserves its source horizontal pivot');near(a.sprite.originY,frame.origin[1],name+' preserves its source foot pivot');near(a.sprite.scaleX,frame.scale*def.displayScale*M.presentation.heroScale,name+' shares the same body scale as idle');near(a.sprite.scaleX,a.sprite.scaleY,name+' remains uniformly scaled');check(JSON.stringify(frame)===source,name+' does not rewrite source art metadata');}
 f.scene.setPose(a,def,{state:'idle',loop:true},0);
 a.motionKey=[x,y,x,y].join(',');a.motion={seek(){}};f.scene.move(a,{x,y,home:[x,y],destination:[x,y],travel:0,bob:h.job==='priest'?0:1.2},0);
 near(a.shadow.y,y+2,'common shadow stays on authored floor while body bobs');near(a.contactShadow.y,y+1,'contact shadow has same floor');check(a.shadow.y+visual.shadowHeight/2<365,'foot and shadow stay clear of bottom navigation');check(y+visual.bottom<365,'visible feet stay clear of bottom navigation');check(y+visual.top>150,'idle head stays clear of the top HUD');
 if(h.job==='priest')check(visual.floating&&visual.bottom<0,'floating cleric retains authored gap above floor');
 f.scene.health(a,50,100);check(a.hp.fillColor===0x92ad91,'hero HP uses subdued sage instead of bright green');
 check(visual.height>=30&&visual.height<=70,'measured hero silhouettes fit the shallow path at the requested larger presentation size');
 rectangles.push({left:x+bounds.left*M.presentation.heroScale,right:x+bounds.right*M.presentation.heroScale,top:y+bounds.top*M.presentation.heroScale,bottom:y+bounds.bottom*M.presentation.heroScale});
}
for(let i=0;i<rectangles.length;i++)for(let j=i+1;j<rectangles.length;j++){
 const a=rectangles[i],b=rectangles[j],intersection=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
 const smaller=Math.min((a.right-a.left)*(a.bottom-a.top),(b.right-b.left)*(b.bottom-b.top));check(intersection/smaller<.25,'five measured idle silhouettes remain individually readable');
}
check(Math.min(...M.battleParty.slice(0,2).map(q=>q[0]))>Math.max(...M.battleParty.slice(2).map(q=>q[0])),'front slots are visibly enemy-facing while all three rear slots remain behind');
for(const camera of [0,160,768,-100]){
 const feet=M.partyFormation(heroes,camera,ctx.PhaserTimeline.surface).map(q=>q.y);check(Math.max(...feet)-Math.min(...feet)>=40&&Math.max(...feet)-Math.min(...feet)<=70,'camera motion preserves a readable but shallow perspective depth');check(feet.every(y=>y>=280&&y<=360),'all five feet and shadows stay on the illustrated stone path');
 check(Math.abs(feet[0]-feet[1])>=12,'front heroes retain distinct depth lanes rather than sharing a single foot line');
}
for(const [rank,height]of [['normal',46],['elite',58]])for(const def of Object.values(A.monsters)){
 const visual=profile(def,false,{[rank]:true});near(visual.height,height,'ordinary monster rank is normalized from actual idle silhouette');check(visual.shadowWidth>=18&&visual.shadowWidth<=44,'ordinary monsters share compact floor shadows');near(visual.shadowHeight,Math.max(3,visual.shadowWidth*.16),'shadow depth follows the shallow terrace perspective');
}
for(const def of Object.values(A.monsters)){const normal=profile(def,false,{}),elite=profile(def,false,{elite:true}),boss=profile(def,false,{boss:true}),expected=(def.bossHeight||78)*M.presentation.bossScale;near(boss.height,expected,'boss silhouette is uniformly reduced to 85% of its authored target height');check(normal.height<elite.height&&elite.height<boss.height,'boss remains visually larger than elites after visual-only reduction');check(boss.shadowWidth>=18&&boss.shadowWidth<=62,'reduced boss retains an aligned, grounded shadow');}
near(profile(null,false,{kind:'tutorial_professor'}).height,88,'the neutral professor NPC keeps the established tutorial silhouette');
const enemy={key:'target',kind:'goblin',boss:true},boss=f.scene.actor('e:1:target',false,enemy);boss.entity=enemy;f.scene.setPose(boss,A.monsters.goblin,{state:'idle'},0);f.scene.health(boss,100,100);check(boss.bars.visible,'boss HP remains identifiable before first hit');
const packet={enemy:{stage:1,enemies:[{key:'target'}]},attacks:[{id:1,damage:10,element:'physical',impacts:[{id:'target',damage:10}]}],enemyAttackers:[],itemEffects:[]};
const shot={event:packet,enemy:packet.enemy,signals:[{kind:'hero',at:.48}],active:heroes,heroPoses:heroes.map((h,i)=>({x:M.battleParty[i][0],y:ground(...M.battleParty[i])})),pack:packet.enemy.enemies,enemyPoses:[{x:510,y:300}],journey:{camera:0},p:.48};
const before=JSON.stringify(packet),numbers=[],directions=[];f.scene.numberFeedback=entries=>numbers.push(...entries);f.scene.directionalHit=(source,target,critical,receiver)=>directions.push({source,target,receiver});f.scene.skillImpact=()=>{};f.scene.supportFeedback=()=>{};
f.scene.signals(shot);check(numbers.length===1&&numbers[0].targetId==='target','only actual packet receiver gets damage number');check(directions.length===1&&directions[0].receiver===boss,'directional cue points from actual attacker to its receiver');check(f.scene.hitPause===20,'ordinary hit holds only the visual clock briefly');check(JSON.stringify(packet)===before,'native feedback cannot change authoritative packet');
ctx.BattleArt.configureEffects({quality:'off'});f.scene.hitPause=0;f.scene.signals(shot);check(f.scene.hitPause===0,'off setting has no visual hold');ctx.BattleArt.configureEffects({quality:'high'});F.configure(false);
console.log('phaser-actor-presentation: '+checks+' measured silhouette, formation, pivot, floor, rank, muted HP and actual-target feedback checks passed');
