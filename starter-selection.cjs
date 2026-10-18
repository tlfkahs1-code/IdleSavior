'use strict';
const D=require('./game-data.js');
const version=1,jobs=Object.freeze(['warrior','priest','knight']);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const emptyHistory=value=>value===undefined||Array.isArray(value)&&value.length===0;
function classify(state){
 if(!object(state)||!Object.hasOwn(state,'starterSelection'))return {status:'legacy',reason:'기존 계정은 현재 동료와 성장 기록을 유지합니다.'};
 const marker=state.starterSelection;if(!object(marker))return {status:'blocked',reason:'최초 직업 선택 저장 기록을 확인하세요.'};
 if(marker.version!==version)return {status:'blocked',reason:'새로운 최초 선택 저장 버전입니다. 업데이트가 필요합니다.'};
 if(marker.status==='pending'&&marker.selectedJob===null&&Array.isArray(state.heroes)&&state.heroes.length===0&&Array.isArray(state.party)&&state.party.length===0&&emptyHistory(state.unlockedClasses)&&emptyHistory(state.retiredClasses))return {status:'pending',reason:''};
 if(marker.status==='selected'&&jobs.includes(marker.selectedJob))return {status:'selected',reason:'첫 직업을 이미 선택했습니다.'};
 return {status:'blocked',reason:'최초 직업 선택 저장 기록과 기존 동료·영구 획득 기록을 확인하세요.'};
}
function pending(state){return classify(state).status==='pending';}
function initialize(state){state.starterSelection={version,status:'pending',selectedJob:null};return state.starterSelection;}
function view(state){
 const marker=object(state?.starterSelection)?state.starterSelection:null,{status,reason}=classify(state);
 const canSelect=status==='pending';return {version,status,selectedJob:typeof marker?.selectedJob==='string'?marker.selectedJob:null,required:status==='pending'||status==='blocked',canSelect,reason,choices:jobs.map(job=>({job,name:D.jobs[job].name,role:D.jobs[job].role,description:D.jobs[job].role}))};
}
function validate(state,args){
 if(!object(args)||Object.keys(args).length!==1||Object.keys(args)[0]!=='job'||!jobs.includes(args.job))throw Error('최초 직업 선택 요청이 올바르지 않습니다');
 const status=view(state);if(!status.canSelect)throw Error(status.reason);
 if(state.heroes?.length||state.party?.length||state.unlockedClasses?.length||state.retiredClasses?.length)throw Error('기존 동료와 영구 획득 기록이 있는 계정은 최초 선택을 할 수 없습니다.');
 const mission=D.recruitMissions.find(entry=>entry.job===args.job);if(!mission)throw Error('등록된 최초 직업을 확인하세요');return mission;
}
function complete(state,job){state.starterSelection={...state.starterSelection,version,status:'selected',selectedJob:job};return state.starterSelection;}
module.exports={version,jobs,pending,initialize,view,validate,complete};
