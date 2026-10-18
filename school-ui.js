/* School presentation consumes server views. The host owns navigation and saves. */
(function(root){
'use strict';
const doc=root.document,U=root.RPGUI,host=doc?.getElementById('game-content');
if(!doc||!U||!host)return;
const h=U.h,Config=root.SchoolConfig,Data=root.GameData;
const buildingIds=new Set((Config?.buildings||[]).map(value=>value.id)),researchIds=new Set((Config?.research||[]).map(value=>value.id));
const professorMissionIds=['first_school_practice','recruit_companion','next_field_practice'];
let api=null,model=null,hostRevision=-1,schoolRevision=-1,stamp='',cardStamp='',missionObjectiveStamp='',missionRecordStamp='',entered=false,epoch=0,pending=false,selection=null,opener=null,returnFocus=null,error='',success='',missionFeedback='',missionFeedbackId='',selectedMissionId='first_school_practice';
let recruitmentModel=null,recruitmentRevision=-1,recruitmentStamp='',recruitmentFeedback='',recruitmentFeedbackId='',focusedRecruitmentId='';
const heading=h('h2',{id:'school-title',tabindex:-1},'제논 황립대학교');
const materials=h('div',{id:'school-materials',className:'school-materials','aria-label':'학교 전용 재료'});
const bonuses=h('div',{id:'school-bonuses',className:'school-bonuses','aria-label':'현재 학교 효과'});
const buildings=h('div',{id:'school-buildings',className:'school-cards'}),research=h('div',{id:'school-research',className:'school-cards'});
const acquisitionText=h('p',{id:'school-acquisition-progress',className:'school-note'});
const acquisitionButton=h('button',{type:'button',className:'school-upgrade-button'},'지역 탐험으로 이동');
acquisitionButton.addEventListener('click',()=>{if(!busy())api?.navigate?.('regions');});
const acquisition=h('section',{id:'school-acquisition',className:'school-practice','aria-label':'반복 실습 · 학교 증표 획득'},h('h3',{},'모험 실습 · 반복'),acquisitionText,acquisitionButton);
const notice=h('p',{id:'school-status',className:'school-status',role:'status','aria-live':'polite'});
const temporary=h('p',{id:'school-temporary',className:'school-note'},'학교 발전 비용과 효과는 임시 밸런스입니다.');
const emblem=()=>h('img',{src:'assets/school/academy-crest.svg',className:'school-crest',alt:''});
const identity=h('div',{className:'school-identity'},emblem(),h('div',{},heading,h('small',{},'ZENON ROYAL ACADEMY'),h('p',{className:'school-motto'},'“지식은 힘이 되고,',h('br',{}),'그 힘은 당신의 미래를 바꿀 것이다.”')));
const overviewText=h('div',{id:'school-overview-stats'});
const overview=h('section',{className:'school-overview','aria-labelledby':'school-overview-title'},h('h3',{id:'school-overview-title'},'✧ 학교 현황'),h('div',{className:'school-overview-panel school-ornate'},emblem(),h('div',{className:'school-overview-values'},materials,overviewText),h('details',{className:'school-details'},h('summary',{},'상세 정보  ›'),bonuses,temporary)),acquisition);
const missionHeading=h('h3',{id:'school-professor-title',tabindex:-1},'정준권 교수');
const missionName=h('strong',{id:'school-mission-name'}),missionInstruction=h('p',{id:'school-mission-instruction',className:'school-note'});
const missionCondition=h('p',{id:'school-mission-condition',className:'school-note',hidden:true});
const missionTarget=h('p',{id:'school-mission-target',className:'school-note',hidden:true});
const missionSelectors=h('div',{className:'school-mission-selectors',role:'tablist','aria-label':'교수 실습 단계'});
for(const [index,id] of professorMissionIds.entries()){
 const button=h('button',{id:'school-mission-select-'+id,type:'button',role:'tab','data-school-mission-select':id,'aria-controls':'school-mission-body','aria-selected':id===selectedMissionId?'true':'false',tabindex:id===selectedMissionId?0:-1,disabled:true},'실습 '+(index+1));
 button.addEventListener('click',()=>selectProfessorMission(id));missionSelectors.append(button);
}
const missionObjectives=h('ol',{id:'school-mission-objectives'}),missionReward=h('p',{id:'school-mission-reward',className:'school-note'});
const missionStatus=h('p',{id:'school-mission-status',className:'school-status',role:'status','aria-live':'polite'});
const missionButtons={};
for(const [verb,label] of [['accept','실습 수락'],['report','교수에게 보고'],['claim','보상 수령']]){
 const button=h('button',{id:'school-mission-'+verb,type:'button',className:'school-upgrade-button','data-school-mission-verb':verb,disabled:true},label);
 button.addEventListener('click',()=>commitMission(verb));missionButtons[verb]=button;
}
const missionLinks=h('div',{className:'school-mission-links'});
for(const [target,label] of [['regions','던전 이동'],['school','학교 확인'],['training_ground','훈련장 확인'],['research','연구 확인'],['recruit_companion','동료 영입 미션'],['next_field_practice','목표 지역 미리보기'],['progress_route','진행 가능한 경로']]){
 const button=h('button',{type:'button','data-school-mission-target':target,'data-school-mission-goal':target==='regions'?'journey_completion':target},label);
 if(target==='recruit_companion')button.setAttribute('data-school-recruit-link','');
 if(target==='next_field_practice'||target==='progress_route')button.setAttribute('data-school-followup-route',target==='next_field_practice'?'target':'progress');
 button.addEventListener('click',()=>visitMissionTarget(target));missionLinks.append(button);
}
const missionBody=h('div',{id:'school-mission-body',role:'tabpanel'},missionInstruction,missionCondition,missionTarget,missionObjectives,missionReward,missionLinks,h('div',{className:'school-mission-actions'},...Object.values(missionButtons)),missionStatus);
const professor=h('section',{id:'school-professor-mission',className:'school-professor-guide school-ornate',hidden:true,'aria-labelledby':'school-professor-title'},h('div',{className:'school-professor-heading'},missionHeading,h('small',{},'시스템 안내'),missionName),missionSelectors,missionBody);
const missionRecords=h('div',{id:'school-mission-records',className:'school-completed-records'}),missionRecordSummary=h('summary',{},'완료한 교수 실습');
const missionCompleted=h('details',{id:'school-mission-completed',className:'school-completed school-ornate',hidden:true},missionRecordSummary,missionRecords);
const recruitmentHeading=h('h3',{id:'school-recruitment-title',tabindex:-1},'✧ 동료 모집'),recruitmentSummary=h('p',{id:'school-recruitment-summary',className:'school-note'}),recruitmentCards=h('div',{id:'school-recruitment-cards',className:'school-recruit-cards'});
const recruitmentRecords=h('div',{id:'school-recruitment-records',className:'school-recruit-cards school-completed-records'}),recruitmentRecordSummary=h('summary',{},'완료한 동료 모집');
const recruitmentCompleted=h('details',{id:'school-recruitment-completed',className:'school-completed',hidden:true},recruitmentRecordSummary,recruitmentRecords);
const recruitment=h('section',{id:'school-recruitment',hidden:true,'aria-labelledby':'school-recruitment-title'},h('p',{className:'school-note'},'기존 영입 조건을 완료하면 동료를 영구 획득합니다.'),recruitmentSummary,recruitmentCards,recruitmentCompleted);
const page=h('section',{id:'school-view',className:'panel page school-page',hidden:true,'aria-labelledby':'school-title','data-school-panel':'school'});
const side=h('div',{role:'navigation',className:'school-sidebar','aria-label':'학교 메뉴'});
for(const [label,target,panelTarget,icon] of [['홈','lobby',null,'home'],['학교',null,'school','academy'],['연구',null,'research','battle'],['미션',null,'missions','missions'],['교수진',null,'professors','companions'],['도감','classes',null,'classes'],['상점',null,'shop','shop']]){
 const button=h('button',{type:'button',className:panelTarget==='school'?'selected':'',title:label},h('img',{src:'assets/school/icon-'+icon+'.svg',alt:''}),h('span',{},label));
 if(panelTarget){button.setAttribute('data-school-panel-target',panelTarget);button.setAttribute('aria-current',panelTarget==='school'?'page':'false');}
 if(panelTarget==='professors')button.setAttribute('data-school-professor-link','');
 button.addEventListener('click',()=>{if(busy()||dialog.open)return;if(panelTarget)setPanel(panelTarget);else if(target)api?.navigate?.(target);});side.append(button);
}
const professorsTitle=h('h3',{id:'school-professors-title',tabindex:-1},'✧ 교수진'),professorsEmpty=h('p',{id:'school-professors-empty',className:'school-note'},'교수 실습 기록을 불러오고 있어요.');
const subpages={
 school:h('div',{id:'school-page-school',className:'school-subpage','data-school-page':'school','aria-labelledby':'school-title'},overview,h('section',{'aria-labelledby':'school-buildings-title'},h('div',{className:'school-section-heading'},h('h3',{id:'school-buildings-title'},'✧ 주요 시설')),buildings)),
 research:h('div',{id:'school-page-research',className:'school-subpage','data-school-page':'research',hidden:true,'aria-labelledby':'school-research-title'},h('section',{'aria-labelledby':'school-research-title'},h('div',{className:'school-section-heading'},h('h3',{id:'school-research-title',tabindex:-1},'✧ 연구 강화')),research)),
 missions:h('div',{id:'school-page-missions',className:'school-subpage','data-school-page':'missions',hidden:true,'aria-labelledby':'school-recruitment-title'},h('div',{className:'school-section-heading'},recruitmentHeading),recruitment),
 professors:h('div',{id:'school-page-professors',className:'school-subpage','data-school-page':'professors',hidden:true,'aria-labelledby':'school-professors-title'},professorsTitle,professor,missionCompleted,professorsEmpty),
 shop:h('div',{id:'school-page-shop',className:'school-subpage','data-school-page':'shop',hidden:true,'aria-labelledby':'school-shop-title'},h('h3',{id:'school-shop-title',tabindex:-1},'✧ 상점'),h('p',{className:'school-note'},'후속 콘텐츠입니다.'))
};
const content=h('div',{className:'school-main'},...Object.values(subpages),notice);
const story=h('aside',{className:'school-story','aria-label':'학교 안내'},h('strong',{},'학교에서 시작되는',h('br',{}),'더 강한 나의 이야기'),h('p',{},'건물을 발전시키고, 연구를 통해',h('br',{}),'모든 동료의 능력을 높이세요.'));
page.append(side,identity,story,content);host.append(page);
const dialogTitle=h('h2',{id:'school-upgrade-title'}),dialogContent=h('div',{id:'school-upgrade-content'});
const dialogStatus=h('p',{id:'school-upgrade-status',className:'school-status',role:'status','aria-live':'polite'});
const cancel=h('button',{id:'school-upgrade-cancel',type:'button',className:'quiet','data-dialog-cancel':''},'취소');
const confirm=h('button',{id:'school-upgrade-commit',type:'button',className:'primary',disabled:true},'확인');
const dialog=h('dialog',{id:'school-upgrade-dialog',className:'school-upgrade-dialog','aria-labelledby':'school-upgrade-title'},
 dialogTitle,dialogContent,dialogStatus,h('div',{className:'dialog-actions'},cancel,confirm));
doc.body.append(dialog);

function context(){return api?.getContext?.()||{};}
function active(){return context().tab==='school';}
function setPanel(panel,{focus=true,reset=true}={}){
 if(!Object.hasOwn(subpages,panel))return false;
 page.setAttribute('data-school-panel',panel);
 for(const [id,node] of Object.entries(subpages))node.hidden=id!==panel;
 for(const button of side.querySelectorAll('[data-school-panel-target]')){const selected=button.dataset.schoolPanelTarget===panel;button.className=selected?'selected':'';button.setAttribute('aria-current',selected?'page':'false');}
 if(reset){host.scrollTop=0;page.scrollTop=0;content.scrollTop=0;subpages[panel].scrollTop=0;}
 if(focus&&active())(panel==='school'?heading:panel==='research'?doc.getElementById('school-research-title'):panel==='missions'?recruitmentHeading:panel==='professors'?professorsTitle:doc.getElementById('school-shop-title'))?.focus({preventScroll:true});
 return true;
}
function integer(value,fallback=0){return Number.isSafeInteger(value)&&value>=0?value:fallback;}
function count(value){return integer(value).toLocaleString('ko-KR');}
function percent(value){return typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('ko-KR',{maximumFractionDigits:2})+'%':'—';}
function busy(){return pending||!!api?.isBusy?.();}
function known(kind,id){return kind==='building'?buildingIds.has(id):kind==='research'&&researchIds.has(id);}
function rows(kind){return (kind==='building'?model?.buildings:model?.research)||[];}
function row(kind,id){return rows(kind).find(value=>value.kind===kind&&value.id===id&&known(kind,id));}
function tokens(){return integer(model?.materials?.academy_token);}
function cost(value){return integer(value?.cost?.academy_token,-1);}
function materialName(){return model?.materialDefinitions?.academy_token?.name||'학교 증표';}
function effect(value,next=false){
 if(next&&value.nextLevel===null)return '최대 레벨';
 const level=integer(value[next?'nextLevel':'level'],-1);
 if(value.kind==='building'){
  const supplied=value[next?'nextResearchMax':'currentResearchMax'];
  const configured=integer(Config?.researchLevelsPerBuildingLevel,-1),max=integer(Config?.researchMaxLevel,-1);
  const n=Number.isSafeInteger(supplied)&&supplied>=0?supplied:level>=0&&configured>=0&&max>=0?Math.min(max,level*configured):undefined;
  return '연구 최대 Lv. '+(n===undefined?'—':count(n));
 }
 const supplied=value[next?'nextEffectPct':'effectPct'],configured=Config?.bonusPerResearchLevel;
 const n=typeof supplied==='number'&&Number.isFinite(supplied)&&supplied>=0?supplied:level>=0&&typeof configured==='number'&&Number.isFinite(configured)&&configured>=0?level*configured:undefined;
 const label={attack:'공격력',health:'체력',skill_damage:'스킬 피해'}[value.id]||'연구 효과';
 const pct=percent(n);return label+' '+(pct==='—'?pct:'+'+pct);
}
function available(value){
 const state=context().state,revision=state?.school?.revision;
 return !!model&&active()&&!busy()&&value?.canUpgrade===true&&known(value.kind,value.id)&&Number.isSafeInteger(value.level)&&value.level>=0&&Number.isSafeInteger(value.nextLevel)&&value.nextLevel===value.level+1&&Number.isSafeInteger(value.max)&&value.nextLevel<=value.max&&cost(value)>=0&&tokens()>=cost(value)&&(!Number.isSafeInteger(revision)||revision===schoolRevision);
}
function reason(value){
 if(busy())return pending?'학교 기록을 저장하고 있어요.':'요청 처리 중입니다. 잠시 후 다시 시도해 주세요.';
 const revision=context().state?.school?.revision;
 if(Number.isSafeInteger(revision)&&revision!==schoolRevision)return '학교 기록을 새로 불러오는 중입니다.';
 return value?.reason||(available(value)?'강화할 수 있습니다.':'학교 화면에서 조건을 다시 확인해 주세요.');
}
function fingerprint(){if(!model)return '';const {acquisition,professorMission,professorMissions,...upgradeView}=model;return JSON.stringify(upgradeView);}
function missions(source=model){return (Array.isArray(source?.professorMissions)?source.professorMissions:[source?.professorMission]).filter(value=>professorMissionIds.includes(value?.id)&&['locked','available','in_progress','ready_to_report','reported','claimed'].includes(value.status));}
function missionComplete(value){return value?.id==='first_school_practice'?value.status==='claimed':value?.status==='reported'||value?.status==='claimed';}
function mission(source=model){const values=missions(source).filter(value=>!missionComplete(value));return values.find(value=>value.id===selectedMissionId&&value.status!=='locked')||values.find(value=>value.status!=='locked')||values[0]||null;}
function selectProfessorMission(id){
 const value=missions().find(entry=>entry.id===id);if(!value||missionComplete(value)||value.status==='locked'||!active()||busy()||dialog.open)return;
 selectedMissionId=id;missionFeedback='';missionObjectiveStamp='';stamp='';render();
}
function route(value){return value&&typeof value.difficulty==='string'&&Number.isSafeInteger(value.stage)&&value.stage>0?{difficulty:value.difficulty,stage:value.stage}:null;}
function missionEnabled(verb){
 const value=mission(),revision=context().state?.school?.revision,flag={accept:'canAccept',report:'canReport',claim:'canClaim'}[verb];
 return !!value&&!!flag&&(verb!=='claim'||value.id==='first_school_practice')&&active()&&!busy()&&!dialog.open&&value[flag]===true&&value.actions?.[verb]?.enabled===true&&(!Number.isSafeInteger(revision)||revision===schoolRevision);
}
function visitMissionTarget(target){
 const value=mission();if(!value||!active()||busy()||dialog.open)return;
 if(target==='recruit_companion'){if(value.id==='recruit_companion'&&typeof value.route?.recruitMissionId==='string')focusRecruitment(value.route.recruitMissionId);return;}
 if(target==='next_field_practice'||target==='progress_route'){const preview=value.id==='next_field_practice'&&route(target==='progress_route'?value.progressRoute:value.route);if(preview)api?.navigate?.('regions',{route:preview});return;}
 if(value.id!=='first_school_practice'&&target!=='school')return;
 if(target==='regions'){api?.navigate?.('regions');return;}
 setPanel(target==='research'?'research':'school');
 const node=target==='training_ground'?page.querySelector('[data-school-card="training_ground"]'):target==='research'?doc.getElementById('school-research-title'):heading;
 if(!node)return;
 if(target==='training_ground')node.setAttribute('tabindex',-1);
 node.focus?.({preventScroll:true});
}
async function commitMission(verb){
 if(!missionEnabled(verb))return;
 const operationEpoch=epoch,operationId=mission().id;pending=true;missionFeedback='';missionFeedbackId=operationId;error='';success='';stamp='';render();
 try{
  const result=await api.action('school-mission',{id:operationId,verb});
  if(!result||result.error)throw Error(result?.error||'학교 실습 기록을 저장하지 못했어요.');
  if(active()&&epoch===operationEpoch){missionFeedback=typeof result.message==='string'&&result.message?result.message:'학교 실습 기록을 저장했어요.';}
 }catch(cause){
  if(active()&&epoch===operationEpoch)missionFeedback=(cause?.message||'학교 실습 기록을 저장하지 못했어요.')+' 최신 조건을 확인한 뒤 다시 시도해 주세요.';
 }finally{
  pending=false;stamp='';render();
  if(active()&&epoch===operationEpoch&&!doc.querySelector('dialog[open]')){
   const completed=missions().find(value=>value.id===operationId&&missionComplete(value));
   const target=mission()?Object.values(missionButtons).find(button=>!button.hidden&&!button.disabled)||missionHeading:completed&&missionRecords.querySelector('[data-school-mission-record="'+operationId+'"]');
   if(!mission()&&completed)missionCompleted.open=true;
   target?.focus({preventScroll:true});
  }
 }
}
function renderMission(){
 renderMissionRecords();
 const value=mission();professor.hidden=!value;
 const link=side.querySelector('[data-school-professor-link]');if(link)link.disabled=busy()||dialog.open;
 professorsEmpty.hidden=missions().length>0;professorsEmpty.textContent=model?'진행 중인 교수 의뢰가 없습니다.':'교수 실습 기록을 불러오고 있어요.';
 if(!value){for(const button of Object.values(missionButtons)){button.hidden=true;button.disabled=true;}return;}
 selectedMissionId=value.id;
 const values=missions().filter(entry=>!missionComplete(entry)),statusLabels={locked:'잠김',available:'수락 가능',in_progress:'진행 중',ready_to_report:'보고 가능',reported:'보고 완료',claimed:'완료'};
 missionSelectors.hidden=values.length<2;
 for(const button of missionSelectors.querySelectorAll('button')){
  const entry=values.find(item=>item.id===button.dataset.schoolMissionSelect),selected=entry?.id===value.id;
  button.hidden=!entry;button.disabled=!entry||entry.status==='locked'||busy()||dialog.open;
  button.className=[selected?'selected':'',entry?.canAccept===true?'ready':''].filter(Boolean).join(' ');
  button.setAttribute('aria-selected',selected?'true':'false');button.setAttribute('tabindex',selected?0:-1);
  button.textContent=entry?entry.name+' · '+statusLabels[entry.status]:'';button.title=entry?.actions?.accept?.reason||entry?.systemInstruction||'';
 }
 missionBody.setAttribute('aria-labelledby','school-mission-select-'+value.id);
 missionHeading.textContent=value.professor?.name||'정준권 교수';missionName.textContent=value.name||'첫 학교 실습';
 missionInstruction.textContent=value.systemInstruction||'';
 const goal=value.currentObjective?.id,conditionRows=(value.id!=='first_school_practice'?[]:goal==='training_ground'?[row('building','training_ground')]:goal==='research'?[row('research','attack'),row('research','health')]:[]).filter(Boolean);
 missionCondition.hidden=conditionRows.length===0;
 missionCondition.textContent=conditionRows.length?conditionRows.map(entry=>{
  const buildingName=model.buildings.find(building=>building.id===entry.building)?.name||'연계 건물';
  const gate=entry.kind==='research'?' · '+buildingName+' Lv. '+count(entry.buildingLevel)+' · 연구 가능 Lv. '+count(entry.allowedMax):'';
  return entry.name+' Lv. '+count(entry.level)+gate+' · '+(entry.reason||reason(entry))+' · '+materialName()+' 필요 '+count(cost(entry))+' / 보유 '+count(tokens());
 }).join(' / ')+(typeof model.acquisition?.description==='string'&&model.acquisition.description?' · '+model.acquisition.description:''):'';
 missionTarget.hidden=value.id==='first_school_practice';
 if(value.id==='recruit_companion'){
  const target=value.target,names={kills:'몬스터 처치',best:'최고 라운드',crafted:'제작 성공',level:'동료 최고 레벨',bosses:'보스 토벌'};
  missionTarget.textContent=target?'대상 · '+target.jobName+' · '+target.name+' · '+(target.retired?'합성에 사용한 동료':target.owned?'획득 완료':target.ready?'기존 미션 보상 수령 가능':'기존 영입 미션 진행 중')+(Array.isArray(target.conditions)&&target.conditions.length?' · '+target.conditions.map(condition=>(names[condition.key]||condition.key)+' '+count(Math.min(integer(condition.current),integer(condition.target)))+' / '+count(condition.target)).join(' · '):''):value.allCompleted?'기존 일반 동료 영입 미션을 모두 완료했습니다.':'';
 }else if(value.id==='next_field_practice'){
  const target=value.target,path=route(value.progressRoute),current=path&&root.WorldProgression?.describe?.(path.stage,path.difficulty);
  missionTarget.textContent=target?'목표 지역 · '+target.name+' · '+target.difficultyName+' · 전체 라운드 '+count(target.stage)+' · '+(target.canEnter?'입장 가능':target.entryReason||'입장 조건 확인')+' · 현재 클리어 라운드 '+count(value.progress?.cleared)+' · 입장에 필요한 클리어 '+count(value.progress?.requiredCleared)+(path?' · 진행 가능한 경로: '+(current?.name||'지역 탐험')+' · '+(current?.difficultyName||path.difficulty)+' · 라운드 '+count(path.stage):''):'';
 }else missionTarget.textContent='';
 const objectives=(Array.isArray(value.objectives)?value.objectives:[]).map(objective=>({id:objective.id,label:objective.label||'',current:Math.min(integer(objective.current),integer(objective.target)),target:integer(objective.target),complete:objective.complete===true,active:objective.id===value.currentObjective?.id})),objectiveKey=value.id+'|'+JSON.stringify(objectives);
 if(objectiveKey!==missionObjectiveStamp){
  missionObjectiveStamp=objectiveKey;
  missionObjectives.replaceChildren(...objectives.map(objective=>h('li',{className:[objective.complete?'complete':'',objective.active?'current':''].filter(Boolean).join(' '),'data-school-objective':objective.id,'aria-current':objective.active?'step':null},h('span',{},objective.label),h('b',{},count(objective.current)+' / '+count(objective.target)+(objective.complete?' · 완료':'')))));
 }
 missionReward.textContent=value.id==='first_school_practice'?'보상 · '+materialName()+' '+count(value.reward?.academy_token)+'개'+(value.claimed===true?' · 수령 완료':'')+(value.temporary===true?' · 임시 밸런스':''):'보상 · 기존 동료 영입·지역 탐험 보상';
 const verb=value.status==='available'||value.status==='locked'?'accept':value.status==='reported'?(value.id==='first_school_practice'?'claim':null):value.status==='claimed'?null:'report';
 for(const [key,button] of Object.entries(missionButtons)){button.hidden=key!==verb;button.disabled=!missionEnabled(key);button.title=value.actions?.[key]?.reason||'';}
 for(const button of missionLinks.querySelectorAll('button')){
  const target=button.dataset.schoolMissionTarget;
  button.hidden=target==='school'?false:value.id==='first_school_practice'?!['regions','training_ground','research'].includes(target):value.id==='recruit_companion'?target!=='recruit_companion':!['next_field_practice','progress_route'].includes(target);
  const valid=target==='recruit_companion'?!!recruitmentRow(value.route?.recruitMissionId):target==='next_field_practice'?!!route(value.route):target==='progress_route'?!!route(value.progressRoute):true;
  button.disabled=busy()||dialog.open||!valid;
 }
 const revision=context().state?.school?.revision;
 missionStatus.textContent=busy()?'학교 기록을 저장하고 있어요.':Number.isSafeInteger(revision)&&revision!==schoolRevision?'학교 기록을 새로 불러오는 중입니다.':(missionFeedbackId===value.id?missionFeedback:'')||(!verb?'':value.actions?.[verb]?.reason||'');
}
function renderMissionRecords(){
 const values=missions().filter(missionComplete).map(value=>({id:value.id,name:value.name,instruction:value.systemInstruction||'',receipt:value.id==='first_school_practice'?'완료 · '+materialName()+' '+count(value.reward?.academy_token)+'개 수령':'완료 · 교수 보고 완료',feedback:missionFeedbackId===value.id?missionFeedback:''})),key=JSON.stringify(values);
 missionCompleted.hidden=!values.length;missionRecordSummary.textContent='완료한 교수 실습 · '+count(values.length)+'개';
 if(key===missionRecordStamp)return;missionRecordStamp=key;
 const focused=missionRecords.contains(doc.activeElement)?doc.activeElement.closest('[data-school-mission-record]')?.dataset.schoolMissionRecord:null;
 missionRecords.replaceChildren(...values.map(value=>h('article',{className:'school-completed-record','data-school-mission-record':value.id,tabindex:-1},h('h4',{},value.name),h('p',{className:'school-note'},value.receipt),h('p',{className:'school-note'},value.instruction),h('p',{className:'school-status',role:'status','aria-live':'polite'},value.feedback))));
 if(focused&&missionCompleted.open&&!pending&&!dialog.open)missionRecords.querySelector('[data-school-mission-record="'+focused+'"]')?.focus({preventScroll:true});
}
function recruitmentRows(){return (recruitmentModel||[]).filter(value=>value&&value.job!==(context().state?.starterSelection?.status==='selected'?context().state.starterSelection.selectedJob:'warrior')&&value.released===true&&Data?.jobs?.[value.job]?.acquisition==='mission'&&Data?.recruitMissions?.some(definition=>definition.id===value.id&&definition.job===value.job));}
function recruitmentRow(id){return recruitmentRows().find(value=>value.id===id);}
function recruitmentAvailable(value){const revision=context().revision;return !!value&&active()&&!busy()&&!dialog.open&&value.released===true&&value.ready===true&&value.owned!==true&&value.retired!==true&&(!Number.isSafeInteger(revision)||revision===recruitmentRevision);}
function recruitmentReason(value){
 if(busy())return '학교 기록을 저장하고 있어요.';
 if(Number.isSafeInteger(context().revision)&&context().revision!==recruitmentRevision)return '영입 기록을 새로 불러오는 중입니다.';
 return value.retired===true?'합성으로 영구 종료 · 재획득 불가':value.owned===true?'영구 획득 완료':value.ready===true?'동료 받기 가능':'기존 영입 조건을 완료하세요.';
}
function recruitmentProgressRoute(){
 const supplied=route(model?.acquisition?.progressRoute)||route(missions().find(value=>value.id==='next_field_practice')?.progressRoute);if(supplied)return supplied;
 const world=root.WorldProgression?.view?.(context().state);return route(world&&{difficulty:world.difficultyId,stage:world.unlockedStage});
}
function recruitmentRoutes(value){
 if(value.owned===true||value.retired===true||value.ready===true)return [];
 const conditions=Array.isArray(value.conditions)?value.conditions:[],targets=[];
 if(conditions.some(condition=>condition.key==='kills'&&condition.current<condition.target))targets.push({id:'kills',label:'반복 사냥',route:{difficulty:'normal',stage:1}});
 if(conditions.some(condition=>condition.key==='bosses'&&condition.current<condition.target))targets.push({id:'boss-region',label:'지역 보스 미리보기',route:{difficulty:'normal',stage:10}});
 const progress=recruitmentProgressRoute();if(progress)targets.push({id:'progress',label:'현재 진행 가능한 탐험',route:progress});
 return targets;
}
function recruitmentRouteText(target){
 const World=root.WorldProgression,description=World?.describe?.(target.route.stage,target.route.difficulty),world=World?.view?.(context().state),track=world?.tracks?.[target.route.difficulty];
 const canEnter=world?.difficultyUnlocked?.[target.route.difficulty]===true&&target.route.stage<=Math.min(World.maxStage,integer(track?.cleared)+1);
 return target.label+' · '+(description?.name||'지역 탐험')+' · '+(description?.difficultyName||target.route.difficulty)+' · 전체 라운드 '+count(target.route.stage)+' · '+(canEnter?'입장 가능':'입장 조건은 탐험 미리보기에서 확인');
}
function visitRecruitmentRoute(id,targetId){
 if(!active()||busy()||dialog.open)return;const value=recruitmentRow(id),target=value&&recruitmentRoutes(value).find(entry=>entry.id===targetId);if(target)api?.navigate?.('regions',{route:target.route});
}
function focusRecruitment(id){
 if(!active()||busy()||dialog.open||!recruitmentRows().length)return false;
 if(id!==undefined&&typeof id!=='string')return false;
 if(id!==undefined&&!recruitmentRow(id))return false;
 focusedRecruitmentId=id||'';setPanel('missions');stamp='';render();
 const card=id&&[...recruitment.querySelectorAll('[data-school-recruit-card]')].find(node=>node.dataset.schoolRecruitCard===id),node=card||recruitmentHeading;
 if(card&&recruitmentRecords.contains(card))recruitmentCompleted.open=true;
 node.focus?.({preventScroll:true});return true;
}
async function claimRecruitment(id){
 const value=recruitmentRow(id);if(!recruitmentAvailable(value))return;
 const operationEpoch=epoch;pending=true;recruitmentFeedback='';recruitmentFeedbackId=id;error='';success='';stamp='';render();
 try{
  const result=await api.action('claim-character',{id});if(!result||result.error)throw Error(result?.error||'동료 영입을 저장하지 못했어요.');
  if(active()&&epoch===operationEpoch)recruitmentFeedback=typeof result.message==='string'&&result.message?result.message:'동료 영입 기록을 저장했어요.';
 }catch(cause){if(active()&&epoch===operationEpoch)recruitmentFeedback=(cause?.message||'동료 영입을 저장하지 못했어요.')+' 최신 영입 조건을 확인한 뒤 다시 시도해 주세요.';
 }finally{
  pending=false;stamp='';render();
  if(active()&&epoch===operationEpoch&&!doc.querySelector('dialog[open]')){
   const card=[...recruitment.querySelectorAll('[data-school-recruit-card]')].find(node=>node.dataset.schoolRecruitCard===id);
   if(card&&recruitmentRecords.contains(card))recruitmentCompleted.open=true;
   card?.focus({preventScroll:true});
  }
 }
}
function renderRecruitment(){
 const values=recruitmentRows();recruitment.hidden=!values.length;if(!values.length){recruitmentCards.replaceChildren();recruitmentRecords.replaceChildren();recruitmentCompleted.hidden=true;recruitmentStamp='';return;}
 const names={kills:'몬스터 처치',best:'최고 라운드',crafted:'제작 성공',level:'동료 최고 레벨',bosses:'보스 토벌'};
 const displays=values.map(value=>({id:value.id,job:value.job,name:value.name,ready:value.ready===true,owned:value.owned===true,retired:value.retired===true,conditions:(Array.isArray(value.conditions)?value.conditions:[]).map(condition=>({key:condition.key,current:Math.min(integer(condition.current),integer(condition.target)),target:integer(condition.target)})),routes:recruitmentRoutes(value).map(target=>({...target,text:recruitmentRouteText(target)}))}));
 const key=JSON.stringify(displays)+'|'+focusedRecruitmentId+'|'+(recruitmentFeedback?recruitmentFeedbackId:'')+'|'+recruitmentFeedback;
 const completed=displays.filter(value=>value.owned||value.retired);recruitmentCompleted.hidden=!completed.length;recruitmentRecordSummary.textContent='완료한 동료 모집 · '+count(completed.length)+'명';
 recruitmentSummary.textContent=(values.every(value=>value.owned===true||value.retired===true)?'기본 직업 모집 완료 · ':'')+'동료 받기 '+count(values.filter(value=>value.ready===true&&!value.owned&&!value.retired).length)+'명 · 획득 완료 '+count(values.filter(value=>value.owned===true&&!value.retired).length)+'명 · 영구 종료 '+count(values.filter(value=>value.retired===true).length)+'명';
 if(key!==recruitmentStamp){
  const focused=recruitment.contains(doc.activeElement)?doc.activeElement.closest('[data-school-recruit-card]')?.dataset.schoolRecruitCard:null;recruitmentStamp=key;
  const cards=displays.map(value=>{
   const button=h('button',{type:'button',className:'school-upgrade-button','data-school-recruit':value.id,disabled:!recruitmentAvailable(recruitmentRow(value.id))},value.retired?'재획득 불가':value.owned?'획득 완료':value.ready?'동료 받기':'조건 진행 중');button.addEventListener('click',()=>claimRecruitment(value.id));
   const routes=h('div',{className:'school-recruit-routes'},...value.routes.map(target=>{const link=h('button',{type:'button','data-school-recruit-route':target.id,'data-school-recruit-route-id':value.id,disabled:busy()||dialog.open},target.text);link.addEventListener('click',()=>visitRecruitmentRoute(value.id,target.id));return link;}));
   return h('article',{className:'school-recruit-card school-ornate','data-school-recruit-card':value.id,'data-school-recruit-focus':value.id===focusedRecruitmentId?'true':'false',tabindex:-1},h('h4',{},Data.jobs[value.job].name),h('p',{className:'school-note'},value.name),...value.conditions.map(condition=>h('p',{className:'school-recruit-condition'},h('span',{},names[condition.key]||condition.key),h('b',{},count(condition.current)+' / '+count(condition.target)))),h('p',{className:'school-note school-recruit-reason'},recruitmentReason(recruitmentRow(value.id))),button,routes,h('p',{className:'school-note',role:'status','aria-live':'polite','data-school-recruit-feedback':value.id},value.id===recruitmentFeedbackId?recruitmentFeedback:''));
  });
  recruitmentCards.replaceChildren(...cards.filter((_,index)=>!displays[index].owned&&!displays[index].retired));
  recruitmentRecords.replaceChildren(...cards.filter((_,index)=>displays[index].owned||displays[index].retired));
  if(focused&&!pending&&!dialog.open){const card=[...recruitment.querySelectorAll('[data-school-recruit-card]')].find(node=>node.dataset.schoolRecruitCard===focused);if(card&&recruitmentRecords.contains(card))recruitmentCompleted.open=true;card?.focus({preventScroll:true});}
 }
 for(const button of recruitment.querySelectorAll('[data-school-recruit]')){const value=recruitmentRow(button.dataset.schoolRecruit);button.disabled=!recruitmentAvailable(value);button.title=recruitmentReason(value);button.closest('[data-school-recruit-card]').querySelector('.school-recruit-reason').textContent=recruitmentReason(value);}
 for(const button of recruitment.querySelectorAll('[data-school-recruit-route]'))button.disabled=busy()||dialog.open;
}
function pair(label,text){return h('div',{className:'school-effect-row'},h('span',{},label),h('b',{},text));}
function costs(value){return h('p',{className:'school-cost'},h('span',{},materialName()),h('b',{},'필요 '+count(cost(value))+' / 보유 '+count(tokens())));}
function focusTarget(node){return !!node?.isConnected&&!node.hidden&&!node.disabled&&!node.closest?.('dialog:not([open])');}
function dismiss(restore=true){
 const chosen=selection,previous=opener;selection=null;opener=null;confirm.disabled=true;
 if(dialog.open)dialog.close();
 const target=focusTarget(previous)?previous:chosen&&page.querySelector('[data-school-kind="'+chosen.kind+'"][data-school-id="'+chosen.id+'"]');
 if(restore&&active()&&focusTarget(target)&&!doc.querySelector('dialog[open]'))target.focus({preventScroll:true});
 renderMission();renderRecruitment();
}
function show(kind,id,button){
 const value=row(kind,id);if(!available(value))return;
 if(dialog.open)dismiss(false);
 error='';success='';notice.textContent='';selection={kind,id,level:value.level,schoolRevision,fingerprint:fingerprint(),epoch};opener=button;
 dialogTitle.textContent=value.name+' · '+(kind==='building'?'건물 발전':'연구 강화');
 dialogContent.replaceChildren(h('p',{className:'school-confirm-level'},'Lv. '+count(value.level)+' → Lv. '+count(value.nextLevel)),pair('현재 효과',effect(value)),pair('다음 효과',effect(value,true)),costs(value),h('p',{className:'school-note'},'확인하면 학교 전용 재료를 사용합니다.'));
 dialogStatus.textContent='';confirm.textContent=kind==='building'?'발전하기':'연구 강화';confirm.disabled=false;
 root.DialogChrome?.install();dialog.showModal();cancel.focus({preventScroll:true});renderMission();renderRecruitment();
}
function validSelection(){return selection&&active()&&selection.epoch===epoch&&selection.schoolRevision===schoolRevision&&selection.fingerprint===fingerprint()&&row(selection.kind,selection.id)?.level===selection.level;}
async function commit(){
 const chosen=selection,value=chosen&&row(chosen.kind,chosen.id);
 if(!validSelection()||!available(value))return;
 let restore=false;
 pending=true;confirm.disabled=true;dialogStatus.textContent='학교 기록을 저장하고 있어요.';stamp='';render();
 try{
  const result=await api.action('school-upgrade',{kind:chosen.kind,id:chosen.id,expectedLevel:chosen.level});
  if(!result||result.error)throw Error(result?.error||'학교 강화를 저장하지 못했어요. 학교 화면에서 조건을 다시 확인해 주세요.');
  if(selection===chosen&&active()&&chosen.epoch===epoch){success=typeof result.message==='string'&&result.message?result.message:value.name+' '+(chosen.kind==='building'?'발전':'연구 강화')+' 완료';restore=true;dismiss(false);}
 }
 catch(cause){
  if(selection===chosen&&active()&&chosen.epoch===epoch){
   error=(cause?.message||'학교 강화를 저장하지 못했어요.')+' 취소한 뒤 최신 조건을 확인하고 다시 시도해 주세요.';dialogStatus.textContent=error;
   // Reopen from a fresh server row to retry; never resubmit the old confirmation.
   selection=null;confirm.disabled=true;
  }
 }
 finally{pending=false;stamp='';render();if(restore&&active()&&chosen.epoch===epoch&&!doc.querySelector('dialog[open]'))page.querySelector('[data-school-kind="'+chosen.kind+'"][data-school-id="'+chosen.id+'"]')?.focus({preventScroll:true});}
}
function paintCards(target,kind){
 const cards=rows(kind).filter(value=>value.kind===kind&&known(kind,value.id)).map(value=>{
  const button=h('button',{type:'button',className:'school-upgrade-button','data-school-kind':kind,'data-school-id':value.id,disabled:!available(value),title:materialName()+' 필요 '+count(cost(value))+' / 보유 '+count(tokens())+' · '+reason(value),'aria-label':value.name+' '+(kind==='building'?'발전하기':'연구 강화')},h('span',{},value.nextLevel===null?'최대 레벨':kind==='building'?'건물 발전':value.name+' 강화'),h('span',{'aria-hidden':'true'},'›'));
  button.addEventListener('click',()=>show(kind,value.id,button));
  const buildingName=model?.buildings?.find(building=>building.id===value.building)?.name||'연계 건물';
  const prerequisite=kind==='research'?h('p',{className:'school-prerequisite'},buildingName+' Lv. '+count(value.buildingLevel)+' · 연구 가능 Lv. '+count(value.allowedMax)):null;
  return h('article',{className:'school-card school-'+kind+' '+(value.id==='magic_lab'||value.building==='magic_lab'?'school-magic':'school-training')+(value.canUpgrade?' ready':''),'data-school-card':value.id},kind==='building'?h('div',{className:'school-facility-art','aria-hidden':'true'}):null,h('div',{className:'school-card-heading'},kind==='building'?h('img',{className:'school-facility-icon',src:'assets/school/icon-'+(value.id==='magic_lab'?'magic':'battle')+'.svg',alt:''}):null,h('h4',{},value.name),h('span',{className:'school-level'},(kind==='building'?'건물 ':'연구 ')+'Lv. '+count(value.level)+' / '+count(value.max))),
   value.description?h('p',{className:'school-card-description'},value.description):null,prerequisite,pair('현재 효과',effect(value)),pair('다음 효과',effect(value,true)),costs(value),h('p',{className:'school-condition'},reason(value)),button);
 });
 if(kind==='building'){target.replaceChildren(...cards);return;}
 target.replaceChildren(...['training_ground','magic_lab'].map(id=>h('div',{className:'school-research-group school-ornate '+(id==='magic_lab'?'school-magic':'school-training')},h('div',{className:'school-research-group-heading'},h('img',{src:'assets/school/icon-'+(id==='magic_lab'?'magic':'battle')+'.svg',alt:''}),h('h4',{},id==='magic_lab'?'마법 연구동 연구':'전투 훈련장 연구')),...cards.filter(card=>id==='magic_lab'?card.dataset.schoolCard==='skill_damage':card.dataset.schoolCard!=='skill_damage'))));
}
function render(){
 if(!api)return;
 if(!active()){
  setPanel('school',{focus:false,reset:false});
  if(entered){entered=false;epoch++;dismiss(false);stamp='';if(page.contains(doc.activeElement)&&focusTarget(returnFocus))returnFocus.focus({preventScroll:true});returnFocus=null;}
  return;
 }
 if(!entered){entered=true;epoch++;const previous=doc.activeElement;returnFocus=focusTarget(previous)&&!page.contains(previous)?previous:doc.querySelector('.game-menu');setPanel('school',{focus:false});heading.focus({preventScroll:true});}
 if(selection&&!validSelection()&&!pending)dismiss(true);
 confirm.disabled=!validSelection()||!available(selection&&row(selection.kind,selection.id));
 const key=fingerprint()+'|'+JSON.stringify(model?.acquisition)+'|'+JSON.stringify(model?.professorMission)+'|'+JSON.stringify(model?.professorMissions)+'|'+JSON.stringify(recruitmentModel)+'|'+recruitmentRevision+'|'+context().revision+'|'+focusedRecruitmentId+'|'+recruitmentFeedbackId+'|'+recruitmentFeedback+'|'+selectedMissionId+'|'+busy()+'|'+dialog.open+'|'+error+'|'+success+'|'+missionFeedbackId+'|'+missionFeedback+'|'+(context().state?.school?.revision??'');
 if(key===stamp)return;stamp=key;
 acquisitionText.textContent=model?.acquisition?model.acquisition.description+' 현재 '+count(model.acquisition.progress)+' / '+count(model.acquisition.killsPerReward)+'마리'+(model.acquisition.lastReward?.amount>0?' · 최근 획득: 학교 증표 '+count(model.acquisition.lastReward.amount)+'개':'')+' · 보상 수치는 임시입니다.':'학교 실습 기록을 불러오고 있어요.';
 acquisitionButton.disabled=busy();
 renderMission();
 renderRecruitment();
 heading.textContent=model?.name||'제논 황립대학교';temporary.hidden=model?.temporary===false;
 materials.replaceChildren(h('small',{},materialName()),h('b',{},count(tokens())),h('span',{},'보유'));
 overviewText.replaceChildren(h('p',{},'연구 최대 Lv.',h('b',{},count(Math.max(0,...(model?.research||[]).map(value=>integer(value.level)))))),h('p',{},'건물 최대 Lv.',h('b',{},count(Config?.buildingMaxLevel??3))));
 bonuses.replaceChildren(...[['attackPct','공격력'],['hpPct','체력'],['skillDamagePct','스킬 피해']].map(([id,label])=>h('span',{},label,h('b',{},'+'+percent(model?.bonuses?.[id]??0)))));
 const cardsKey=fingerprint();
 if(cardsKey!==cardStamp){const focused=page.contains(doc.activeElement)?doc.activeElement:null;cardStamp=cardsKey;paintCards(buildings,'building');paintCards(research,'research');if(focused?.dataset?.schoolId&&!dialog.open){const target=page.querySelector('[data-school-kind="'+focused.dataset.schoolKind+'"][data-school-id="'+focused.dataset.schoolId+'"]');if(focusTarget(target))target.focus({preventScroll:true});}}
 for(const button of page.querySelectorAll('[data-school-kind]')){
  const value=row(button.dataset.schoolKind,button.dataset.schoolId);button.disabled=!available(value);
  button.title=materialName()+' 필요 '+count(cost(value))+' / 보유 '+count(tokens())+' · '+reason(value);
  button.closest('.school-card')?.querySelector('.school-condition')?.replaceChildren(doc.createTextNode(reason(value)));
 }
 notice.textContent=error||(!model?'학교 기록을 불러오고 있어요.':busy()?pending?'학교 기록을 저장하고 있어요.':'요청 처리 중입니다. 잠시 후 다시 시도해 주세요.':success);
 page.setAttribute('aria-busy',String(busy()));
}
function observe(data){
 const incoming=data?.school,revision=data?.revision;
 if(!Number.isSafeInteger(revision)||revision<0||revision<hostRevision||!incoming||!Number.isSafeInteger(incoming.revision)||incoming.revision<0||incoming.revision<schoolRevision||!Array.isArray(incoming.buildings)||!Array.isArray(incoming.research))return false;
 if(mission(incoming)?.status!==mission()?.status)missionFeedback='';
 hostRevision=revision;schoolRevision=incoming.revision;model=incoming;
 recruitmentModel=Array.isArray(data.recruitMissions)?data.recruitMissions.filter(value=>value&&typeof value==='object').map(value=>({...value,conditions:Array.isArray(value.conditions)?value.conditions.map(condition=>({...condition})):[]})):null;
 recruitmentRevision=recruitmentModel?revision:-1;
 if(selection&&!validSelection()&&!pending)dismiss(true);
 return true;
}
cancel.addEventListener('click',()=>dismiss(true));confirm.addEventListener('click',commit);
missionSelectors.addEventListener('keydown',event=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 const buttons=[...missionSelectors.querySelectorAll('button')].filter(button=>!button.hidden&&!button.disabled),index=buttons.findIndex(button=>button===event.target);if(index<0)return;
 const chosen=event.key==='Home'?buttons[0]:event.key==='End'?buttons.at(-1):buttons[(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length];
 event.preventDefault();chosen.click();chosen.focus({preventScroll:true});
});
dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss(true);});
// Queued close events from an older opening must not cancel a newly opened dialog.
dialog.addEventListener('close',()=>{if(!dialog.open)dismiss(true);});
doc.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented||!active()||doc.querySelector('dialog[open]'))return;event.preventDefault();doc.getElementById('game-screen-close')?.click();});
function focusProfessorMission(id='first_school_practice'){
 if(!active()||busy()||dialog.open||typeof id!=='string')return false;
 const value=missions().find(entry=>entry.id===id);if(!value||value.status==='locked')return false;
 setPanel('professors');
 if(missionComplete(value)){missionCompleted.open=true;missionRecords.querySelector('[data-school-mission-record="'+id+'"]')?.focus({preventScroll:true});return true;}
 if(value.status!=='locked')selectProfessorMission(id);
 missionHeading.focus({preventScroll:true});return true;
}
function focusFirstPractice(){return focusProfessorMission('first_school_practice');}
root.SchoolUI={init(bridge){api=bridge;render();},observe,render,focusRecruitment,focusProfessorMission,focusFirstPractice};
})(typeof globalThis!=='undefined'?globalThis:this);
