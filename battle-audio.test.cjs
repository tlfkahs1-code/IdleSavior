'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'battle-audio.js'),'utf8');
function fixture({unsupported=false,deferred=false}={}){
 const listeners=new Map(),documentListeners=new Map(),sources=[],contexts=[],gains=[];let buffers=0,resumeResolve;
 const param=()=>({value:0,events:[],setValueAtTime(value,time){this.events.push({kind:'set',value,time});},exponentialRampToValueAtTime(value,time){this.events.push({kind:'ramp',value,time});}});
 const node=()=>({connections:[],disconnected:false,connect(next){this.connections.push(next);},disconnect(){this.disconnected=true;}});
 const voice=kind=>{const n={...node(),kind,frequency:param(),started:false,stops:[],start(at){this.started=true;this.startAt=at;},stop(at){this.stops.push(at);if(at===undefined)this.finish();},finish(){this.onended?.();}};sources.push(n);return n;};
 class Context{
  constructor(){this.state='suspended';this.currentTime=0;this.sampleRate=8000;this.destination=node();contexts.push(this);}
  resume(){if(deferred)return new Promise(resolve=>{resumeResolve=()=>{this.state='running';resolve();};});this.state='running';return Promise.resolve();}
  createGain(){const n={...node(),gain:param()};gains.push(n);return n;}
  createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()};}
  createBuffer(channels,length){buffers++;return {getChannelData:()=>new Float32Array(length)};}
  createBufferSource(){return voice('noise');}
  createOscillator(){return voice('tone');}
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()};}
 }
 const add=(map,name,fn)=>{if(!map.has(name))map.set(name,[]);map.get(name).push(fn);};
 const box={document:{hidden:false,addEventListener:(name,fn)=>add(documentListeners,name,fn)},addEventListener:(name,fn)=>add(listeners,name,fn)};
 if(!unsupported)box.AudioContext=Context;vm.createContext(box);vm.runInContext(source,box);
 return {audio:box.BattleAudio,box,sources,contexts,gains,get buffers(){return buffers;},advance(amount=1){contexts[0].currentTime+=amount;},finish(){sources.forEach(s=>s.finish());},dispatch(name,target='window'){for(const fn of (target==='document'?documentListeners:listeners).get(name)||[])fn();},resolveResume(){resumeResolve();}};
}
test('explicit activation, unsupported fallback, one reusable buffer, bounded volume and known cues',async()=>{
 const f=fixture(),a=f.audio;assert.equal(a.play('hit'),false);assert.equal(f.contexts.length,0);assert.equal(a.diagnostics.state,'uninitialized');
 assert.equal(await a.enable(true),true);assert.equal(f.contexts.length,1);assert.equal(f.buffers,1);assert.equal(a.play('unknown'),false);assert.equal(f.sources.length,0);
 a.setVolume(10);assert.equal(a.volume,.75);a.setVolume(NaN);assert.equal(a.volume,0);assert.equal(a.play('hit'),false);a.setVolume(.35);
 for(const kind of ['step','windup','heal','loot','evade','block','enemy','hit']){assert.equal(a.play(kind),true,kind);f.finish();f.advance();}
 await a.enable(false);assert.equal(a.play('hit'),false);assert.equal(await a.enable(true),true);assert.equal(f.contexts.length,1);assert.equal(f.buffers,1);
 assert.equal(await fixture({unsupported:true}).audio.enable(true),false);
});
test('all eight elements have distinct bounded voices; skill adds body only to real marked packets',async()=>{
 const patterns=new Set();
 for(const element of ['physical','fire','cold','lightning','holy','poison','dark','arcane']){
  const f=fixture();await f.audio.enable(true);assert(f.audio.play('hit',{element}));
  patterns.add(JSON.stringify(f.sources.map(s=>[s.kind,s.type,s.frequency.events])));assert(f.audio.diagnostics.activeVoices<=3);
  const base=f.sources.length;f.finish();f.advance();assert(f.audio.play('hit',{element,skill:true}));assert.equal(f.audio.diagnostics.activeVoices,base+1);assert(f.audio.diagnostics.activeVoices<=4);
  for(const gain of f.gains.slice(1))for(const event of gain.gain.events)assert(event.value>0&&event.value<=.13,'finite quiet envelopes');
 }
 assert.equal(patterns.size,8,'poison/dark/arcane do not fall through to physical');
});
test('per-channel fatigue throttle retains important cues and enforces hard twelve-source cap',async()=>{
 const f=fixture(),a=f.audio;await a.enable(true);
 assert(a.play('hit'));assert.equal(a.play('hit'),false);assert(a.play('loot'),'rare loot has an independent lane');assert(a.play('step'));assert.equal(a.play('step'),false);
 for(let i=0;i<100;i++){f.advance(.08);a.play('hit',{element:'holy',skill:true});assert(a.diagnostics.activeVoices<=12);}
 assert(a.play('windup'));assert(a.play('block'));assert.equal(a.diagnostics.activeVoices,12);
 assert.equal(a.play('heal'),false,'no partial cue is allocated above budget');assert(f.sources.length<=12);
 f.finish();assert.equal(a.diagnostics.activeVoices,0);f.advance();assert(a.play('heal'),'source ends release budget');f.finish();f.finish();assert.equal(a.diagnostics.activeVoices,0,'repeated onended cannot make count negative');
});
test('mute and background cancel queued sources, keep preference, and do not unmute overlapping pauses',async()=>{
 const f=fixture(),a=f.audio;await a.enable(true);a.play('loot');assert.equal(a.diagnostics.activeVoices,2);
 await a.enable(false);assert.equal(a.diagnostics.activeVoices,0);assert(f.sources.every(s=>s.disconnected&&s.stops.includes(undefined)));assert.equal(f.gains[0].gain.value,0);
 await a.enable(true);a.play('heal');f.box.document.hidden=true;f.dispatch('visibilitychange','document');assert.equal(a.enabled,true);assert.equal(a.diagnostics.activeVoices,0);assert.equal(a.play('hit'),false);
 f.dispatch('idlesavior-native-pause');f.box.document.hidden=false;f.dispatch('visibilitychange','document');assert.equal(a.play('hit'),false,'document return cannot undo native pause');
 f.dispatch('pagehide');f.dispatch('idlesavior-native-resume');assert.equal(a.play('hit'),false,'native resume cannot undo page hide');f.dispatch('pageshow');assert(a.play('hit'));
 f.dispatch('idlesavior-native-pause','document');assert.equal(a.play('hit'),false);f.dispatch('idlesavior-native-resume','document');assert(a.play('hit'));
});
test('muting while AudioContext resume is pending cannot enable sound later',async()=>{
 const f=fixture({deferred:true}),pending=f.audio.enable(true);await f.audio.enable(false);f.resolveResume();assert.equal(await pending,false);assert.equal(f.audio.enabled,false);assert.equal(f.gains[0].gain.value,0);
});
