/* Shared class definitions. Acquisition and combat remain server authoritative. */
(function(root){
'use strict';
function install(D){
 if(D.jobs.high_priest)return D;
 D.jobs.high_priest={name:'대사제',color:'#edcf87',role:'지원 · 성광 · 치유와 수호',base:12,hp:105,family:'지원',weapon:'staff',wave:0,acquisition:'mission',titles:Array(9).fill('대사제'),titleStages:[{name:'대사제',minTier:1,maxTier:9}]};
 const spells=[
  {name:'성광 시전',level:1,animation:'cast',multiplier:1.4,description:'성서의 빛으로 적을 공격합니다.'},
  {name:'빛의 치유',level:1,animation:'heal',healing:1.5,description:'체력이 낮은 아군 한 명을 치유합니다.'},
  {name:'성스러운 축복',level:15,animation:'buff',attackBuff:.15,buffSeconds:5,team:true,description:'5초 동안 생존한 아군의 기본 공격과 스킬 공격력을 15% 높입니다.'},
  {name:'성광 보호막',level:15,animation:'shield',shield:.2,team:true,description:'아군 전체에 최대 체력 20%의 보호막을 생성합니다.'},
  {name:'빛의 속박',level:30,animation:'bind',multiplier:1.2,bindSeconds:2,description:'대상 하나를 2초 동안 속박해 공격을 멈춥니다.'},
  {name:'대사제의 성역',level:35,animation:'sanctuary',healing:2,shield:.12,team:true,description:'성역을 펼쳐 아군 전체를 회복하고 보호합니다.'},
  {name:'천상의 성서',level:60,animation:'ultimate_fx',multiplier:3,healing:3,shield:.3,revive:.35,team:true,aoe:true,ultimate:true,description:'신성한 광역 피해·치유·보호막. 쓰러진 동료 한 명을 부활시킵니다.'}
 ];
 D.skills.high_priest={kind:'holy',color:'#edcf87',cooldown:7,spells,names:spells.map(s=>s.name),multipliers:spells.map(s=>s.multiplier||0),hits:spells.map(()=>1)};
 D.classLibrary.push('high_priest');
 D.recruitMissions.push({id:'recruit-high-priest',job:'high_priest',name:'대사제의 합류',description:'동료 한 명이 Lv.15에 도달하면 남성 대사제를 영구 획득합니다.',conditions:[{key:'level',target:15}]});
 return D;
}
const api={install};root.HighPriestData=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
