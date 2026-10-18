'use strict';
const {randomUUID}=require('node:crypto'),E=require('./engine.js');
const version=1,professor=Object.freeze({id:'professor_jeong',name:'정준권 교수'});
const statuses=new Set(['awaiting_choice','ready','running','result','completed','invalid']);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const copy=value=>value===undefined?null:JSON.parse(JSON.stringify(value));
const positive=value=>Number.isSafeInteger(value)&&value>0;
const time=value=>Number.isSafeInteger(value)&&value>=0;
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const hp=value=>Number.isFinite(value)&&value>=0;
const single=(value,test)=>Array.isArray(value)&&value.length===1&&test(value[0]);
const sameHero=(state,tutorial)=>state.heroes?.find(hero=>hero.id===tutorial.heroId&&hero.uuid===tutorial.heroUuid);
const matchesSelection=(state,hero)=>object(state.starterSelection)&&state.starterSelection.version===1&&state.starterSelection.status==='selected'&&['warrior','priest','knight'].includes(state.starterSelection.selectedJob)&&state.starterSelection.selectedJob===hero?.job&&hero.source==='starter';
const invalidInstruction='비정상 전투 결과가 확인되었습니다. 모의전을 다시 시작해 주세요.';
const defeatInstruction=invalidInstruction;
function initialize(state){state.professorTutorial={version,status:'awaiting_choice'};return state.professorTutorial;}
function binding(state,tutorial){const hero=sameHero(state,tutorial);return positive(tutorial?.heroId)&&uuid(tutorial?.heroUuid)&&!!hero&&matchesSelection(state,hero);}
function validEnemy(enemy){return object(enemy)&&enemy.key===professor.id&&enemy.id===professor.id&&enemy.kind==='tutorial_professor'&&enemy.max===100&&hp(enemy.hp)&&enemy.hp>0&&enemy.hp<=enemy.max;}
function validBattle(tutorial){const battle=tutorial.battle;return object(battle)&&battle.mode==='professor_tutorial'&&battle.runId===tutorial.runId&&battle.heroId===tutorial.heroId&&battle.heroUuid===tutorial.heroUuid&&battle.phase===tutorial.phase&&Number.isFinite(battle.max)&&battle.max>0&&hp(battle.hp)&&battle.hp>0&&battle.hp<=battle.max&&single(battle.enemies,validEnemy)&&battle.hp===battle.enemies[0].hp&&single(battle.partyHp,hp)&&single(battle.partyShield,hp);}
function validPacket(packet,tutorial,phase){
 if(!object(packet)||packet.professorTutorial?.runId!==tutorial.runId||packet.professorTutorial?.phase!==phase||packet.sequence!==phase||packet.combatTime!==phase||!single(packet.partyIds,id=>id===tutorial.heroId)||packet.target!==tutorial.heroId||!object(packet.enemy)||packet.enemy.max!==100||packet.enemy.focusId!==professor.id||!single(packet.enemy.enemies,validEnemy)||!Number.isFinite(packet.enemy.hp)||packet.enemy.hp<=0||packet.enemy.hp!==packet.enemy.enemies[0].hp||!Array.isArray(packet.attacks)||!Array.isArray(packet.enemyAttackers)||!Array.isArray(packet.itemEffects)||packet.itemEffects.length)return false;
 for(const key of ['partyHpBefore','partyHpAfterOpening','partyHpAfterAttacks','partyHpAfter','partyShieldBefore','partyShieldAfterOpening','partyShieldAfterAttacks','partyShieldAfter'])if(!single(packet[key],hp))return false;
 if(!hp(packet.retaliation)||!hp(packet.absorbed)||!hp(packet.incoming)||['partyShieldBefore','partyShieldAfterOpening','partyShieldAfterAttacks','partyShieldAfter'].some(key=>packet[key][0]!==0)||packet.partyHpAfterOpening[0]!==packet.partyHpBefore[0]||packet.partyHpAfterAttacks[0]!==packet.partyHpBefore[0])return false;
 const enemy=packet.enemy.enemies[0];if(!hp(enemy.hpBefore)||enemy.hpBefore<=0||enemy.hpAfterOpening!==enemy.hpBefore||enemy.hpAfterAttacks!==enemy.hp)return false;
 if(phase===1)return packet.attacks.length===1&&packet.attacks[0].id===tutorial.heroId&&packet.attacks[0].swings===1&&!packet.attacks[0].skill&&hp(packet.attacks[0].damage)&&packet.attacks[0].damage>0&&enemy.hpBefore===100&&enemy.hpBefore-packet.attacks[0].damage===enemy.hp&&packet.retaliation===0&&packet.incoming===0&&packet.enemyAttackers.length===0&&packet.partyHpBefore[0]>0&&packet.partyHpAfter[0]===packet.partyHpBefore[0];
 return packet.attacks.length===0&&enemy.hpBefore===enemy.hp&&single(packet.enemyAttackers,enemy=>enemy.key===professor.id&&enemy.kind==='tutorial_professor'&&enemy.id===professor.id)&&packet.partyHpBefore[0]>0&&packet.partyHpAfter[0]===0&&packet.retaliation===packet.partyHpBefore[0]&&packet.incoming===packet.retaliation&&packet.absorbed===0;
}
function validRun(tutorial){
 if(!uuid(tutorial.runId)||!time(tutorial.startedAt)||![0,1,2].includes(tutorial.phase)||!validBattle(tutorial)||!Array.isArray(tutorial.packets)||tutorial.packets.length!==tutorial.phase)return false;
 if(tutorial.packets.some((packet,index)=>!validPacket(packet,tutorial,index+1)))return false;
 if(tutorial.battle.max!==100||tutorial.battle.partyShield[0]!==0)return false;
 if(tutorial.phase>0&&(tutorial.battle.hp!==tutorial.packets.at(-1).enemy.hp||tutorial.battle.partyHp[0]!==tutorial.packets.at(-1).partyHpAfter[0]))return false;
 if(tutorial.phase===2&&(tutorial.packets[1].enemy.hp!==tutorial.packets[0].enemy.hp||tutorial.packets[1].partyHpBefore[0]!==tutorial.packets[0].partyHpAfter[0]||tutorial.battle.partyHp[0]!==0))return false;
 return tutorial.phase<2?tutorial.battle.partyHp[0]>0:true;
}
function validResult(tutorial){const result=tutorial.result;return tutorial.phase===2&&validRun(tutorial)&&object(result)&&result.winner==='professor'&&result.loser==='player'&&result.heroId===tutorial.heroId&&result.heroUuid===tutorial.heroUuid&&result.runId===tutorial.runId&&time(result.finishedAt)&&result.finishedAt===tutorial.startedAt+4000;}
function classify(state){
 if(!object(state)||!Object.hasOwn(state,'professorTutorial'))return {status:'exempt',reason:'기존 계정은 교수 모의전 없이 현재 진행을 유지합니다.'};
 const tutorial=state.professorTutorial;
 if(!object(tutorial)||tutorial.version!==version)return {status:'invalid',reason:'교수 모의전 저장 버전을 확인하세요. 업데이트가 필요합니다.',recoverable:false};
 if(!statuses.has(tutorial.status))return {status:'invalid',reason:invalidInstruction,recoverable:false};
 if(tutorial.status==='awaiting_choice')return !state.heroes?.length?{status:'awaiting_choice',reason:'첫 직업을 선택하면 정준권 교수와 모의전을 시작합니다.'}:{status:'invalid',reason:'선택한 캐릭터와 교수 모의전 기록을 확인하세요.',recoverable:false};
 if(tutorial.status==='completed')return positive(tutorial.heroId)&&uuid(tutorial.heroUuid)&&validResult(tutorial)&&time(tutorial.completedAt)&&tutorial.completedAt>=tutorial.result.finishedAt?{status:'completed',reason:'교수 모의전을 마쳤습니다.'}:{status:'invalid',reason:invalidInstruction,recoverable:binding(state,tutorial)&&uuid(tutorial.runId)};
 if(!binding(state,tutorial))return {status:'invalid',reason:'모의전에 등록된 캐릭터의 ID와 영구 식별자를 확인하세요.',recoverable:false};
 if(tutorial.status==='invalid')return {status:'invalid',reason:tutorial.invalidReason||invalidInstruction,recoverable:uuid(tutorial.runId)};
 if(tutorial.status==='ready')return tutorial.phase===0&&tutorial.runId===null&&tutorial.battle===null&&Array.isArray(tutorial.packets)&&tutorial.packets.length===0?{status:'ready',reason:'선택한 캐릭터로 정준권 교수와 모의전을 시작하세요.'}:{status:'invalid',reason:invalidInstruction,recoverable:uuid(tutorial.runId)};
 const valid=tutorial.status==='running'?tutorial.phase<2&&validRun(tutorial):validResult(tutorial)&&(tutorial.status!=='completed'||time(tutorial.completedAt)&&tutorial.completedAt>=tutorial.result.finishedAt);
 if(!valid){const lost=object(tutorial.battle)&&Number.isFinite(tutorial.battle.hp)&&tutorial.battle.hp<=0||tutorial.result?.winner==='player'||tutorial.result?.loser==='professor';return {status:'invalid',reason:lost?defeatInstruction:invalidInstruction,recoverable:uuid(tutorial.runId)};}
 return {status:tutorial.status,reason:tutorial.status==='running'?'기본 공격 뒤 교수의 반격을 기다리세요.':tutorial.status==='result'?'정준권 교수의 설명을 듣고 학교로 이동하세요.':'교수 모의전을 마쳤습니다.'};
}
function required(state){return !['exempt','completed'].includes(classify(state).status);}
function bindSelected(state,hero){
 if(!Object.hasOwn(state,'professorTutorial'))return null;
 const tutorial=state.professorTutorial;if(!object(tutorial)||tutorial.version!==version||tutorial.status!=='awaiting_choice')throw Error('교수 모의전 시작 기록을 확인하세요.');
 if(!positive(hero?.id)||!uuid(hero?.uuid)||!state.heroes?.includes(hero)||!matchesSelection(state,hero))throw Error('선택한 캐릭터의 영구 식별자와 최초 직업을 확인하세요.');
 state.professorTutorial={...tutorial,status:'ready',heroId:hero.id,heroUuid:hero.uuid,runId:null,phase:0,battle:null,packets:[],result:null};return state.professorTutorial;
}
function markInvalid(tutorial,reason){tutorial.status='invalid';tutorial.invalidReason=reason||invalidInstruction;}
function settle(state,now){
 const classification=classify(state),tutorial=state.professorTutorial;if(!object(tutorial)||tutorial.version!==version)return;
 if(classification.status==='invalid'){if(['ready','running','result','completed'].includes(tutorial.status))markInvalid(tutorial,classification.reason);return;}
 if(classification.status!=='running')return;
 for(const phase of [1,2]){
  if(tutorial.phase>=phase||now<tutorial.startedAt+phase*2000)continue;
  try{const packet=E.professorBattleStep(tutorial.battle,sameHero(state,tutorial),phase);tutorial.phase=phase;tutorial.packets.push(packet);if(!validRun(tutorial))throw Error(invalidInstruction);}
  catch(error){markInvalid(tutorial,tutorial.battle?.hp<=0?defeatInstruction:invalidInstruction);return;}
 }
 if(tutorial.phase===2){tutorial.result={winner:'professor',loser:'player',heroId:tutorial.heroId,heroUuid:tutorial.heroUuid,runId:tutorial.runId,finishedAt:tutorial.startedAt+4000};tutorial.status='result';if(!validResult(tutorial))markInvalid(tutorial,invalidInstruction);}
}
function view(state){
 const {status,reason,recoverable}=classify(state),tutorial=object(state?.professorTutorial)?state.professorTutorial:{},hero=binding(state,tutorial)?sameHero(state,tutorial):null;
 const battle=object(tutorial.battle)?copy(tutorial.battle):null,packets=Array.isArray(tutorial.packets)?copy(tutorial.packets):[],result=object(tutorial.result)?copy(tutorial.result):null;
 const value={version,status,required:!['exempt','completed'].includes(status),canStart:status==='ready',canRestart:status==='invalid'&&recoverable===true,canFinish:status==='result',canSchool:status==='result',heroId:positive(tutorial.heroId)?tutorial.heroId:null,heroUuid:typeof tutorial.heroUuid==='string'?tutorial.heroUuid:null,runId:typeof tutorial.runId==='string'?tutorial.runId:null,phase:[0,1,2].includes(tutorial.phase)?tutorial.phase:0,battle,packets,result,systemInstruction:reason};
 value.presenterView={mode:'professor_tutorial',professor:{...professor},heroes:hero?[copy(hero)]:[],party:hero?[hero.id]:[],battle:copy(battle),events:copy(packets),packets:copy(packets),phase:value.phase,paused:status!=='running',result:copy(result)};return value;
}
function perform(state,args,now){
 if(!object(args)||!['start','finish','school','restart'].includes(args.verb)||Object.keys(args).length!==(args.verb==='start'?2:3)||Object.keys(args).some(key=>!['verb','heroId',...(args.verb==='start'?[]:['runId'])].includes(key))||!positive(args.heroId)||args.verb!=='start'&&!uuid(args.runId))throw Error('교수 모의전 요청이 올바르지 않습니다.');
 if(!time(now)||now>Number.MAX_SAFE_INTEGER-4000)throw Error('교수 모의전 서버 시각을 확인하세요.');
 const current=view(state),tutorial=state.professorTutorial;
 if(current.heroId!==args.heroId||!binding(state,tutorial))throw Error('최초 선택한 캐릭터로만 교수 모의전을 진행할 수 있습니다.');
 if(args.verb!=='start'&&args.runId!==current.runId)throw Error('지난 모의전 식별자입니다. 현재 모의전을 확인하세요.');
 if(args.verb==='start'||args.verb==='restart'){
  if(args.verb==='start'?!current.canStart:!current.canRestart)throw Error(current.systemInstruction||'현재 모의전 단계에서 시작할 수 없습니다.');
  const runId=randomUUID(),hero=sameHero(state,tutorial),battle=E.createProfessorBattle(hero,runId);
  Object.assign(tutorial,{status:'running',runId,startedAt:now,phase:0,battle,packets:[],result:null});delete tutorial.invalidReason;delete tutorial.completedAt;
  if(!validRun(tutorial))markInvalid(tutorial,invalidInstruction);
  return tutorial.status==='invalid'?tutorial.invalidReason:'정준권 교수와 모의전을 시작합니다.';
 }
 if(args.verb==='finish'){
  if(!current.canFinish||now<tutorial.result.finishedAt)throw Error(current.systemInstruction||'교수의 반격이 끝난 뒤 결과를 확인하세요.');
  return '모의전 결과 · 정준권 교수 승리 · 플레이어 패배';
 }
 if(!current.canSchool||!validResult(tutorial)||now<tutorial.result.finishedAt)throw Error(current.systemInstruction||'정상 모의전 결과를 확인한 뒤 학교로 이동하세요.');
 tutorial.status='completed';tutorial.completedAt=now;state.lastTick=now;
 return '정준권 교수의 모의전을 마치고 학교로 이동합니다.';
}
module.exports={version,professor,initialize,bindSelected,settle,view,perform,required};
