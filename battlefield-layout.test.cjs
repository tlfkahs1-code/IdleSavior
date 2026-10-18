'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('./engine'),W=require('./world-progression'),L=require('./battlefield-layout');
const {ctx,fixture,Object2D}=require('./phaser-skill-effects.test.cjs');
ctx.Image=class{};for(const file of ['knight-motion-assets.js','rpg-character-assets.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
let checks=0;function check(value,message){assert(value,message);checks++;}
for(const file of ['battlefield-layout.js','combat-motion.js','phaser-timeline.js','phaser-battle.js','hero-visual-sizes.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
const M=ctx.CombatMotion,T=ctx.PhaserTimeline,A=ctx.PhaserBattleAssets;
for(const entry of L.catalog){const b=fs.readFileSync(entry.url);check(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP',entry.id+' is a real runtime WebP');const fit=L.fit(entry.width,entry.height,.72);check(fit.width>=760&&fit.height>=430&&fit.width/fit.height===2,entry.id+' fills the uncovered canvas edges and preserves the source aspect ratio');}
check(L.resolve({region:0}).id==='01_verdant_ruins','existing forest receives forest art');check(L.resolve({region:1}).id==='06_sun_dune_observatory','existing wastes receive sandstone art');check(L.resolve({region:2}).id==='02_glacial_falls','existing frost receives ice art');check(L.resolve({map:'relic'}).id==='04_celestial_sanctum','existing relic map receives marble art');check(L.resolve({map:'abyss'}).id==='05_abyssal_palace','existing abyss map receives deep art');check(L.resolve({map:'professor_tutorial'})===null,'tutorial NPC keeps its prior backdrop');check(W.definitions.length===3,'art import does not add progression regions');
check(Math.abs(M.presentation.heroScale/.45-1.2666666667)<1e-8,'visible hero silhouettes grow by 26.7%');check(M.presentation.effectScale===.6,'authored VFX scale is preserved');check(M.presentation.bossScale===.85,'existing boss size modifier is preserved');
const heroes=['warrior','knight','priest','mage','shaman'].map((job,i)=>({...E.fresh().heroes[0],id:i+1,job,tier:5,level:100}));
const state=E.fresh();state.heroes=heroes;state.party=heroes.map(h=>h.id);state.paused=false;state.stage=1;W.ensure(state,{fresh:true});E.tick(state,0);const before=JSON.stringify(state);
for(const camera of [0,160,768,-100]){
 const formation=M.partyFormation(heroes,camera,T.surface),reverse=M.partyFormation(heroes.slice().reverse(),camera,T.surface);
 check(formation.map(p=>p.id).join(',')===state.party.join(','),'formation follows authoritative party order');check(reverse[0].id===heroes[4].id&&reverse[0].x===formation[0].x,'changing order changes the actual slot occupant');
 check(Math.min(...formation.slice(0,2).map(p=>p.x))>Math.max(...formation.slice(2).map(p=>p.x)),'front two stand toward enemies');check(new Set(formation.map(p=>p.y)).size===5,'five distinct depth lanes');
 const teamFeet=[...formation.map(p=>L.screenPoint(p.x,p.y).x),...M.formation(M.battleEnemies,camera,T.surface).map(p=>L.screenPoint(...p).x)];
 check(Math.abs((Math.min(...teamFeet)+Math.max(...teamFeet))/2-380)<14,'both teams are centered on the full battlefield, without reserving a settings column');
 const rects=[];
 for(const [i,h]of heroes.entries()){
  const def=A.heroes[A.heroKey(h)];check(!!def,'actual hero atlas exists: '+A.heroKey(h));const b=def.idleBounds,p=formation[i],s=L.screenPoint(p.x,p.y),k=M.presentation.heroScale*.72;
  check(s.x>=174&&s.x<=470&&s.y>=195&&s.y<=310,'actual projected hero feet fit painted floor beside the left HUD');
  const box={left:s.x+b.left*k,right:s.x+b.right*k,top:s.y+b.top*k,bottom:s.y+b.bottom*k};rects.push(box);
  check(box.left>154&&box.right<605&&box.top>100&&box.bottom<322,'idle hero body stays clear of all four HUD edges');
  for(const action of ['idle','walk','attack','hurt'])for(const frame of (def.actions[action]||[]))check(Number.isFinite(frame.scale)&&frame.origin?.length===2,'authored animation retains a finite scale and foot pivot');
  const focus=[590,T.surface.ground(590,-28,camera)],event={attacks:[{id:h.id}],target:99};
  for(const phase of [0,.15,.28,.48,.67,.8,1]){const q=M.hero(h,i,phase,event,[p.x,p.y],focus,E,false,100,true),screen=L.screenPoint(q.x,q.y);check(screen.y===s.y,'attacks preserve the same ground lane');check(screen.x>=s.x&&screen.x<580,'melee approach stays on the painted fighting surface');check(q.facing==='right','attack and return retain enemy-facing artwork');}
 }
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j],area=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));check(area===0,'idle silhouettes separate '+i+'/'+j+': '+JSON.stringify({a,b,area}));}
 const bossFoot=L.screenPoint(...M.formation([M.battleBoss],camera,T.surface)[0]);check(bossFoot.x>480&&bossFoot.x<530&&bossFoot.y>250&&bossFoot.y<310,'single boss faces the centered party on the same painted floor');
}
check(JSON.stringify(state)===before,'layout sampling never changes source state, skills, HP or rewards');
// Exercise the actual native Scene, not a second layout renderer.
Object2D.prototype.setTexture=function(key,frame){this.key=key;this.frame={name:frame};return this;};Object2D.prototype.clearTint=function(){return this;};
const native=fixture().scene;native.cameras.main.setZoom=function(value){this.zoom=value;};native.cameras.main.setScroll=function(x,y){this.scroll=[x,y];};ctx.BattleHubUI={cameraLayout:()=>({zoom:.72,panX:0})};
for(const region of [0,1,2]){native.world({journey:{map:'journey',camera:160,region,previousRegion:region,progress:1}});check(native.backdrops[0].key===L.resolve({region}).key,'native Scene chooses the actual imported region texture');check(native.backdrops[0].scaleX===L.fit(1600,800,.72).scale,'native painting uses the same uniform fit');check(native.backdrops[1].alpha===0,'same background is not redundantly composited');}
native.world({journey:{map:'journey',camera:200,region:2,previousRegion:0,progress:.5}});check(native.backdrops[1].alpha===.5,'region transition cross-fades the correct next field');
const html=fs.readFileSync('game-v2.html','utf8');check(html.indexOf('src="battlefield-layout.js"')<html.indexOf('src="combat-motion.js"'),'live page loads the new layout before constructing actor motion');
console.log('PASS: '+checks+' battlefield asset, native fit, five-person formation, foot/depth/animation, HUD clearance, transition and unchanged-state checks.');
