'use strict';
const School=require('./school-system.js'),config=require('./school-mission-config.cjs');
const Recruitment=require('./recruitment.cjs'),D=require('./game-data.js'),World=require('./world-progression.js'),defaultRelease=require('./class-release.json');
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const integer=value=>Number.isSafeInteger(value)&&value>=0?value:0;
const copy=value=>JSON.parse(JSON.stringify(value));
function currentSchool(state){const trial={school:object(state?.school)?copy(state.school):{},heroes:[]};return School.ensure(trial);}
function receipts(school){const value=school.missions?.journeyCompletion;return {count:integer(value?.count),lastSequence:integer(value?.lastSequence)};}
function mission(school){const value=school.missions?.[config.id];return {accepted:value?.accepted===true,reported:value?.reported===true,claimed:value?.claimed===true,progress:{journey_completions:receipts(school).count}};}
function ensure(state){
 const school=School.ensure(state);if(school.version!==School.version)return school;
 if(!object(school.missions))school.missions={};
 school.missions.journeyCompletion={...(object(school.missions.journeyCompletion)?school.missions.journeyCompletion:{}),...receipts(school)};
 const previous=object(school.missions[config.id])?school.missions[config.id]:{};
 school.missions[config.id]={...previous,...mission(school),progress:{...(object(previous.progress)?previous.progress:{}),journey_completions:receipts(school).count}};
 return school;
}
function view(state){
 const school=currentSchool(state),stored=mission(school),progress={training_ground:integer(school.buildings?.training_ground),research:Math.max(integer(school.research?.attack),integer(school.research?.health)),journey_completions:stored.progress.journey_completions};
 const objectives=config.objectives.map(definition=>({...definition,current:definition.id==='journey_completion'?progress.journey_completions:progress[definition.id],complete:(definition.id==='journey_completion'?progress.journey_completions:progress[definition.id])>=definition.target})),complete=objectives.every(objective=>objective.complete),currentObjective=objectives.find(objective=>!objective.complete)||null;
 const status=stored.claimed?'claimed':stored.reported?'reported':!stored.accepted?'available':complete?'ready_to_report':'in_progress';
 const unavailable=school.version!==School.version?'새로운 학교 저장 버전입니다. 업데이트가 필요합니다.':school.revision>=Number.MAX_SAFE_INTEGER?'학교 기록을 갱신할 수 없습니다.':'';
 const acceptReason=unavailable||(stored.claimed?'이미 보상을 받았습니다.':stored.accepted||stored.reported?'이미 수락한 실습입니다.':'');
 const reportReason=unavailable||(!stored.accepted?'먼저 실습을 수락하세요.':stored.claimed?'이미 보상을 받았습니다.':stored.reported?'이미 보고한 실습입니다.':!complete?'실습 목표를 모두 완료한 뒤 보고하세요.':'');
 const claimReason=unavailable||(!stored.accepted?'먼저 실습을 수락하세요.':stored.claimed?'이미 보상을 받았습니다.':!stored.reported?'교수에게 먼저 실습 결과를 보고하세요.':!complete?'실습 목표를 모두 완료하세요.':!Number.isSafeInteger(integer(school.materials?.academy_token)+config.reward.academy_token)?'학교 증표 보유 한도를 확인하세요.':'');
 const actions={accept:{enabled:!acceptReason,reason:acceptReason},report:{enabled:!reportReason,reason:reportReason},claim:{enabled:!claimReason,reason:claimReason}};
 const amount=config.reward.academy_token,instructions={available:'정준권 교수에게 첫 학교 실습을 수락하세요.',in_progress:currentObjective?.systemInstruction||'',ready_to_report:'모든 실습 목표를 완료했습니다. 정준권 교수에게 결과를 보고하세요.',reported:'보고를 마쳤습니다. 학교 증표 '+amount+'개를 받으세요.',claimed:'첫 학교 실습을 마치고 학교 증표 '+amount+'개를 받았습니다.'};
 return {id:config.id,name:config.name,professor:copy(config.professor),temporary:config.temporary,status,...stored,progress,objectives,currentObjective,reward:copy(config.reward),systemInstruction:unavailable||instructions[status],canAccept:actions.accept.enabled,canReport:actions.report.enabled,canClaim:actions.claim.enabled,actions};
}
function followActions(school,stored,unlocked,complete,prerequisiteReason){
 const unavailable=school.version!==School.version?'새로운 학교 저장 버전입니다. 업데이트가 필요합니다.':school.revision>=Number.MAX_SAFE_INTEGER?'학교 기록을 갱신할 수 없습니다.':!unlocked?prerequisiteReason:'';
 const acceptReason=unavailable||(stored.accepted===true||stored.reported===true?'이미 수락한 실습입니다.':'');
 const reportReason=unavailable||(stored.accepted!==true?'먼저 실습을 수락하세요.':stored.reported===true?'이미 보고한 실습입니다.':!complete?'실습 목표를 모두 완료한 뒤 보고하세요.':'');
 return {accept:{enabled:!acceptReason,reason:acceptReason},report:{enabled:!reportReason,reason:reportReason},claim:{enabled:false,reason:'이 실습은 보고로 완료됩니다. 별도 보상은 없습니다.'}};
}
function followBase(definition,school,stored,unlocked,complete,objectives,instruction,prerequisiteReason){
 const status=!unlocked?'locked':stored.reported===true?'reported':stored.accepted!==true?'available':complete?'ready_to_report':'in_progress',actions=followActions(school,stored,unlocked,complete,prerequisiteReason);
 return {id:definition.id,name:definition.name,professor:copy(config.professor),temporary:config.temporary,status,accepted:stored.accepted===true,reported:stored.reported===true,claimed:false,reward:{},objectives,currentObjective:objectives.find(objective=>!objective.complete)||null,systemInstruction:status==='locked'?prerequisiteReason:status==='available'?'정준권 교수에게 '+definition.name+'을 수락하세요.':status==='ready_to_report'?'실습 목표를 완료했습니다. 정준권 교수에게 결과를 보고하세요.':status==='reported'?definition.name+' 보고를 마쳤습니다.':instruction,canAccept:actions.accept.enabled,canReport:actions.report.enabled,canClaim:false,actions};
}
function recruitTargets(state,releaseConfig){return Recruitment.missions(state,releaseConfig).filter(entry=>entry.released&&entry.job!==(state.starterSelection?.status==='selected'?state.starterSelection.selectedJob:'warrior'));}
function selectRecruit(state,releaseConfig){return recruitTargets(state,releaseConfig).filter(entry=>!entry.owned&&!entry.retired).sort((a,b)=>Number(b.ready)-Number(a.ready))[0]||null;}
function recruitView(state,school,releaseConfig){
 const definition=config.followUps[0],stored=object(school.missions?.[definition.id])?school.missions[definition.id]:{},unlocked=school.missions?.[config.id]?.claimed===true,all=recruitTargets(state,releaseConfig),allCompleted=all.every(entry=>entry.owned||entry.retired);
 const selected=stored.accepted===true?(stored.targetMissionId?Recruitment.missions(state,{...releaseConfig,activeOnly:false}).find(entry=>entry.id===stored.targetMissionId)||null:null):selectRecruit(state,releaseConfig);
 const complete=stored.accepted===true&&stored.targetMissionId?!!selected&&(selected.owned||selected.retired):allCompleted;
 const target=selected?{missionId:selected.id,job:selected.job,jobName:D.jobs[selected.job]?.name||selected.job,name:selected.name,conditions:copy(selected.conditions),ready:selected.ready,owned:selected.owned,retired:selected.retired}:null;
 const instruction=target?target.owned||target.retired?'기존 동료 영입 기록을 확인했습니다. 교수에게 결과를 보고하세요.':target.ready?'동료 미션에서 '+target.jobName+' 동료 받기를 누르세요.':'동료 미션에서 '+target.jobName+' 영입 조건을 완료하세요.':'현재 공개된 추가 동료의 영입 기록을 모두 확인했습니다. 교수에게 결과를 보고하세요.';
 const objectives=[{id:'recruitment',label:target?target.jobName+' 영입':allCompleted?'공개 동료 영입 기록 확인':'동료 영입 대상 확인',current:complete?1:0,target:1,complete,systemInstruction:instruction}];
 return {...followBase(definition,school,stored,unlocked,complete,objectives,instruction,'첫 학교 실습 보상을 받은 뒤 진행할 수 있습니다.'),targetMissionId:stored.accepted===true?stored.targetMissionId||null:selected?.id||null,target,allCompleted,progress:{complete,owned:target?.owned||false,retired:target?.retired||false,allCompleted},route:target?{recruitMissionId:target.missionId}:null};
}
function fieldTarget(state){const current=World.view(state),next=(Math.floor((current.stage-1)/World.roundsPerRegion)+1)*World.roundsPerRegion+1;return {stage:Math.min(World.maxStage,next),difficultyId:current.difficultyId};}
function validTarget(target){return object(target)&&Number.isSafeInteger(target.stage)&&target.stage>=1&&target.stage<=World.maxStage&&World.difficulties.some(entry=>entry.id===target.difficultyId);}
function fieldEvidence(state,school,target,stored){
 if(stored.progress?.completed===true)return true;
 const verified=integer(school.missions?.journeyCompletion?.verifiedCleared?.[target.difficultyId]);if(verified<=World.maxStage&&verified>=target.stage)return true;
 const adventure=state.adventure,track=adventure?.tracks?.[target.difficultyId];if(adventure?.version!==World.version||!object(track)||!Number.isSafeInteger(track.cleared)||track.cleared>World.maxStage||integer(track.cleared)<target.stage)return false;
 const legacy=adventure.legacy,baseline=object(legacy)?Math.max(integer(legacy.best),Math.max(0,integer(legacy.stage)-1)):0;
 return target.difficultyId!=='normal'||!object(legacy)||target.stage>baseline;
}
function fieldView(state,school){
 const definition=config.followUps[1],stored=object(school.missions?.[definition.id])?school.missions[definition.id]:{},unlocked=school.missions?.[config.followUps[0].id]?.reported===true,chosen=stored.accepted===true?stored.target:fieldTarget(state);
 if(!validTarget(chosen)){const objectives=[{id:'field_completion',label:'현장 실습 대상 확인',current:0,target:1,complete:false,systemInstruction:'실습 대상 기록을 확인하세요.'}];return {...followBase(definition,school,stored,unlocked,false,objectives,objectives[0].systemInstruction,config.followUps[0].name+'을 보고한 뒤 진행할 수 있습니다.'),target:null,route:null,progressRoute:null,progress:{complete:false}};}
 const world=World.view(state),track=world.tracks[chosen.difficultyId],cleared=integer(track?.cleared),difficultyUnlocked=world.difficultyUnlocked[chosen.difficultyId]===true,entryUnlocked=difficultyUnlocked&&cleared>=chosen.stage-1,complete=fieldEvidence(state,school,chosen,stored);
 const entryReason=!difficultyUnlocked?'아직 해금되지 않은 난이도입니다.':!entryUnlocked?chosen.stage+'라운드에 입장하려면 '+(chosen.stage-1)+'라운드까지 완료하세요.':'';
 const target={...World.describe(chosen.stage,chosen.difficultyId),canEnter:entryUnlocked,entryReason},route={difficulty:chosen.difficultyId,stage:chosen.stage},progressRoute={difficulty:chosen.difficultyId,stage:Math.min(chosen.stage,cleared+1,World.maxStage)};
 const instruction=complete?'현장 전투 완료 기록을 확인했습니다. 교수에게 결과를 보고하세요.':entryReason||target.difficultyName+' · '+target.name+' '+target.round+'라운드 (전체 '+target.stage+') 전투를 완료하세요.';
 const objectives=[{id:'field_completion',label:target.difficultyName+' · '+target.name+' '+target.round+'라운드 (전체 '+target.stage+') 전투 완료',current:complete?1:0,target:1,complete,systemInstruction:instruction}];
 return {...followBase(definition,school,stored,unlocked,complete,objectives,instruction,config.followUps[0].name+'을 보고한 뒤 진행할 수 있습니다.'),target,route,progressRoute,progress:{cleared,requiredCleared:chosen.stage-1,targetStage:chosen.stage,complete,difficultyUnlocked,entryUnlocked}};
}
function chainView(state,releaseConfig=defaultRelease){
 const school=currentSchool(state),safeState=object(state)?{...state,heroes:Array.isArray(state.heroes)?state.heroes:[]}:{heroes:[]};return [view(state),recruitView(safeState,school,releaseConfig),fieldView(safeState,school)];
}
function perform(state,args,releaseConfig=defaultRelease){
 if(!object(state)||!object(args)||Object.keys(args).length!==2||Object.keys(args).some(key=>!['id','verb'].includes(key))||![config.id,...config.followUps.map(entry=>entry.id)].includes(args.id)||!['accept','report','claim'].includes(args.verb))throw Error('학교 실습 요청 인자가 올바르지 않습니다');
 // Validate a read-only normalized copy first. Failure cannot migrate a legacy
 // save or change its progress, wallet, revision or shared hero context.
 const status=args.id===config.id?view(state):chainView(state,releaseConfig).find(entry=>entry.id===args.id),action=status.actions[args.verb];if(!action.enabled)throw Error(action.reason);
 const school=ensure(state);
 if(args.id!==config.id){
  const previous=object(school.missions[args.id])?school.missions[args.id]:{};school.missions[args.id]={...previous,accepted:previous.accepted===true,reported:previous.reported===true};const stored=school.missions[args.id];
  if(args.verb==='accept'){stored.accepted=true;if(args.id===config.followUps[0].id)stored.targetMissionId=status.targetMissionId;else{stored.target={...(object(stored.target)?stored.target:{}),stage:status.target.stage,difficultyId:status.target.difficultyId};stored.progress={...(object(stored.progress)?stored.progress:{}),completed:status.progress.complete};}}
  else stored.reported=true;
  school.revision++;return '정준권 교수 · '+status.name+(args.verb==='accept'?' 수락':' 보고 완료');
 }
 const stored=school.missions[config.id];
 if(args.verb==='accept')stored.accepted=true;
 else if(args.verb==='report')stored.reported=true;
 else{school.materials.academy_token+=config.reward.academy_token;stored.claimed=true;}
 school.revision++;
 return args.verb==='accept'?'정준권 교수 · 첫 학교 실습 수락':args.verb==='report'?'정준권 교수 · 첫 학교 실습 보고 완료':'첫 학교 실습 완료 · 학교 증표 '+config.reward.academy_token+'개 획득';
}
function recordCompletion(state,map,sequence,completedStage,completedDifficulty){
 // Called only by the economy's real encounter-completion branch. Lifetime
 // kill totals and client-supplied fields never create completion receipts.
 if(!object(state)||map!==config.map||!Number.isSafeInteger(sequence)||sequence<=0)return false;
 const school=currentSchool(state),prior=receipts(school);
 if(school.version!==School.version||sequence<=prior.lastSequence||prior.count>=Number.MAX_SAFE_INTEGER)return false;
 const live=ensure(state),receipt=live.missions.journeyCompletion;receipt.count=prior.count+1;receipt.lastSequence=sequence;
 live.missions[config.id].progress.journey_completions=receipt.count;
 if(Number.isSafeInteger(completedStage)&&completedStage>=1&&completedStage<=World.maxStage&&World.difficulties.some(entry=>entry.id===completedDifficulty)){
  receipt.verifiedCleared={...(object(receipt.verifiedCleared)?receipt.verifiedCleared:{}),[completedDifficulty]:Math.max(integer(receipt.verifiedCleared?.[completedDifficulty]),completedStage)};
  const field=live.missions[config.followUps[1].id];if(field?.accepted===true&&field.target?.stage===completedStage&&field.target?.difficultyId===completedDifficulty){if(!object(field.progress))field.progress={};field.progress.completed=true;field.progress.sequence=sequence;}
 }
 return true;
}
module.exports={config,ensure,view,chainView,perform,recordCompletion};
