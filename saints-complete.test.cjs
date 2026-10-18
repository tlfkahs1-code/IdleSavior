'use strict';
// Independent replacement-pack regression: no account database or server is used.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
let checks=0;
function ok(value,message){checks++;assert(value,message);}
function equal(actual,expected,message){checks++;assert.deepEqual(actual,expected,message);}
const here=__dirname;
function read(relative){return fs.readFileSync(path.join(here,relative));}
function json(relative){return JSON.parse(read(relative).toString('utf8'));}

// Decode actual packed pixels with Node's standard library, not the pack generator.
function rgbaPng(relative){
 const file=read(relative);equal(file.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]),relative+' PNG signature');
 let width,height,parts=[];
 for(let offset=8;offset<file.length;){const length=file.readUInt32BE(offset),type=file.toString('ascii',offset+4,offset+8),data=file.subarray(offset+8,offset+8+length);offset+=12+length;
  if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);equal([data[8],data[9],data[10],data[11],data[12]],[8,6,0,0,0],relative+' lossless noninterlaced RGBA8');}
  if(type==='IDAT')parts.push(data);if(type==='IEND')break;
 }
 const raw=zlib.inflateSync(Buffer.concat(parts)),stride=width*4,out=Buffer.alloc(stride*height);equal(raw.length,(stride+1)*height,relative+' scanline size');
 const paeth=(a,b,c)=>{const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c;};
 for(let y=0;y<height;y++){const row=y*stride,start=y*(stride+1),filter=raw[start];ok(filter<=4,relative+' valid PNG row filter');
  for(let x=0;x<stride;x++){const left=x>=4?out[row+x-4]:0,up=y?out[row+x-stride]:0,corner=y&&x>=4?out[row+x-stride-4]:0;
   out[row+x]=(raw[start+1+x]+(filter===0?0:filter===1?left:filter===2?up:filter===3?Math.floor((left+up)/2):paeth(left,up,corner)))&255;
  }
 }
 return {width,height,pixels:out};
}

const runtime=json('assets/saints-complete-v1/runtime.json'),assets=require('./saints-complete-assets.js');
equal(assets,runtime,'generated JS and disk manifest have the same data');equal(assets.sourceCanvas,[384,384]);equal(assets.pivot,[192,348]);
const actions={idle:6,special_idle:6,walk:8,run:8,basic_attack:6,attack_variant:6,skill_cast:8,buff:8,special_skill:12,debuff:8,hit:4,heavy_hit:4,guard:4,down:6,death:6,victory:6,entry:6,select:4};
const variantEntries=Object.entries(assets.variants);equal(variantEntries.length,4);
const packed=new Map(),allFrames=new Map();
for(const page of assets.atlases){
 const image=rgbaPng(page.png),atlas=json(page.atlas);ok(image.width<=2048&&image.height<=2048,'GPU atlas never exceeds 2048');equal(page.size,[image.width,image.height]);equal(page.frames,atlas.frames,'adapter and actual atlas coordinates agree');packed.set(page.texture,image);
 for(const [name,frame] of Object.entries(page.frames)){ok(!allFrames.has(name),'one packed route per frame');allFrames.set(name,{page,frame});}
}
equal(allFrames.size,488,'464 body frames plus 24 independent FX frames');
let bodyCount=0,fxCount=0;const sourceRoot='work/saints-complete-v1-source/IdleSavior_Saintess_FallenSaintess_Tier4_9_Animations_v1';
const sourceAvailable=fs.existsSync(path.join(here,sourceRoot)),restored=[];
for(const [name,{page,frame}]of allFrames){
 const r=frame.frame,s=frame.spriteSourceSize,image=packed.get(page.texture);equal(frame.sourceSize,{w:384,h:384});equal(frame.pivot,{x:.5,y:.90625});ok(!frame.rotated,'no rotated sprite or accidental mirroring');
 ok(r.x>=0&&r.y>=0&&r.x+r.w<=image.width&&r.y+r.h<=image.height,'packed crop stays inside texture');equal([s.w,s.h],[r.w,r.h]);
 const [appearance,action,index]=name.split('/'),effect=appearance==='holy_ultimate'||appearance==='fallen_ultimate';if(effect)fxCount++;else bodyCount++;
 if(sourceAvailable){
  const original=rgbaPng(`${sourceRoot}/${effect?'fx/frames_384':'frames_384'}/${appearance}/${effect?'':action+'/'}${action}_${index}.png`),canvas=Buffer.alloc(384*384*4);equal([original.width,original.height],[384,384]);
  for(let y=0;y<r.h;y++)image.pixels.copy(canvas,((s.y+y)*384+s.x)*4,((r.y+y)*image.width+r.x)*4,((r.y+y)*image.width+r.x+r.w)*4);
  ok(canvas.equals(original.pixels),name+' restored trim is byte-identical to native 384px RGBA');restored.push(name);
 }
}
equal([bodyCount,fxCount],[464,24]);
for(const [name,v]of variantEntries){equal(Object.keys(v.actions).sort(),Object.keys(actions).sort(),name+' has every supplied motion');
 for(const [action,count]of Object.entries(actions)){equal(v.actions[action].length,count);equal(v.clips[action].duration,v.actions[action].reduce((sum,f)=>sum+f.duration,0));
  for(const f of v.actions[action]){const item=allFrames.get(f.frame);ok(item,'animation frame exists in packed texture');equal(f.texture,item.page.texture);equal(f.sourceFacing,'right');equal(f.authoredFlip,false);equal(f.scale,1,'pose cannot resize the body per frame');equal(f.origin,[.5,.90625]);}
 }
 ok(v.displayScale>0&&Number.isFinite(v.displayScale),'one fixed display scale per appearance');
 for(const hold of ['death','victory','guard']){equal(v.clips[hold].loop,false);equal(v.clips[hold].holdLast,true);}
}

