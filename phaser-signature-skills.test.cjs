/* Native signature scene integration. No network, RNG changes or production saves. */
'use strict';
const assert=require('node:assert/strict');
const {ctx,fixture,stateFor,packetFor,F}=require('./phaser-skill-effects.test.cjs');
let checks=0;const failures=[];
const check=(condition,message)=>{assert(condition,message);checks++;};
function group(name,callback){try{callback();}catch(error){failures.push(name+': '+error.message);}}
function quality(value='high',reduced=false){ctx.BattleArt.configureEffects({quality:value});F.configure(reduced);}
function signatureObjects(native){return [...native.scene.effects].filter(object=>object.signatureTag);}
function synthetic(attack,token=20,clock=10000){
 const active=[{id:1,job:'fallen',tier:8},{id:2,job:'high_priest',tier:9},{id:3,job:'grandmaster',tier:10},{id:4,job:'paladin'},{id:5,job:'shaman'},{id:6,job:'warrior'}];
 return {token,clock,p:.20,journey:{camera:53,moving:false},active,heroPoses:active.map((h,i)=>({x:92+i*44,y:280+i*5})),pack:[{key:'untouched'},{key:'target-b'},{key:'target-a'}],enemyPoses:[{x:400,y:290},{x:625,y:300},{x:510,y:320}],event:{duration:2400,attacks:[attack]}};
}
const dragon={id:3,job:'grandmaster',damage:10,impacts:[{id:'target-a',damage:10}],skill:{name:'홍염천룡참',ultimate:true}};
const fallen={id:1,job:'fallen',damage:10,impacts:[{id:'target-b',damage:10}],skill:{name:'흑화한 천벌',ultimate:true}};
const priest={id:2,job:'high_priest',damage:10,impacts:[{id:'target-a',damage:10}],skill:{name:'천상의 성서',animation:'ultimate_fx',ultimate:true,heals:[{id:4,amount:30}],shields:[{id:5,amount:40}]}};

for(const duration of [700,3600])group(duration+'ms immutable packet judgment',()=>{
 quality();const native=fixture(),state=stateFor('grandmaster'),packet=packetFor(state,{name:'홍염의 숨결',rank:3}),before=JSON.stringify(packet),timeline=new ctx.PhaserTimeline.Timeline();
 timeline.enqueue(packet);timeline.current.duration=duration;let shot=timeline.update(state,0);native.scene.signals(shot);
 const to=ms=>{while(timeline.clock<ms){const delta=Math.min(20,ms-timeline.clock);native.scene.advance(delta);shot=timeline.update(state,delta);native.scene.syncSignatureEffects(shot);native.scene.signals(shot);}return shot;};
 to(duration*.48-1);
 check(timeline.displayEnemy(state).hp===100,duration+'ms enemy HP is unchanged before exact hit');
 check(native.scene.skillCasts===1&&native.scene.skillHits===0,duration+'ms casts once before hit');
 check(!native.scene.signatureHistory.some(entry=>entry.phase==='impact'),duration+'ms has no premature target impact');
 to(duration*.48);
 check(timeline.displayEnemy(state).hp===90,duration+'ms enemy HP changes at .48');
 check(native.scene.skillHits===1,duration+'ms emits one impact at .48');
 const impact=native.scene.signatureHistory.find(entry=>entry.phase==='impact');
 check(impact?.at===.48&&impact.targets.join(',')==='target',duration+'ms signature marks exact phase and actual target');
 check(!signatureObjects(native).some(object=>object.signature?.phase==='cast'),duration+'ms removes the completed charge at impact');
 to(duration*.55);check(native.scene.skillHits===1&&native.scene.skillCasts===1,duration+'ms continuing render does not repeat cues');
 check(JSON.stringify(packet)===before,duration+'ms caller packet stays immutable');
 check(!native.objects.some(object=>object.type==='sprite'),duration+'ms breath spawns no second body or authored sheet');
 native.scene.advance(2500);check(native.scene.effects.size===0&&native.timers.size===0&&native.tweens.size===0,duration+'ms all transient work expires');
});

