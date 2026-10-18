'use strict';
// Temporary first-practice reward. Existing school costs and recurring 10-kill
// rewards remain in their existing configuration files.
const config={
 id:'first_school_practice',name:'첫 학교 실습',temporary:true,
 professor:{id:'jeong_jun_gwon',name:'정준권 교수'},map:require('./school-reward-config.cjs').map,completionTarget:1,
 reward:{academy_token:5},
 followUps:[
  {id:'recruit_companion',name:'동료 모집',prerequisite:'first_school_practice',prerequisiteVerb:'claimed'},
  {id:'next_field_practice',name:'다음 현장 실습',prerequisite:'recruit_companion',prerequisiteVerb:'reported'}
 ],
 objectives:[
  {id:'journey_completion',label:'지역 탐험 전투 1회 완료',target:1,systemInstruction:'지역 탐험에서 몬스터 무리를 처치하고 전투를 1회 완료하세요. 반복 사냥도 인정됩니다.'},
  {id:'training_ground',label:'전투훈련장 1레벨 건설',target:1,systemInstruction:'학교 시설에서 전투훈련장을 1레벨로 건설하세요. 기존 학교 증표와 건설 비용을 사용합니다.'},
  {id:'research',label:'공격력 또는 체력 연구 1레벨',target:1,systemInstruction:'전투훈련장의 공격력 연구 또는 체력 연구를 1레벨로 올리세요. 기존 연구 조건과 비용을 사용합니다.'}
 ]
};
function freeze(value){if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}
module.exports=freeze(config);
