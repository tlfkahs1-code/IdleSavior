'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const D=require('./sd-character-data'),A=require('./sd-character-assets'),M=require('./sd-character-motion');
const jobs={priest_sd:'priest',sword_saint:'swordsaint'};
let verifiedCells=0,verifiedSheets=0,verifiedEvents=0;
for(const [job,pack]of Object.entries(jobs)){
 const dir=path.join(__dirname,'assets/sd-character-pack',pack),source=JSON.parse(fs.readFileSync(path.join(dir,'animation_data',pack+'.json'),'utf8')),config=D.config(job),def=A.resourceGet({job}),manifest=A.manifestsFor(job);
 assert.equal(A.classKey({job}), 'sd:'+pack);assert.equal(config.characterId,pack);
 assert.equal(Object.keys(config.animations).length,24);assert.equal(source.animations.reduce((n,c)=>n+c.frameCount,0),268);
 assert.equal(manifest.length,48);assert.equal(A.manifestsFor(job,['idle']).length,1);assert(A.manifestsFor(job,'attack').every(m=>m.clip==='attack'));
 assert.deepEqual(def.footPivot,[110,232]);assert.equal(def.reverseFacing,false);assert.equal(def.idleVisibleHeight,141.474);
 for(const original of source.animations){
  const name=original.id,clip=M.clips(job)[name],frames=def.actions[name];
  assert.deepEqual(clip.durationsMs,original.durationsMs);assert.deepEqual(clip.events,original.events);assert.deepEqual(clip.end,original.end);assert.equal(frames.length,original.frameCount);
  let t=0;for(let i=0;i<frames.length;i++){const f=frames[i];assert.equal(M.frame(job,name,t),i);assert.equal(M.frame(job,name,t+f.duration-.001),i);assert.deepEqual(f.origin,[110/256,232/256]);assert.deepEqual(f.sourceAnchor,[110,232]);assert.equal(f.duration,original.durationsMs[i]);t+=f.duration;verifiedCells++;}
  assert.equal(M.duration(job,name),t);assert.equal(M.frame(job,name,t),clip.loop?0:clip.frameCount-1);
  const sampled=M.samplePose(job,name,t+.001);assert.equal(sampled.state,clip.end.type==='transition'?clip.end.next:name);
  if(clip.end.type==='hold')assert.equal(M.samplePose(job,name,t+10000).frame,clip.frameCount-1);
  for(const [layer,fx]of Object.entries(def.effects[name])){assert.equal(fx.length,frames.length);for(let i=0;i<fx.length;i++){assert.equal(fx[i].frame,frames[i].frame);assert.equal(fx[i].duration,frames[i].duration);assert.deepEqual(fx[i].origin,frames[i].origin);assert.equal(fx[i].scale,frames[i].scale);verifiedCells++;}}
  if(clip.events.some(e=>['damage','projectile','heal','shield','buff'].includes(e.type))){
   const atk={id:1,job,skill:{animation:name}},event={token:100,start:0,attacks:[atk],enemy:{hp:1},duration:0};event.duration=M.packetDuration(event,900);const unchanged=JSON.stringify(event),hit=event.duration*.48;
   assert(hit-M.strike(job,name)>=-.001);assert(hit-M.strike(job,name)+M.duration(job,name)<=event.duration+.001);
   const mem=new Map(),hero={id:1,job},q={x:0,y:0};
   assert.equal(M.pose(hero,q,event,1,hit-.001,mem,{}).frame,M.impact(job,name)-1);
   assert.equal(M.pose(hero,q,event,1,hit,mem,{}).frame,M.impact(job,name));
   const end=hit-M.strike(job,name)+M.duration(job,name);assert.equal(M.pose(hero,q,event,1,end,mem,{}).state,clip.end.next);assert.equal(M.pose(hero,q,event,1,end,mem,{}).frame,0,'return clip starts at its own frame zero');
   assert.equal(JSON.stringify(event),unchanged,'pose must not mutate authoritative event');
   assert.equal(M.frameAt(job,name,432,{duration:900,hitAt:432}),M.impact(job,name));
   assert.equal(M.frameAt(job,name,431.999,{duration:900,hitAt:432}),M.impact(job,name)-1);
   assert.equal(M.frameAt(job,name,900,{duration:900,hitAt:432}),clip.frameCount-1);
   verifiedEvents++;
  }
 }
 const report=JSON.parse(fs.readFileSync(path.join(dir,'qa/integration-validation.json'),'utf8'));
 assert.equal(report.matchingSourceFrameCells,572);assert.equal(report.bodyEdgeContactFrames.length,0);
 for(const m of manifest){
  const atlas=JSON.parse(fs.readFileSync(path.join(__dirname,m.atlas),'utf8')),png=fs.readFileSync(path.join(__dirname,m.png)),record=report.sheets.find(s=>s.clip===m.clip&&s.layer===m.layer);
  assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png[25],6,'native sheet must contain alpha');
  assert.equal(png.readUInt32BE(16),atlas.meta.size.w);assert.equal(png.readUInt32BE(20),atlas.meta.size.h);
  assert.equal(crypto.createHash('sha256').update(png).digest('hex'),record.sha256);assert.equal(record.alphaRange[0],0);
  assert.equal(Object.keys(atlas.frames).length,M.clips(job)[m.clip].frameCount);
  for(const f of Object.values(atlas.frames)){assert.deepEqual(f.pivot,{x:110/256,y:232/256});assert.deepEqual(f.sourceSize,{w:256,h:256});assert(f.frame.x+256<=atlas.meta.size.w);assert(f.frame.y+256<=atlas.meta.size.h);assert.equal(f.trimmed,false);}
  verifiedSheets++;
 }
 const mem=new Map(),h={id:1,job},q={x:0,y:0};assert.equal(M.pose(h,q,null,0,0,mem,{}).frame,0);assert.equal(M.pose(h,q,null,0,10000,mem,{}).frame,11);assert.equal(M.pose(h,q,null,100,10001,mem,{}).state,'idle');
 assert.equal(M.pose(h,q,null,100,10002,mem,{moving:true}).state,'walk');assert.equal(M.pose(h,{x:-2,y:0},null,100,10018,mem,{moving:true}).state,'back_walk');assert.equal(M.pose(h,q,null,100,10034,mem,{moving:true,retry:true}).state,'run');
 const win={token:101,start:11000,duration:900,enemy:{hp:0},attacks:[{id:1,job}]},end=win.start+.48*win.duration-M.strike(job,'attack')+M.duration(job,'attack');assert.equal(M.pose(h,q,win,100,end,mem,{}).state,'victory');assert.equal(M.pose(h,q,win,100,end+10000,mem,{}).frame,7);assert.equal(M.pose(h,q,{...win,token:102,attacks:[],enemy:{hp:1}},100,end+10001,mem,{}).state,'idle');
}
const target={heroes:{},atlases:[]};A.register(target);assert.deepEqual(target.atlases,[],'lazy sheets must stay out of initial atlas preload');assert(target.heroes['sd:priest']);assert.equal(A.resourceGet('unmapped'),null);assert.equal(M.owns('toString'),false);assert.equal(M.owns('priest'),false);
const saved=D.classMap;D.configureClassMap({priest:'priest',warrior:'swordsaint'},{replace:true});assert(M.owns('priest'));assert.equal(A.classKey({job:'warrior'}),'sd:swordsaint');assert.equal(A.resourceGet('priest'),A.heroes['sd:priest']);assert.equal(M.owns('priest_sd'),false);assert.throws(()=>D.configureClassMap({bad:'missing'}),/Unknown SD pack/);D.configureClassMap(saved,{replace:true});
assert.equal(M.impact('sword_saint','skill_absolute_counter'),8,'align damage rather than preceding shield');assert.equal(M.impact('priest_sd','ultimate_divine_dawn'),11,'align damage rather than earlier heal');assert.throws(()=>M.actionTiming('priest_sd','attack',{duration:0}),/positive/);
console.log(`PASS SD: ${verifiedSheets} native sheets/hashes, ${verifiedCells} body+split VFX cells, ${verifiedEvents} impact timelines, all authored frame boundaries, transparent RGBA/fixed pivots, class-local lazy manifests, mapping, return/hold/death/victory and immutable server packets.`);