group('actual IDs, camera and mirrored mouth',()=>{
 quality();const native=fixture(),shot=synthetic(priest),source=shot.heroPoses[1],raw=JSON.stringify(shot);
 const attack={...priest,impacts:[{id:'target-a',damage:10},{id:'target-b',damage:7},{id:'target-a',damage:10},{id:'untouched',damage:0},{id:'missing',damage:8}],skill:{...priest.skill,buffs:[{id:5,power:.1},{id:6,power:.1},{id:999,power:.1}]}};
 const points=native.scene.signatureGeometry(attack,source,shot);
 check(points.targetIds.join(',')==='target-a,target-b','only existing damaged enemy IDs are used once');
 check(points.allyIds.join(',')==='4,5,6','heal/shield/buff uses actual existing ally IDs once');
 check(points.geometry.targets[0].x===510-source.x&&points.geometry.allies[0].y===295-source.y,'target geometry is relative to the caster feet');
 native.scene.signatureFX(attack,source,{...shot,p:.48},'impact');const effect=signatureObjects(native)[0];
 check(effect.x===source.x+53&&effect.y===source.y,'camera offset is applied exactly once');
 check(native.scene.signatureHistory[0].targets.join(',')==='target-a,target-b'&&native.scene.signatureHistory[0].allies.join(',')==='4,5,6','recorded targeting matches server IDs');
 check(JSON.stringify(shot)===raw,'geometry and painter do not alter shot state');
 native.scene.clearEffects();const hand={x:source.x+53,y:source.y,scaleX:.30,scaleY:.30,flipX:false};native.scene.actors.set('h:2',{sprite:hand});
 let handGeometry=native.scene.signatureGeometry(priest,source,shot).geometry;
 check(Math.abs(handGeometry.focus.x-54*.30)<1e-9&&Math.abs(handGeometry.focus.y+105*.30)<1e-9,'scripture charge uses the authored hand and foot anchor');
 hand.flipX=true;handGeometry=native.scene.signatureGeometry(priest,source,shot).geometry;
 check(Math.abs(handGeometry.focus.x+54*.30)<1e-9,'scripture hand focus mirrors with the actor');
 const fallenSource=shot.heroPoses[0];native.scene.actors.set('h:1',{sprite:{x:fallenSource.x+53,y:fallenSource.y,scaleX:.40,scaleY:.40,flipX:false}});
 handGeometry=native.scene.signatureGeometry(fallen,fallenSource,shot).geometry;
 check(Math.abs(handGeometry.focus.x-157*.40)<1e-9&&Math.abs(handGeometry.focus.y+199*.40)<1e-9,'fallen charge uses the staff head rather than an invented screen point');
 const dragonShot=synthetic(dragon),dragonSource=dragonShot.heroPoses[2],sprite={x:dragonSource.x+53,y:dragonSource.y,scaleX:.35,scaleY:.35,flipX:false};
 native.scene.actors.set('h:3',{sprite});let geometry=native.scene.signatureGeometry(dragon,dragonSource,dragonShot).geometry;
 check(Math.abs(geometry.emitter.x-161*.35)<1e-9&&Math.abs(geometry.emitter.y+127*.35)<1e-9,'breath emitter uses authored mouth coordinates and actor scale');
 sprite.flipX=true;geometry=native.scene.signatureGeometry(dragon,dragonSource,dragonShot).geometry;
 check(Math.abs(geometry.emitter.x+161*.35)<1e-9,'flipped dragon mirrors the mouth rather than projecting from the rider');
 native.scene.signatureFX(dragon,dragonSource,dragonShot,'cast');const charge=signatureObjects(native).find(object=>object.signature);
 const moved={...dragonShot,p:.30,journey:{camera:-15,moving:false},heroPoses:dragonShot.heroPoses.map((q,i)=>i===2?{x:q.x+19,y:q.y+3}:q)};
 sprite.x=moved.heroPoses[2].x-15;sprite.y=moved.heroPoses[2].y;native.scene.syncSignatureEffects(moved);
 check(charge.x===moved.heroPoses[2].x-15&&charge.y===moved.heroPoses[2].y,'charge follows moving feet and current camera');
 check(Math.abs(charge.signature.geometry.emitter.x+161*.35)<1e-9,'followed charge keeps the mirrored mouth stable');native.scene.clearEffects();
});

