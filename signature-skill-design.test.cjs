'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),Design=require('./signature-skill-design');
const shots=[
 {job:'grandmaster',skill:{name:'홍염의 숨결'}},
 {job:'grandmaster',skill:{name:'궁극기 · 홍염천룡참',ultimate:true}},
 {job:'fallen',skill:{name:'영원의 제단'}},
 {job:'fallen',skill:{name:'흑화한 천벌'}},
 {job:'high_priest',skill:{name:'천상의 성서',animation:'ultimate_fx'}}
];
assert.deepEqual(shots.map(s=>Design.profile(s).id),['dragon-breath','dragon-ultimate','fallen-sanctuary','fallen-sanctuary','priest-scripture']);
assert.deepEqual(shots.map(s=>Design.profile(s).cutin),[false,true,false,true,true]);
assert.equal(Design.profile({job:'high_priest',skill:{name:'translated label',animation:'ultimate_fx'}}).id,'priest-scripture');
assert.equal(Design.profile({job:'grandmaster',skill:{name:'홍염천룡참'}}).id,'dragon-ultimate');
assert.equal(Design.profile({job:'grandmaster',skill:{name:'궁극기·홍염천룡참'}}).id,'dragon-ultimate');
for(const attack of [null,{}, {job:'mage',skill:{name:'홍염의 숨결'}},{job:'saint',skill:{name:'영원의 제단'}},{job:'high_priest',skill:{name:'성역'}},{job:'grandmaster',skill:{name:'용창 연격'}}])assert.equal(Design.profile(attack),null);
const drawMethods=new Set(['strokeEllipse','strokeCircle','lineBetween','strokePath','fillCircle','fillTriangle','fillRect']);
function graphics(){const calls=[];const methods=['clear','lineStyle','fillStyle','strokeEllipse','strokeCircle','lineBetween','beginPath','moveTo','lineTo','closePath','strokePath','arc','fillCircle','fillTriangle','fillRect'];return Object.assign({calls},Object.fromEntries(methods.map(name=>[name,(...args)=>{for(const value of args)if(typeof value==='number')assert(Number.isFinite(value),'finite '+name);calls.push([name,...args]);return this;}])));}
const geometry={source:{x:0,y:0},emitter:{x:69,y:-54},targets:[{x:250,y:0},{x:287,y:-24},{x:310,y:15}],allies:[{x:0,y:0},{x:-63,y:-18},{x:38,y:30}],scale:.8};
const before=JSON.stringify(geometry),profiles=shots.map(Design.profile);
for(const p of profiles)for(const phase of ['cast','impact'])for(const animated of [true,false])for(const t of [0,.05,.15,.35,.70,.80,.95,1]){
 const first=graphics(),second=graphics();Design.paint(first,p,phase,geometry,t,animated);Design.paint(second,p,phase,geometry,t,animated);
 assert.deepEqual(first.calls,second.calls,'identical samples have identical art');
 const draws=first.calls.filter(c=>drawMethods.has(c[0])).length;assert(draws<=(animated?100:30),p.id+' draw budget: '+draws);
 for(const call of first.calls){if(call[0]==='lineStyle')assert(call[3]>=0&&call[3]<=1);if(call[0]==='fillStyle')assert(call[2]>=0&&call[2]<=1);}
 if(animated&&t===1)assert.deepEqual(first.calls,[['clear']],'completed graphics do not linger');
}
assert.equal(JSON.stringify(geometry),before,'art never mutates geometry');
// Maximum supported lists still have a small bounded draw count, even with both teams affected.
const many={...geometry,allies:Array.from({length:6},(_,i)=>({x:i*42,y:i*6})),targets:Array.from({length:6},(_,i)=>({x:290+i*28,y:15-i*8}))};
for(const p of profiles)for(const animated of [true,false]){const g=graphics();Design.paint(g,p,'impact',many,.5,animated);assert(g.calls.filter(c=>drawMethods.has(c[0])).length<=(animated?100:30),p.id+' maximal team budget');}
// The breath reaches the actual target centroid; the entire cone mirrors when actors face left.
const right=graphics(),left=graphics();Design.paint(right,profiles[0],'impact',geometry,.4,true);
const mirror={...geometry,source:{x:-geometry.source.x,y:geometry.source.y},emitter:{x:-geometry.emitter.x,y:geometry.emitter.y},targets:geometry.targets.map(q=>({x:-q.x,y:q.y})),allies:geometry.allies.map(q=>({x:-q.x,y:q.y}))};Design.paint(left,profiles[0],'impact',mirror,.4,true);
const conePoints=g=>g.calls.filter(c=>c[0]==='fillTriangle').flatMap(c=>[c.slice(1,3),c.slice(3,5),c.slice(5,7)]);
const roundedSet=points=>points.map(([x,y])=>[Math.round(x*1e6)/1e6,Math.round(y*1e6)/1e6].join(',')).sort();
assert.deepEqual(roundedSet(conePoints(right).map(([x,y])=>[-x,y])),roundedSet(conePoints(left)),'flame cone mirrors around source with its supplied mouth anchor');
const centerX=geometry.targets.reduce((n,p)=>n+p.x,0)/geometry.targets.length,triangles=conePoints(right);
assert(triangles.some(([x])=>x>=centerX-20),'cone reaches targets rather than a guessed screen location');
const noTargets={source:{x:0,y:0},targets:[],allies:[],scale:1};
for(const p of profiles){const g=graphics();Design.paint(g,p,'impact',noTargets,.5,true);assert.deepEqual(g.calls,[['clear']],'no invented target location');}
const revivalGeometry={...noTargets,allies:[{x:-63,y:17},{x:34,y:-11}]},revivalBefore=JSON.stringify(revivalGeometry);
for(const animated of [true,false]){
 const healing=graphics();Design.paint(healing,profiles[2],'impact',revivalGeometry,.5,animated);
 const floors=healing.calls.filter(c=>c[0]==='strokeEllipse');assert.equal(floors.length,revivalGeometry.allies.length,'allies-only heal/revive does not invent an enemy sanctuary field');
 assert.deepEqual(floors.map(c=>[c[1],c[2]]),revivalGeometry.allies.map(q=>[q.x,q.y-1]),'recovery floor runes center on each actual revived/healed ally');
 assert.equal(healing.calls.filter(c=>c[0]==='fillRect').length,revivalGeometry.allies.length*(animated?2:1),'each actual recipient has a compact recovery light');
 const preparing=graphics();Design.paint(preparing,profiles[2],'cast',revivalGeometry,.5,animated);assert(!preparing.calls.some(c=>c[0]==='fillRect'),'allied recovery does not appear before judgment');
}
assert.equal(JSON.stringify(revivalGeometry),revivalBefore,'revival recipient input remains immutable');
const cast=graphics();Design.paint(cast,profiles[0],'cast',geometry,.5,true);assert(!cast.calls.some(c=>c[0]==='fillTriangle'),'charge does not show early target impacts');assert(cast.calls.some(c=>c[0]==='strokeCircle'&&c[1]===69&&c[2]===-54),'charge centers on actual dragon mouth');
for(const p of [profiles[1],profiles[2],profiles[4]]){const g=graphics();Design.paint(g,p,'cast',{...geometry,focus:{x:22,y:-61}},.5,true);assert(g.calls.some(c=>c[0]==='strokeCircle'&&c[1]===22&&c[2]===-61),'charge honors the actual casting hand/book/weapon anchor');}
const slash=graphics(),otherMouth=graphics();Design.paint(slash,profiles[1],'impact',geometry,.4,true);Design.paint(otherMouth,profiles[1],'impact',{...geometry,emitter:{x:-350,y:200}},.4,true);assert.deepEqual(slash.calls,otherMouth.calls,'celestial slash is independent of the dragon mouth');
assert(slash.calls.filter(c=>c[0]==='strokePath').length===geometry.targets.length*3,'each struck target receives its own layered sharp crescent');
assert(slash.calls.filter(c=>c[0]==='fillTriangle').length<right.calls.filter(c=>c[0]==='fillTriangle').length,'ultimate uses sparse blade tips/runes instead of the breath cone');
for(const call of slash.calls.filter(c=>c[0]==='lineBetween')){const [x0,y0,x1,y1]=call.slice(1);assert(Math.hypot(x1-x0,y1-y0)<=70*geometry.scale,'directional trail stays short at the target');}
const slashLeft=graphics();Design.paint(slashLeft,profiles[1],'impact',mirror,.4,true);assert.deepEqual(roundedSet(conePoints(slash).map(([x,y])=>[-x,y])),roundedSet(conePoints(slashLeft)),'sharp blade tips mirror with target direction');
for(const malformed of [{}, {source:{x:NaN,y:2}}, {source:{x:Infinity,y:3}}, {...geometry,targets:[{x:NaN,y:Infinity}]},{...geometry,scale:Infinity},{...geometry,source:{x:1e300,y:-1e300},emitter:{x:-1e300,y:1e300},scale:1e300}])for(const p of profiles){const g=graphics();Design.paint(g,p,'impact',malformed,NaN,true);assert(g.calls.length<400,'malformed geometry remains bounded');}
const unsupported=graphics();Design.paint(unsupported,{id:'unknown'},'impact',geometry,.5,true);assert.deepEqual(unsupported.calls,[['clear']]);
const context={};context.globalThis=context;vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('./signature-skill-design'),'utf8'),context);assert.equal(typeof context.SignatureSkillDesign.paint,'function');
console.log('PASS: signature skill matching, pure deterministic art, actual mouth/hand/book and target anchors, allied sanctuary recovery/revival without enemy fallback or early judgment, distinct mirrored celestial crescents with short trails, finite geometry, mirrored flame cone, high/low draw budgets, completed cleanup, immutability and browser UMD.');
