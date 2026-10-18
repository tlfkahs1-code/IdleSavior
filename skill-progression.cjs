'use strict';
const Tree=require('./skill-tree-data.js');
function migrate(s){for(const h of s.heroes||[]){h.skillRanks=Tree.ranks(h);h.skillPoints=Tree.budget(h);}return s;}
function catalog(s){return {version:Tree.version,pointsPerLevel:Tree.pointsPerLevel,heroes:(s.heroes||[]).map(Tree.status)};}
function owned(s,heroId){if(!Number.isSafeInteger(heroId)||heroId<1)throw Error('캐릭터 식별자가 올바르지 않습니다');const h=s.heroes.find(h=>h.id===heroId);if(!h)throw Error('보유한 캐릭터만 스킬을 변경할 수 있습니다');return h;}
function validateKeys(args,allowed){if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!allowed.includes(k)))throw Error('스킬 요청 인자가 올바르지 않습니다');}
function invest(s,args){
 validateKeys(args,['heroId','nodeId','expectedRank']);const h=owned(s,args.heroId);
 if(typeof args.nodeId!=='string'||args.nodeId.length>100||!Number.isSafeInteger(args.expectedRank)||args.expectedRank<0)throw Error('스킬과 현재 랭크를 확인하세요');
 const node=Tree.status(h).nodes.find(n=>n.id===args.nodeId);if(!node)throw Error('이 캐릭터의 스킬을 선택하세요');
 if(node.rank!==args.expectedRank)throw Error('스킬 랭크가 변경되었습니다. 최신 상태를 확인하세요');if(!node.canInvest)throw Error(node.lockReason);
 h.skillRanks={...Tree.ranks(h),[node.id]:node.rank+1};h.skillPoints=Tree.budget(h);s.battle=null;s.events=[];
 return node.name+' '+(node.rank+1)+'랭크 · '+Tree.status(h).nodes.find(n=>n.id===node.id).effect;
}
function reset(s,args){validateKeys(args,['heroId']);const h=owned(s,args.heroId),spent=Tree.budget(h).spent;if(!spent)throw Error('초기화할 투자 포인트가 없습니다');h.skillRanks={};h.skillPoints=Tree.budget(h);s.battle=null;s.events=[];return '스킬 초기화 · '+spent+'포인트 반환';}
module.exports={migrate,catalog,owned,invest,reset};
