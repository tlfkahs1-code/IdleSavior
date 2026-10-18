'use strict';
// Server-only acquisition. Temporary tuning is kept apart from school costs.
const School=require('./school-system.js');
const config=require('./school-reward-config.cjs');
function progress(state){
 const value=state.school?.acquisition?.kills;
 return Number.isSafeInteger(value)&&value>=0?value%config.killsPerReward:0;
}
function view(state){const recent=state.school?.acquisition?.lastReward,lastReward=recent&&Number.isSafeInteger(recent.amount)&&recent.amount>0?{amount:recent.amount,sequence:recent.sequence,revision:recent.revision}:null;return {...config,progress:progress(state),lastReward,name:'모험 실습',description:`지역 탐험에서 몬스터 ${config.killsPerReward}마리 처치마다 학교 증표 ${config.tokensPerReward}개를 자동 획득합니다. 반복 사냥과 방치 보상에도 적용됩니다.`};}
function award(state,kills,map){
 if(map!==config.map||!Number.isSafeInteger(kills)||kills<=0)return 0;
 const school=School.ensure(state);
 if(school.version!==School.version||school.revision>=Number.MAX_SAFE_INTEGER)return 0;
 const total=progress(state)+kills;
 if(!Number.isSafeInteger(total))throw Error('학교 실습 처치 수를 확인하세요');
 const amount=Math.floor(total/config.killsPerReward)*config.tokensPerReward;
 if(!Number.isSafeInteger(school.materials.academy_token+amount))throw Error('학교 증표 보유 한도를 확인하세요');
 school.acquisition={...school.acquisition,kills:total%config.killsPerReward};
 school.materials.academy_token+=amount;
 // Wallet changes invalidate upgrade confirmations; partial progress does not.
 if(amount){school.revision++;school.acquisition.lastReward={amount,sequence:Number.isSafeInteger(state.combatSequence)?state.combatSequence:0,revision:school.revision};}
 return amount;
}
module.exports={config,view,award};