group('six heroes, one cropped cutin and rate gate',()=>{
 quality();const native=fixture(),shot=synthetic(fallen);shot.event.attacks=[fallen,priest,dragon];
 native.scene.castSkill(priest,shot.heroPoses[1],shot);native.scene.castSkill(dragon,shot.heroPoses[2],shot);native.scene.castSkill(fallen,shot.heroPoses[0],shot);
 check(native.scene.signatureCutinCount===1,'multiultimate packet elects one stable owner regardless of cue order');
 const portraits=native.objects.filter(object=>object.signaturePortrait);
 check(portraits.length===1&&portraits[0].crop.join(',')==='166,72,168,178','cutin reuses one cropped idle face');
 check(!native.objects.some(object=>object.type==='sprite'&&!object.signaturePortrait),'signature cast adds no body or skill sprite');
 for(const attack of shot.event.attacks)native.scene.releaseSkill(attack,shot.heroPoses[shot.active.findIndex(h=>h.id===attack.id)],shot,{at:.3});
 check(!native.objects.some(object=>object.type==='sprite'&&object.played),'signature release does not spawn overlapping authored sheets');
 native.scene.signatureCutin(fallen,shot,ctx.SignatureSkillDesign.profile(fallen));check(native.scene.signatureCutinCount===1,'same token cannot show a second cutin');
 native.scene.signatureCutin(fallen,{...shot,token:21,clock:15999},ctx.SignatureSkillDesign.profile(fallen));check(native.scene.signatureCutinCount===1,'another packet within six seconds keeps the field readable');
 native.scene.signatureCutin(fallen,{...shot,token:22,clock:16000},ctx.SignatureSkillDesign.profile(fallen));check(native.scene.signatureCutinCount===2,'cutin becomes available at six seconds');native.scene.clearEffects();
});

for(const [name,value,reduced]of [['low','low',false],['reduced','high',true],['off','off',false]])group(name+' presentation',()=>{
 quality(value,reduced);const native=fixture(),shot=synthetic(fallen);native.scene.castSkill(fallen,shot.heroPoses[0],shot);native.scene.skillImpact(fallen,shot.heroPoses[0],{...shot,p:.48});
 check(!(native.scene.signatureCutinCount>0),name+' skips the camera-independent portrait cutin');
 check(![...native.tweens].some(tween=>tween.fxProgress!==undefined),name+' adds no moving geometry');
 check(!native.objects.some(object=>object.type==='sprite'),name+' adds no portrait/body/sheet');
 if(value==='off')check(native.scene.effects.size===0,name+' suppresses all skill presentation');
 else check(signatureObjects(native).some(object=>object.signature?.phase==='impact'),name+' retains a readable impact mark');
 native.scene.clearEffects();check(native.timers.size===0&&native.tweens.size===0,name+' removes native work on clear');
});

