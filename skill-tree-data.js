(function(root){
'use strict';
const D=typeof module!=='undefined'?require('./game-data.js'):root.GameData;
const version=1,pointsPerLevel=1,cache=new Map();
const branches=[{id:'skills',name:'전투 기술'},{id:'power',name:'전투 숙련'},{id:'guard',name:'생존 수련'}];
const bounded=(n,max)=>Number.isSafeInteger(n)?Math.max(0,Math.min(max,n)):0;
const pct=n=>Number((n*100).toFixed(1));
function definitions(job){
 if(cache.has(job))return cache.get(job);const source=D.skills[job];if(!source||!D.jobs[job])return [];
 const skills=(source.spells||source.names.map((name,i)=>({name,level:[1,15,35,60][i]||60,multiplier:source.multipliers?.[i]||0,healing:source.healing?.[i]||0,shield:source.shield?.[i]||0}))).map((s,i)=>({id:job+'_skill_'+i,skillId:job+'_skill_'+i,skillIndex:i,name:s.name,kind:'active',branch:'skills',level:s.level||1,maxRank:20,description:s.description||'레벨에 따라 자동으로 해금되는 전투 기술입니다.',effectPerRank:{skillPowerPct:.05},...('fx'in s?{fx:s.fx}:{}),...('animation'in s?{animation:s.animation}:{}),ultimate:s.ultimate===true,effects:['multiplier','healing','shield','drain','attackBuff','curse','revive','bindSeconds'].filter(k=>s[k]>0)})).sort((a,b)=>a.level-b.level||a.skillIndex-b.skillIndex);
 skills.forEach((s,i)=>s.prerequisites=i?[{id:skills[i-1].id,rank:1}]:[]);
 const passives=[
  {id:job+'_passive_attack',name:'공격 숙련',kind:'passive',branch:'power',level:1,maxRank:75,prerequisites:[],effectPerRank:{attackPct:.01},description:'이 캐릭터의 기본 공격력과 공격력을 사용하는 모든 효과를 강화합니다.'},
  {id:job+'_passive_focus',name:'집중 수련',kind:'passive',branch:'power',level:15,maxRank:75,prerequisites:[{id:job+'_passive_attack',rank:3}],effectPerRank:{cooldownReduction:.004},description:'이 캐릭터가 자동으로 사용하는 모든 스킬의 재사용 시간을 줄입니다. 장비의 재사용 시간 감소와 곱해서 적용합니다.'},
  {id:job+'_passive_vitality',name:'생명 수련',kind:'passive',branch:'guard',level:1,maxRank:75,prerequisites:[],effectPerRank:{hpPct:.02},description:'이 캐릭터의 최대 체력과 최대 체력에 비례하는 보호막을 강화합니다.'}
 ];
 const nodes=[...skills,...passives];for(const node of nodes){Object.freeze(node.prerequisites);Object.freeze(node.effectPerRank);Object.freeze(node);}Object.freeze(nodes);cache.set(job,nodes);return nodes;
}
function ranks(hero){const result={};for(const node of definitions(hero.job)){const rank=bounded(hero.skillRanks?.[node.id],node.maxRank);if(rank)result[node.id]=rank;}return result;}
function budget(hero){const normalized=ranks(hero),earned=Math.max(0,Math.min(299,Math.floor(Number(hero.level)||1)-1))*pointsPerLevel,spent=Object.values(normalized).reduce((n,r)=>n+r,0);return {earned,spent,available:Math.max(0,earned-spent)};}
function bonuses(hero){const saved=hero.skillRanks;return {attackPct:bounded(saved?.[hero.job+'_passive_attack'],75)*.01,hpPct:bounded(saved?.[hero.job+'_passive_vitality'],75)*.02,cooldownReduction:bounded(saved?.[hero.job+'_passive_focus'],75)*.004};}
function effectValues(node,rank){return Object.fromEntries(Object.entries(node.effectPerRank).map(([k,v])=>[k,Number((rank*v).toFixed(6))]));}
function effectText(node,rank){const value=effectValues(node,rank);if(node.kind==='active')return '스킬 위력 +'+pct(value.skillPowerPct)+'%';if(value.attackPct!==undefined)return '공격력 +'+pct(value.attackPct)+'%';if(value.hpPct!==undefined)return '최대 체력 +'+pct(value.hpPct)+'%';return '재사용 시간 −'+pct(value.cooldownReduction)+'%';}
function status(hero){
 const normalized=ranks(hero),points=budget(hero),defs=definitions(hero.job),names=new Map(defs.map(n=>[n.id,n.name]));
 return {heroId:hero.id,job:hero.job,level:hero.level,...points,ranks:normalized,bonuses:bonuses(hero),branches:branches.map(b=>({...b})),nodes:defs.map(node=>{
  const rank=normalized[node.id]||0,required=node.prerequisites.find(p=>(normalized[p.id]||0)<p.rank),reason=hero.level<node.level?'Lv.'+node.level+' 필요':required?(names.get(required.id)||required.id)+' '+required.rank+'랭크 필요':rank>=node.maxRank?'최대 랭크':points.available<1?'스킬 포인트 부족':'';
  return {...node,rank,nextRank:Math.min(node.maxRank,rank+1),cost:1,canInvest:!reason,lockReason:reason,effect:effectText(node,rank),nextEffect:effectText(node,Math.min(node.maxRank,rank+1)),currentEffect:effectValues(node,rank),nextEffectValues:effectValues(node,Math.min(node.maxRank,rank+1))};
 })};
}
function enhanceSkill(hero,skill){
 const normalized=ranks(hero),ids=skill.skillLineage||[skill.skillId],trainingRank=ids.reduce((n,id)=>n+(normalized[id]||0),0),focus=bonuses(hero).cooldownReduction;
 if(!trainingRank&&!focus)return skill;const factor=1+trainingRank*.05,result={...skill,trainingRank,trainingPowerPct:trainingRank*.05,cooldown:Math.max(1,skill.cooldown*(1-focus))};
 for(const key of ['multiplier','healing'])if(skill[key])result[key]=skill[key]*factor;
 for(const [key,cap]of [['shield',1],['drain',.6],['attackBuff',.5],['curse',.6],['revive',1],['bindSeconds',5]])if(skill[key])result[key]=Math.min(cap,skill[key]*factor);
 return result;
}
const api={version,pointsPerLevel,branches,definitions,ranks,budget,bonuses,status,enhanceSkill};if(typeof module!=='undefined')module.exports=api;else root.SkillTree=api;
})(typeof globalThis!=='undefined'?globalThis:this);