// Register over the actual existing atlas catalogue, keeping other jobs intact.
const engine=require('./engine.js'),base=require('./phaser-assets.js');
const unaffected=Object.fromEntries(Object.entries(base.heroes).filter(([name])=>!/^saint:|^fallen:/.test(name))),unrelatedKeys=new Map();
for(const job of ['warrior','mage','priest','archer','spellblade','knight','shaman'])for(const tier of [1,4,7,8,9])unrelatedKeys.set(job+':'+tier,base.heroKey({job,tier}));
const art=require('./saints-complete-art.js'),motion=require('./saints-complete-motion.js');
ok(base.saintsCompleteRegistered,'actual atlas catalogue registers replacement');
for(const [name,value]of Object.entries(unaffected))equal(base.heroes[name],value,'unrelated class definition preserved');
for(const [key,value]of unrelatedKeys){const [job,tier]=key.split(':');equal(base.heroKey({job,tier:Number(tier)}),value,'unrelated class routing preserved');}
ok(!base.atlases.some(p=>/^hero-(?:saint|fallen)-|^fallen-right-/.test(p.texture)),'retired character atlases cannot preload');
ok(!Object.keys(base.heroes).some(k=>/^(?:saint|fallen):/.test(k)),'old actor definitions removed');
const atlasCount=base.atlases.length;equal(art.register(base),false,'register is idempotent');equal(base.atlases.length,atlasCount);
for(const job of ['saint','fallen'])for(let tier=1;tier<=9;tier++){
 const hero={id:31,job,tier,level:100,skillCursor:2,cooldown:3,equipment:{weapon:'preserved'}},before=JSON.stringify(hero),v=art.variant(hero);
 equal(v.job,job);equal(v.key,`saints-complete:${job==='saint'?'saintess':'fallen_saintess'}_tier${tier>=8?'8_9':'4_7'}`,'4-9 mapping and visual-only legacy1-3 fallback');equal(base.heroKey(hero),v.key);equal(JSON.stringify(hero),before,'visual selection never migrates hero data');
}
equal(art.supports({job:'priest'}),false);equal(art.draw({}, {job:'mage'},0,0,100),false);

