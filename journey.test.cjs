const assert=require('node:assert/strict'),Director=require('./journey');const d=new Director();let j=d.update(49,0);assert(!j.moving);j=d.update(50,100);assert(j.moving);assert.equal(j.progress,0);const start=j.camera;j=d.update(50,700);assert(j.moving);assert.equal(j.progress,.5);assert(j.camera>start);j=d.update(50,1300);assert(!j.moving);assert.equal(j.camera,start+160);j=d.update(51,1500);assert.equal(j.previousRegion,0);assert.equal(j.region,1);assert(j.moving);j=d.update(51,2700);assert(!j.moving);assert.equal(j.camera,start+320);assert.equal(d.update(51,2800).camera,j.camera);console.log('PASS: travel once per stage, stopped battle camera, continuous forward distance, region transitions.');
const describe=(stage,difficultyId='easy')=>({stage,regionIndex:Math.floor((stage-1)/10)%3,biome:Math.floor((stage-1)/10)%3,regionId:'region-'+(Math.floor((stage-1)/10)%3),name:['마물의 숲','황야의 무덤','서리 협곡'][Math.floor((stage-1)/10)%3],round:(stage-1)%10+1,expedition:Math.floor((stage-1)/30)+1,difficultyId,difficultyName:difficultyId==='easy'?'쉬움':'보통',bossKind:stage%10===0?'region':null});
const context=(stage,options={})=>({adventure:describe(stage),map:'journey',...options}),world=new Director();world.duration=880;
assert(!world.update(10,0,context(10)).moving,'initial region does not replay historical travel');
let trip=world.update(11,100,context(11));assert(trip.regionTransition);assert.equal(trip.duration,1600);assert.equal(trip.previousRegion,0);assert.equal(trip.region,1);assert.equal(trip.banner.name,'황야의 무덤');const banner=trip.banner.id;
trip=world.update(11,900,context(11));assert.equal(trip.progress,.5);assert.equal(trip.banner.id,banner);assert(trip.camera>0,'region crossing moves the native camera');
trip=world.update(11,1700,context(11));assert(!trip.moving);assert(!trip.banner);assert.equal(trip.camera,340);
trip=world.update(11,1900,context(11));assert(!trip.moving);assert.equal(trip.transition,1,'same-round holding does not repeat a banner');
trip=world.update(12,2000,context(12));assert(trip.moving);assert(!trip.regionTransition);assert.equal(trip.duration,880,'ordinary rounds retain short walking');
const reduced=new Director();reduced.update(20,0,context(20,{reduced:true}));trip=reduced.update(21,100,context(21,{reduced:true}));assert(!trip.moving);assert(!trip.banner);assert.equal(trip.camera,0);
const catchup=new Director();assert(!catchup.update(341,0,context(341)).moving);catchup.update(10,100,context(10,{sync:true}));trip=catchup.update(41,200,context(41));assert.equal(trip.region,1);assert.equal(trip.banner.round,1);assert.equal(trip.transition,1,'large backend jumps show only the latest region');
const cycle=new Director();cycle.update(30,0,context(30));trip=cycle.update(31,100,context(31));assert.equal(trip.region,0);assert.equal(trip.banner.expedition,2);
console.log('PASS: ten-round world context, one 1.6s region banner, ordinary walking, hold, reduced motion, first load, latest jump and expedition loop.');
// Region/round numbers are navigation destinations, not a command to retreat.
for(const [from,to] of [[19,11],[21,1],[31,1],[221,211],[221,201]]){
 const route=new Director(),destination=context(to);destination.adventure.travel={serial:2,reason:'select'};
 route.update(from,0,context(from));const before=JSON.stringify(destination);
 let selected=route.update(to,100,destination);const distance=selected.regionTransition?340:160;
 assert(selected.moving,`${from}->${to} still plays arrival`);
 assert.equal(selected.retry,false,`${from}->${to} is not a defeat/retreat`);
 assert.equal(selected.stage,to,'presentation preserves the selected server stage');
 selected=route.update(to,100+selected.duration/2,destination);
 assert.equal(selected.camera,distance/2,'previous-region navigation keeps the same approach direction');
 selected=route.update(to,100+selected.duration,destination);
 assert.equal(selected.camera,distance);assert(!selected.moving);assert(!selected.retry);
 assert.equal(JSON.stringify(destination),before,'arrival cannot rewrite progression metadata');
}
const legacyReturn=new Director();legacyReturn.update(19,0);let returning=legacyReturn.update(11,100);
assert(returning.retry,'descriptor-less legacy retreat remains supported');
returning=legacyReturn.update(11,1300);assert.equal(returning.camera,-100);
console.log('PASS: previous round, previous region and previous expedition all arrive forward; legacy retreat and immutable destination metadata preserved.');
