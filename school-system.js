(function(root){
'use strict';
const Config=typeof module!=='undefined'&&module.exports?require('./school-config.js'):root.SchoolConfig;
const heroes=new WeakMap(),bonusKeys=['attackPct','hpPct','skillDamagePct'];
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const integer=(value,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(value)&&value>=0?Math.min(value,max):0;
const copy=value=>JSON.parse(JSON.stringify(value));
function zero(){return {attackPct:0,hpPct:0,skillDamagePct:0};}
function version(school){return Number.isSafeInteger(school?.version)&&school.version>=1?school.version:Config.version;}
function supported(school){return version(school)===Config.version;}
function refresh(school){
 if(!object(school.bonuses))school.bonuses={};
 const bonuses=zero();for(const definition of Config.research)bonuses[definition.bonus]+=integer(school.research[definition.id],Config.researchMaxLevel)*Config.bonusPerResearchLevel;
 for(const key of bonusKeys)school.bonuses[key]=bonuses[key];
 return school.bonuses;
}
function normalize(school){
 // A newer schema belongs to newer code. Preserve it verbatim and refuse upgrades.
 if(!supported(school))return school;
 school.version=Config.version;school.revision=integer(school.revision);
 for(const key of ['buildings','research','materials'])if(!object(school[key]))school[key]={};
 for(const definition of Config.buildings)school.buildings[definition.id]=integer(school.buildings[definition.id],Config.buildingMaxLevel);
 for(const definition of Config.research)school.research[definition.id]=integer(school.research[definition.id],Config.researchMaxLevel);
 school.materials.academy_token=integer(school.materials.academy_token);
 refresh(school);return school;
}
function bind(state){
 const school=object(state?.school)?state.school:null;
 for(const hero of Array.isArray(state?.heroes)?state.heroes:[])if(object(hero)){if(school)heroes.set(hero,school);else heroes.delete(hero);}
 return school;
}
function ensure(state){
 if(!object(state))throw Error('학교 상태를 확인하세요');
 if(!object(state.school))state.school={};
 normalize(state.school);bind(state);return state.school;
}
function currentSchool(state){
 return normalize(object(state?.school)?copy(state.school):{});
}
function upgradeStatus(school,kind,definition,state){
 const table=kind==='building'?'buildings':'research',level=integer(school[table]?.[definition.id],kind==='building'?Config.buildingMaxLevel:Config.researchMaxLevel);
 const max=kind==='building'?Config.buildingMaxLevel:Config.researchMaxLevel;
 const nextLevel=level<max?level+1:null;
 const cost={academy_token:nextLevel===null?0:nextLevel*(kind==='building'?Config.buildingCostPerLevel:Config.researchCostPerLevel)};
 const buildingLevel=kind==='research'?integer(school.buildings?.[definition.building],Config.buildingMaxLevel):undefined;
 const allowedMax=kind==='research'?Math.min(max,buildingLevel*Config.researchLevelsPerBuildingLevel):max;
 let reason='';
 if(!supported(school))reason='새로운 학교 저장 버전입니다. 업데이트가 필요합니다.';
 else if(state?.map==='damageboss'&&!state.damageBoss?.complete)reason='보스 도전 중에는 강화할 수 없습니다. 60초 도전을 마치거나 다른 지역으로 이동하세요.';
 else if(level>=max)reason='최대 레벨입니다.';
 else if(kind==='research'&&nextLevel>allowedMax){const buildingName=Config.buildings.find(value=>value.id===definition.building)?.name||'연계 건물',required=Math.ceil(nextLevel/Config.researchLevelsPerBuildingLevel);reason=buildingLevel===0?buildingName+' Lv.'+required+' 필요 · 건물 발전 후 연구 해금':'현재 건물의 연구 상한 도달 · '+buildingName+' Lv.'+required+' 필요 · 상위 연구 해금';}
 else if(integer(school.revision)>=Number.MAX_SAFE_INTEGER)reason='학교 기록을 갱신할 수 없습니다.';
 else if(integer(school.materials?.academy_token)<cost.academy_token)reason='학교 증표가 부족합니다.';
 const effects=kind==='building'?{currentResearchMax:Math.min(Config.researchMaxLevel,level*Config.researchLevelsPerBuildingLevel),nextResearchMax:nextLevel===null?null:Math.min(Config.researchMaxLevel,nextLevel*Config.researchLevelsPerBuildingLevel)}:{buildingLevel,effectPct:level*Config.bonusPerResearchLevel,nextEffectPct:nextLevel===null?null:nextLevel*Config.bonusPerResearchLevel};
 return {...definition,kind,level,current:level,next:nextLevel,nextLevel,cost,max,maxLevel:max,allowedMax,...effects,canUpgrade:!reason,reason};
}
function view(state){
 const school=currentSchool(state);
 return {version:school.version,revision:integer(school.revision),name:Config.name,temporary:Config.temporary,materialDefinitions:copy(Config.materials),materials:copy(school.materials||{}),bonuses:supported(school)?copy(school.bonuses):zero(),buildings:Config.buildings.map(definition=>upgradeStatus(school,'building',definition,state)),research:Config.research.map(definition=>upgradeStatus(school,'research',definition,state))};
}
function upgrade(state,args){
 if(!object(state)||!object(args)||Object.keys(args).some(key=>!['kind','id','expectedLevel'].includes(key))||!['building','research'].includes(args.kind)||typeof args.id!=='string'||!Number.isSafeInteger(args.expectedLevel)||args.expectedLevel<0)throw Error('학교 요청 인자가 올바르지 않습니다');
 const definitions=args.kind==='building'?Config.buildings:Config.research,definition=definitions.find(entry=>entry.id===args.id);
 if(!definition)throw Error('학교 시설이나 연구를 확인하세요');
 // Validate a copy first so failed/stale requests cannot even migrate the save.
 const school=currentSchool(state),status=upgradeStatus(school,args.kind,definition,state);
 if(!supported(school))throw Error(status.reason);
 if(status.level!==args.expectedLevel)throw Error('학교 레벨이 변경되었습니다. 최신 상태를 확인하세요');
 if(!status.canUpgrade)throw Error(status.reason);
 const live=ensure(state),table=args.kind==='building'?'buildings':'research';
 live.materials.academy_token-=status.cost.academy_token;
 live[table][definition.id]=status.nextLevel;live.revision++;refresh(live);bind(state);
 return definition.name+' '+status.nextLevel+'레벨 · 학교 증표 '+status.cost.academy_token+' 사용';
}
function forHero(hero){
 const school=object(hero)?heroes.get(hero):null;if(!school||!supported(school))return zero();
 return Object.fromEntries(bonusKeys.map(key=>[key,Number.isFinite(school.bonuses?.[key])&&school.bonuses[key]>=0?school.bonuses[key]:0]));
}
function fingerprint(school){
 const bonuses=supported(school)?school?.bonuses:undefined;
 return JSON.stringify([version(school),integer(school?.revision),...bonusKeys.map(key=>Number.isFinite(bonuses?.[key])&&bonuses[key]>=0?bonuses[key]:0)]);
}
function inherit(sourceHero,clonedHero){
 if(!object(clonedHero))return clonedHero;
 const school=object(sourceHero)?heroes.get(sourceHero):undefined;
 if(school)heroes.set(clonedHero,school);else heroes.delete(clonedHero);
 return clonedHero;
}
function heroFingerprint(hero){return fingerprint(object(hero)?heroes.get(hero):undefined);}
const api={version:Config.version,ensure,upgrade,view,bind,forHero,fingerprint,inherit,heroFingerprint};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.School=api;
})(typeof globalThis!=='undefined'?globalThis:this);