group('reset, region travel and replaced token',()=>{
 quality();let native=fixture(),shot=synthetic(fallen);native.scene.castSkill(fallen,shot.heroPoses[0],shot);native.scene.skillImpact(fallen,shot.heroPoses[0],{...shot,p:.48});ctx.BattleArt.reset(true);
 check(native.scene.effects.size===0&&native.timers.size===0&&native.tweens.size===0,'battle reset releases all effects, timers and tweens');
 native=fixture();shot=synthetic(fallen);native.scene.castSkill(fallen,shot.heroPoses[0],shot);native.scene.skillImpact(fallen,shot.heroPoses[0],{...shot,p:.48});native.scene.syncSignatureEffects({...shot,journey:{...shot.journey,moving:true}});
 check(signatureObjects(native).length===0,'travel removes charge, impact and face cutin together');native.scene.clearEffects();
 native=fixture();shot=synthetic(fallen);native.scene.castSkill(fallen,shot.heroPoses[0],shot);native.scene.skillImpact(fallen,shot.heroPoses[0],{...shot,p:.48});native.scene.syncSignatureEffects({...shot,token:999,p:0});
 check(signatureObjects(native).length===0,'a replacement packet removes all old signature presentation');native.scene.clearEffects();
});
group('quality change clears an active signature',()=>{
 quality();const native=fixture(),shot=synthetic(fallen);native.scene.castSkill(fallen,shot.heroPoses[0],shot);native.scene.skillImpact(fallen,shot.heroPoses[0],{...shot,p:.48});
 check(signatureObjects(native).length>0,'quality-change fixture has an active cutin and signature');ctx.BattleArt.configureEffects({quality:'off'});
 check(native.scene.effects.size===0&&native.timers.size===0&&native.tweens.size===0,'switching effects off removes native signature objects and callbacks immediately');
});
group('mixed support consolidates actual outcomes per target',()=>{
 quality('off');const native=fixture(),shot=synthetic(priest),labels=[],sounds=[],priorAudio=ctx.BattleAudio;
 const originalFloating=native.scene.floating.bind(native.scene);native.scene.floating=(text,x,y,color,ttl,presentation={})=>{labels.push({text,x,y,color,ttl,presentation});return originalFloating(text,x,y,color,ttl,presentation);};
 ctx.BattleAudio={play:name=>sounds.push(name)};
 const event={partyIds:[6,4,5,3,2,1],partyShieldAfterAttacks:[900,1800,750,0,0,0],attacks:[
  {id:2,job:'high_priest',damage:0,skill:{name:'동시 지원 A',heals:[{id:4,amount:120,revived:true},{id:5,amount:45000},{id:999,amount:500,revived:true}],shields:[{id:4,amount:300},{id:5,amount:700}],buffs:[{id:4,power:.15}],bindings:[{id:'target-a',duration:2},{id:'unavailable',duration:20}]}},
  {id:1,job:'fallen',damage:0,skill:{name:'동시 지원 B',heals:[{id:4,amount:80},{id:5,amount:30000}],shields:[{id:4,amount:500},{id:5,amount:500},{id:999,amount:5000}],buffs:[{id:4,power:.35},{id:6,power:.05}],bindings:[{id:'target-a',duration:4}]}},
  {id:3,job:'grandmaster',damage:0}
 ],itemEffects:[]};
 const raw=JSON.stringify(event);try{
  native.scene.supportFeedback(event,shot);
  check(labels.length===4,'two simultaneous supports produce three ally labels and one bind label');
  const ally4=labels.find(label=>label.presentation.targetId===4),ally5=labels.find(label=>label.presentation.targetId===5),ally6=labels.find(label=>label.presentation.targetId===6);
  check(ally4?.text==='부활\n회복 +200\n보호막 1,800\n공격력 +35%','one revived hero label has ordered actual healing, final shield and strongest cumulative buff');
  check(ally5?.text==='회복 +7.5만\n보호막 750','large healing is compact while shield uses server final value');
  check(ally6?.text==='공격력 +5%','a buff-only recipient gets its own exact-ID label');
  const expected=F.layoutNumbers([4,5,6].map(id=>{const q=shot.heroPoses[shot.active.findIndex(hero=>hero.id===id)],label=labels.find(item=>item.presentation.targetId===id);return {targetId:id,text:label.text,x:q.x,y:q.y+12};}),{quality:'off',width:760,height:385});
  check(expected.every(entry=>{const label=labels.find(item=>item.presentation.targetId===entry.targetId);return label.x===entry.x+53&&label.y===entry.y;}),'support rows use collision-aware lanes anchored to the exact recipient and one camera offset');
  check([ally4,ally5,ally6].every(label=>label.presentation.rise===0&&label.y>0&&label.y<385),'effects-off support remains static and inside the scene');
  check(labels.filter(label=>label.presentation.targetId===4).length===1,'duplicate effects on one hero do not repeat popup text');
  check(!labels.some(label=>label.text.includes('보호막 800')||label.text.includes('보호막 1,200')),'shield reports are never falsely added');
  const bind=labels.find(label=>label.text.startsWith('속박'));
  check(bind?.text==='속박 4초'&&bind.x===510+53&&bind.y===320-95,'same enemy binding displays the longest duration at the actual enemy ID');
  check(sounds.join(',')==='heal','multiple valid heals trigger a single healing sound');
  check(JSON.stringify(event)===raw,'support consolidation does not alter the server packet');
  labels.length=0;sounds.length=0;
  const fallback={...event,partyShieldAfterAttacks:undefined};native.scene.supportFeedback(fallback,shot);
  check(labels.find(label=>label.presentation.targetId===4)?.text.includes('보호막 500')&&labels.find(label=>label.presentation.targetId===5)?.text.includes('보호막 700'),'missing final shield falls back to the strongest report, not their sum');
  labels.length=0;sounds.length=0;native.scene.supportFeedback({attacks:[{skill:{heals:[{id:999,amount:100}],shields:[{id:999,amount:200}],buffs:[{id:999,power:.8}],bindings:[{id:'unavailable',duration:3}]}}]},shot);
  check(labels.length===0&&sounds.length===0,'unavailable ally and enemy IDs produce neither text nor heal audio');
  labels.length=0;sounds.length=0;native.scene.signals({...shot,p:.48,event,signals:[{kind:'hero',at:.48}]});
  check(labels.length===4&&sounds.join(',')==='heal','native hero impact invokes the consolidated support flow exactly once');
 }finally{ctx.BattleAudio=priorAudio;native.scene.clearEffects();}
});
quality();
console.log('phaser-signature-skills: '+checks+' native timing, IDs, six-hero cutin, mouth, quality and lifecycle checks passed');
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
