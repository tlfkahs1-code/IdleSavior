'use strict';
const {maxParty}=require('./game-data.js');
// The economy owns the transaction, ledger and idempotency key. This helper
// changes only the ordered party after validating the authoritative snapshot.
function apply(state,args){
 const valid=ids=>Array.isArray(ids)&&ids.length>=1&&ids.length<=maxParty&&ids.every(id=>Number.isSafeInteger(id)&&id>0)&&new Set(ids).size===ids.length;
 if(!valid(args?.party)||!valid(args?.expectedParty))throw Error('최소 1명, 최대 '+maxParty+'명의 중복 없는 편성을 선택하세요');
 const current=state.party||[];
 if(current.length!==args.expectedParty.length||current.some((id,index)=>id!==args.expectedParty[index]))throw Error('다른 곳에서 출전이 바뀌었습니다. 최신 편성을 확인하고 다시 시도하세요');
 const owned=new Map(state.heroes.map(hero=>[hero.id,hero]));
 if(args.party.some(id=>!owned.has(id)||(state.retiredClasses||[]).includes(owned.get(id).job)))throw Error('보유 중인 동료만 출전할 수 있습니다');
 if(current.length===args.party.length&&current.every((id,index)=>id===args.party[index]))return '현재 편성을 유지했습니다';
 state.party=args.party.slice();state.battle=null;state.events=[];
 return '출전 편성을 저장했습니다 · '+state.party.length+' / '+maxParty;
}
module.exports={apply};