const expected={saint:{'빛의 치유':'buff','천사의 축복':'buff','신성한 심판':'skill_cast','천국의 문':'buff','천상의 강림':'special_skill'},fallen:{'타락의 구속':'skill_cast','어둠의 치유':'buff','타락한 날개':'buff','저주받은 심판':'debuff','영원의 제단':'buff','흑화한 천벌':'special_skill'}};
let skillMappings=0;
for(const job of ['saint','fallen']){
 equal(engine.skillDefs[job].spells.map(s=>s.name),Object.keys(expected[job]),'mapping covers actual existing spells, not invented skills');
 for(const skill of engine.skillDefs[job].spells){
  skillMappings++;const hero={id:1,job,tier:4,level:100},attack={id:1,job,damage:123,swings:1,skill:{...skill}},event={token:'skill-'+skill.name,start:2000,enemy:{hp:1000},attacks:[attack],target:2,retaliation:0};event.duration=motion.packetDuration(event,900);
  const snapshot=JSON.stringify({hero,attack,event}),name=motion.action(attack,hero),impact=event.start+.48*event.duration;
  equal(name,expected[job][skill.name]);equal(motion.pose(hero,{},event,100,impact,new Map()).frame,motion.impact(hero,name),'authored release frame agrees with existing .48 server cue');
  equal(motion.pose(hero,{},event,100,impact-.01,new Map()).frame,motion.impact(hero,name)-1,'release has not happened before existing cue');
  equal(JSON.stringify({hero,attack,event}),snapshot,'visual timing never edits attacks, cooldown, HP, or skill fields');
 }
 const hero={id:1,job,tier:4},q={animation:{state:'idle'}},dead=new Map();equal(motion.pose(hero,q,null,0,0,dead).frame,0);equal(motion.pose(hero,q,null,0,10000,dead).frame,5,'death holds final frame');
 const attack={id:1,job,damage:123},event={token:'victory',start:0,duration:900,enemy:{hp:0},attacks:[attack],target:2,retaliation:0},end=.48*event.duration-motion.strike(hero,'basic_attack')+motion.duration(hero,'basic_attack'),memory=new Map();
 equal(motion.pose(hero,q,event,100,end+1,memory).state,'victory');equal(motion.pose(hero,q,event,100,end+10000,memory).frame,5,'victory holds final frame until new battle event');
 for(const [name,count]of Object.entries(actions)){
  equal(motion.preview(hero,name,0).state,name);equal(motion.frame(hero,name,0),0);equal(motion.frame(hero,name,motion.duration(hero,name)+1),['idle','walk','run'].includes(name)?0:count-1,'loop or final pose follows clip purpose');
 }
 const moving=motion.pose(hero,{moving:true},null,100,0,new Map(),{moving:true});equal(moving.state,'walk');equal(motion.pose(hero,{},null,100,0,new Map(),{moving:true,retry:true}).state,'run');
}
equal(skillMappings,11);equal(motion.pose({id:8,job:'mage'},{animation:{state:'cast',frame:2}},null,100,0),{state:'cast',frame:2},'other jobs retain existing pose');

// A real timeline consumes immutable input; presentation must not mint attacks.
global.IdleEngine=engine;global.JourneyDirector=require('./journey.js');global.CombatMotion=require('./combat-motion.js');global.CombatFeedback=require('./combat-feedback.js');
const Timeline=require('./phaser-timeline.js').Timeline,state=engine.fresh();state.heroes=[{...state.heroes[0],job:'saint',tier:4,level:100,id:1}];state.party=[1];state.battle={stage:1,enemies:[],partyHp:[100],partyShield:[0]};
const packet={sequence:1,partyIds:[1],enemy:{stage:1,hp:500,max:500,enemies:[]},attacks:[{id:1,job:'saint',damage:50,skill:{...engine.skillDefs.saint.spells[0]}}],target:1,incoming:0,retaliation:0,partyHpBefore:[100],partyHpAfterOpening:[100],partyHpAfterAttacks:[100],partyHpAfter:[100],partyShieldBefore:[0],partyShieldAfter:[0],itemEffects:[]};
const packetBefore=JSON.stringify(packet),stateBefore=JSON.stringify(state),timeline=new Timeline();ok(timeline.enqueue(packet));ok(!timeline.enqueue(packet),'same server sequence cannot enqueue twice');timeline.update(state,0);for(let n=0;n<25;n++)timeline.update(state,50);
equal(JSON.stringify(packet),packetBefore,'existing event input preserved');equal(JSON.stringify(state),stateBefore,'existing state input preserved');

const report={status:'pass',checks,bodyFrames:bodyCount,fxFrames:fxCount,atlasPages:assets.atlases.length,atlasMax:2048,skills:skillMappings,pixelRestored:restored.length,pixelSourceAvailable:sourceAvailable,scope:'isolated static and presentation tests; no server or database modified'};
fs.mkdirSync(path.join(here,'outputs/saints-complete-integration-20261018'),{recursive:true});fs.writeFileSync(path.join(here,'outputs/saints-complete-integration-20261018/integration-tests.json'),JSON.stringify(report,null,2));
console.log('PASS:',JSON.stringify(report));if(!sourceAvailable)console.log('NOTE: native source ZIP extraction unavailable; byte-exact source reconstruction skipped.');
