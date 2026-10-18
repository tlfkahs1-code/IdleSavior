(function(root){
'use strict';
const maxStage=50000,roundsPerRegion=10,layoutVersion=2;
const definitions=Object.freeze([
 {id:'forest',name:'마물의 숲',biome:0,index:0},
 {id:'graveyard',name:'황야의 무덤',biome:1,index:1},
 {id:'frost',name:'서리 협곡',biome:2,index:2}
].map(Object.freeze));
// Temporary five-person hunting tune, 2026-10-13. Progress/unlocks stay version 1.
// Equipment drop rates are independent. Legacy reward callers remain compatible.
const difficulties=Object.freeze([
 {id:'easy',name:'쉬움',unlockBest:1,hp:.65,damage:.65,reward:.9,gold:.85,xp:.9,essence:.9},
 {id:'normal',name:'보통',unlockBest:1,hp:.85,damage:.85,reward:1,gold:1,xp:1,essence:1},
 {id:'nightmare',name:'악몽',unlockBest:30,hp:1.2,damage:1.1,reward:1.12,gold:1.2,xp:1.18,essence:1.1},
 {id:'hell',name:'지옥',unlockBest:60,hp:1.65,damage:1.4,reward:1.25,gold:1.5,xp:1.4,essence:1.2},
 {id:'corruption',name:'타락',unlockBest:100,hp:2.25,damage:1.8,reward:1.4,gold:1.9,xp:1.65,essence:1.35}
].map(Object.freeze));
const huntingRules=Object.freeze({status:'temporary',partySize:5,healthBase:38,healthGrowth:1.09,healthLinear:.035,attackBase:6,attackGrowth:1.06,attackLinear:.009,growthCap:50,linearStart:51});
const bossRewards=Object.freeze({normal:Object.freeze({gold:1,essence:1}),region:Object.freeze({gold:3,essence:8})});
const integer=(value,min,max,fallback)=>Number.isFinite(value)?Math.max(min,Math.min(max,Math.floor(value))):fallback;
const difficulty=id=>difficulties.find(d=>d.id===id)||difficulties[1];
function combat(stage=1,difficultyId='normal'){
 stage=integer(stage,1,maxStage,1);const d=difficulty(difficultyId),r=huntingRules,early=Math.min(r.growthCap,stage-1),late=Math.max(0,stage-r.linearStart),round=(stage-1)%roundsPerRegion+1;
 return {health:r.healthBase*Math.pow(r.healthGrowth,early)*(1+late*r.healthLinear),attack:r.attackBase*Math.pow(r.attackGrowth,early)*(1+late*r.attackLinear),hp:d.hp,damage:d.damage,gold:d.gold,xp:d.xp,essence:d.essence,boss:bossRewards[round===10?'region':'normal']};
}
function describe(stage=1,difficultyId='normal'){
 stage=integer(stage,1,maxStage,1);const regionNumber=Math.floor((stage-1)/roundsPerRegion),region=definitions[regionNumber%definitions.length],d=difficulty(difficultyId),round=(stage-1)%roundsPerRegion+1;
 return {stage,regionIndex:region.index,regionId:region.id,name:region.name,round,expedition:Math.floor(regionNumber/definitions.length)+1,biome:region.biome,difficultyId:d.id,difficultyName:d.name,bossKind:round===10?'region':null};
}
function ensure(state,{fresh=false}={}){
 const stage=integer(state.stage,1,maxStage,1),best=integer(state.best,1,maxStage,1);let a=state.adventure;
 if(!a||a.version!==1||!a.tracks||typeof a.tracks!=='object'||Array.isArray(a.tracks)){
  a=state.adventure={version:1,layoutVersion,difficulty:'normal',tracks:{},legacy:{stage,best},travelSerial:0,travel:null};
  for(const d of difficulties)a.tracks[d.id]={stage:d.id==='normal'?stage:1,cleared:d.id==='normal'&&!fresh?Math.max(best,stage-1):0};
  // A persisted battle belongs to the old region layout, not to the migrated track.
  state.battle=null;state.events=[];
 }
 if(a.layoutVersion!==layoutVersion){
  const staleMidBoss=state.map==='journey'&&(state.battle?.adventure?.bossKind==='mid'||stage%10===5&&state.battle?.boss===true);
  if(staleMidBoss){state.battle=null;state.events=[];}
  a.layoutVersion=layoutVersion;
 }
 a.difficulty=difficulty(a.difficulty).id;
 for(const d of difficulties){const t=a.tracks[d.id];a.tracks[d.id]={stage:integer(t?.stage,1,maxStage,1),cleared:integer(t?.cleared,0,maxStage,0)};}
 a.travelSerial=integer(a.travelSerial,0,Number.MAX_SAFE_INTEGER,0);
 // stage remains the server's combat/economy scalar. Actions always update both.
 a.tracks[a.difficulty].stage=stage;state.stage=stage;state.best=Math.max(best,...Object.values(a.tracks).map(t=>t.cleared));
 return a;
}
function view(state){
 // Rendering never migrates or changes a save; work on the progression fields only.
 const copy={stage:state?.stage,best:state?.best,hold:state?.hold,map:state?.map,adventure:state?.adventure?JSON.parse(JSON.stringify(state.adventure)):undefined};
 const a=ensure(copy),current=a.tracks[a.difficulty],unlockedStage=Math.min(maxStage,current.cleared+1);
 return {...describe(current.stage,a.difficulty),cleared:current.cleared,unlockedStage,nextStage:copy.hold?current.stage:Math.min(maxStage,current.stage+1),tracks:a.tracks,difficultyUnlocked:Object.fromEntries(difficulties.map(d=>[d.id,copy.best>=d.unlockBest])),hold:copy.hold===true,travelSerial:a.travelSerial,travel:a.travel||null,map:copy.map||'journey',active:!copy.map||copy.map==='journey'};
}
function transition(state,from,to,reason,fromMap=state.map||'journey',toMap=state.map||'journey'){
 const a=ensure(state);a.travelSerial++;a.travel={serial:a.travelSerial,from:{...from},to:{...to},fromMap,toMap,reason};return a.travel;
}
function finish(state){
 const a=ensure(state),track=a.tracks[a.difficulty],from=describe(state.stage,a.difficulty);track.cleared=Math.max(track.cleared,state.stage);state.best=Math.max(state.best,state.stage);
 if(state.advance!==false&&!state.hold){state.stage=Math.min(maxStage,state.stage+1);track.stage=state.stage;const to=describe(state.stage,a.difficulty);if(from.regionIndex!==to.regionIndex||from.expedition!==to.expedition)transition(state,from,to,'advance');}
 return view(state);
}
function fail(state){ensure(state);return view(state);}
function select(state,args){
 if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!['difficulty','stage','hold'].includes(k)))throw Error('모험 선택 인자가 올바르지 않습니다');
 if(typeof args.difficulty!=='string'||!difficulties.some(d=>d.id===args.difficulty))throw Error('모험 난이도가 올바르지 않습니다');
 if(args.stage!==undefined&&(!Number.isInteger(args.stage)||args.stage<1||args.stage>maxStage))throw Error('모험 라운드가 올바르지 않습니다');
 if(args.hold!==undefined&&typeof args.hold!=='boolean')throw Error('반복 사냥 설정이 올바르지 않습니다');
 const a=ensure(state),d=difficulty(args.difficulty),track=a.tracks[d.id];if(state.best<d.unlockBest)throw Error('아직 해금되지 않은 난이도입니다');
 const stage=args.stage??track.stage;if(stage>Math.min(maxStage,track.cleared+1))throw Error('아직 도달하지 않은 라운드입니다');
 const from=describe(state.stage,a.difficulty),fromMap=state.map||'journey';
 a.difficulty=d.id;track.stage=stage;state.stage=stage;state.map='journey';state.paused=false;if(args.hold!==undefined)state.hold=args.hold;state.advance=!state.hold;
 state.battle=null;state.events=[];state.dungeonWave=1;state.dungeonReward=false;transition(state,from,describe(stage,d.id),'select',fromMap,'journey');return view(state);
}
const api={version:1,maxStage,roundsPerRegion,definitions,difficulties,difficulty,huntingRules,bossRewards,combat,describe,view,ensure,finish,fail,select,transition};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WorldProgression=api;
})(typeof globalThis!=='undefined'?globalThis:this);
