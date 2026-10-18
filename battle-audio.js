/* Restrained synthesized battle cues. Only an explicit gesture may enable audio. */
(function(root){
'use strict';
const MAX_VOICES=12,active=new Set(),last=new Map(),pauseReasons=new Set();
const cooldown={step:.27,windup:.11,hit:.075,heal:.22,loot:.7,evade:.08,block:.08,enemy:.075};
let context=null,master=null,compressor=null,noise=null,enabled=false,volume=.35,activation=0,take=0;
const available=()=>!!(root.AudioContext||root.webkitAudioContext);
const paused=()=>pauseReasons.size>0||!!root.document?.hidden;
function silence(){for(const voice of [...active]){try{voice.source.stop();}catch{}voice.release();}last.clear();}
function updateMaster(){if(master)master.gain.value=enabled&&!paused()?volume:0;}
function background(){if(paused())silence();updateMaster();}
async function enable(value){
 const request=++activation;
 if(!value){enabled=false;silence();updateMaster();return false;}
 if(!available())return false;
 try{
  if(!context){
   context=new (root.AudioContext||root.webkitAudioContext)();master=context.createGain();master.gain.value=0;
   // A soft bus ceiling controls stacked cues; synthesis stays quiet before this stage.
   compressor=context.createDynamicsCompressor();compressor.threshold.value=-18;compressor.knee.value=18;compressor.ratio.value=4;compressor.attack.value=.004;compressor.release.value=.16;
   master.connect(compressor);compressor.connect(context.destination);
   noise=context.createBuffer(1,Math.ceil(context.sampleRate*.32),context.sampleRate);const samples=noise.getChannelData(0);let seed=719;
   for(let i=0;i<samples.length;i++){seed=(1664525*seed+1013904223)>>>0;samples[i]=(seed/4294967296*2-1);}
  }
  await context.resume();if(request!==activation)return false;
  enabled=context.state==='running';updateMaster();return enabled;
 }catch{if(request===activation){enabled=false;silence();updateMaster();}return false;}
}
function setVolume(value){const n=Number(value);volume=Number.isFinite(n)?Math.max(0,Math.min(.75,n)):0;updateMaster();}
function track(source,nodes){
 const voice={source,release(){if(!active.delete(voice))return;for(const node of nodes)try{node.disconnect();}catch{}}};
 active.add(voice);source.onended=voice.release;return voice;
}
function render(note,pitch,scale){
 const t=context.currentTime+(note.delay||0),duration=note.duration,g=context.createGain(),nodes=[g];let source;
 try{
  if(note.noise){
   source=context.createBufferSource();source.buffer=noise;const filter=context.createBiquadFilter();nodes.push(filter);filter.type='bandpass';filter.frequency.setValueAtTime(note.frequency*pitch,t);filter.frequency.exponentialRampToValueAtTime(Math.max(45,(note.end||note.frequency)*pitch),t+duration);filter.Q.value=note.q||.7;source.connect(filter);filter.connect(g);
  }else{
   source=context.createOscillator();source.type=note.type||'sine';source.frequency.setValueAtTime(note.frequency*pitch,t);source.frequency.exponentialRampToValueAtTime(Math.max(25,(note.end||note.frequency)*pitch),t+duration);source.connect(g);
  }
  nodes.push(source);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(note.gain*scale,t+Math.min(.008,duration/5));g.gain.exponentialRampToValueAtTime(.0001,t+duration);g.connect(master);
  const voice=track(source,nodes);try{source.start(t);source.stop(t+duration+.008);}catch(error){try{source.stop();}catch{}voice.release();throw error;}
 }catch(error){for(const node of nodes)try{node.disconnect();}catch{}throw error;}
}
const tone=(frequency,end,duration,gain,type='sine',delay=0)=>({frequency,end,duration,gain,type,delay});
const brush=(frequency,end,duration,gain,q=.7)=>({noise:true,frequency,end,duration,gain,q});
function recipe(kind,details){
 if(kind==='step')return [brush(360,180,.045,.045)];
 if(kind==='windup')return [brush(1300,2250,.075,.055)];
 if(kind==='heal')return [tone(523,659,.22,.055),tone(784,1047,.27,.035,'sine',.055)];
 if(kind==='loot')return [tone(1047,1175,.17,.055),tone(1568,1760,.24,.035,'sine',.075)];
 if(kind==='evade')return [brush(2000,3300,.065,.045)];
 if(kind==='block')return [brush(2700,1450,.065,.085,1.2),tone(860,570,.14,.045,'triangle')];
 if(kind==='enemy')return [brush(670,300,.075,.075),tone(100,49,.105,.065)];
 if(kind!=='hit')return null;
 const element=details.element||'physical';let notes;
 if(element==='fire')notes=[brush(720,220,.17,.11),tone(125,43,.16,.075)];
 else if(element==='cold')notes=[brush(3600,2200,.085,.065,1.1),tone(1320,1720,.18,.035),tone(1960,1550,.12,.022,'sine',.025)];
 else if(element==='lightning')notes=[brush(3900,1300,.045,.09,1.3),tone(220,65,.08,.035,'triangle'),brush(3000,1800,.035,.035)];
 else if(element==='holy')notes=[tone(698,880,.18,.055),tone(1047,1175,.23,.03,'sine',.02),brush(1900,2400,.07,.025)];
 else if(element==='poison')notes=[brush(950,350,.16,.065,1.6),tone(185,110,.16,.04,'triangle')];
 else if(element==='dark')notes=[tone(130,61,.20,.065),tone(195,92,.18,.022,'triangle'),brush(480,190,.13,.04)];
 else if(element==='arcane')notes=[tone(392,784,.16,.045,'triangle'),tone(588,1175,.19,.026,'sine',.025),brush(2300,1200,.07,.03)];
 else notes=[brush(details.critical?1800:1250,650,.055,.09),tone(details.critical?155:118,46,details.critical?.13:.085,.075)];
 // One body layer makes real skill packets broader without making every attack loud.
 if(details.skill||details.ultimate)notes.push(tone(details.ultimate?78:96,40,details.ultimate?.23:.17,.045));
 return notes;
}
function play(kind,details={}){
 if(!enabled||!context||context.state!=='running'||paused()||volume===0)return false;
 details=details&&typeof details==='object'?details:{};const notes=recipe(kind,details);if(!notes)return false;
 const t=context.currentTime,previous=last.get(kind);
 if((previous!==undefined&&t>=previous&&t-previous<cooldown[kind])||active.size+notes.length>MAX_VOICES)return false;
 last.set(kind,t);const varied=['hit','enemy','step'].includes(kind),pitch=varied?Math.pow(2,((take++%3)-1)/48):1,scale=kind==='hit'&&details.critical?1.12:1;
 try{for(const note of notes)render(note,pitch,scale);return true;}catch{silence();return false;}
}
root.document?.addEventListener?.('visibilitychange',background);
for(const target of [root,root.document]){
 target?.addEventListener?.('idlesavior-native-pause',()=>{pauseReasons.add('native');background();});
 target?.addEventListener?.('idlesavior-native-resume',()=>{pauseReasons.delete('native');background();});
}
root.addEventListener?.('pagehide',()=>{pauseReasons.add('page');background();});
root.addEventListener?.('pageshow',()=>{pauseReasons.delete('page');background();});
root.BattleAudio={enable,setVolume,play,available,get enabled(){return enabled;},get volume(){return volume;},get diagnostics(){return {activeVoices:active.size,maxVoices:MAX_VOICES,paused:paused(),state:context?.state||'uninitialized'};}};
})(globalThis);
