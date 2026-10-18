/* Shared definitions for the two user-provided classes. Server resolves combat and recruitment. */
(function(root){
'use strict';
function install(D){
 if(D.rpgCharacterVersion===1)return D;
 const paladin=D.jobs.paladin||{};
 D.jobs.paladin={...paladin,name:'성기사',color:'#f5d889',role:'근접 · 신성 공격 · 치유와 보호',base:paladin.base||25,hp:paladin.hp||210,family:'근접',weapon:'sword',acquisition:'mission',titles:Array(9).fill('성기사'),titleStages:[{name:'성기사',minTier:1,maxTier:9}]};
 D.jobs.shaman={name:'주술사',color:'#9ebcf7',role:'마법 · 영혼과 저주 · 아군 수호',base:18,hp:115,family:'마법',weapon:'staff',wave:0,acquisition:'mission',titles:Array(9).fill('주술사'),titleStages:[{name:'주술사',minTier:1,maxTier:9}]};
 const paladinSpells=[
  {name:'신성한 일격',animation:'holy_strike',level:1,multiplier:1.5,description:'성검으로 대상에게 신성 피해를 줍니다.'},
  {name:'빛의 심판',animation:'light_judgment',level:15,multiplier:2,aoe:true,description:'빛의 파동으로 적 전체를 공격합니다.'},
  {name:'신성 보호막',animation:'holy_shield',level:30,multiplier:0,shield:.2,team:true,description:'살아 있는 아군 전체에 최대 체력 20%의 보호막을 생성합니다.'},
  {name:'성스러운 치유',animation:'sacred_heal',level:35,multiplier:0,healing:2,team:true,description:'살아 있는 아군 전체를 성기사 공격력의 200%만큼 회복합니다.'},
  {name:'천상의 심판',animation:'heaven_judgment',level:60,multiplier:3.4,aoe:true,shield:.12,team:true,ultimate:true,description:'신성한 광역 피해를 주고 아군 전체를 보호합니다.'}
 ];
 const shamanSpells=[
  {name:'영혼의 화살',animation:'soul_arrow',level:1,multiplier:1.6,description:'영혼의 화살로 대상에게 마법 피해를 줍니다.'},
  {name:'주술 폭발',animation:'hex_burst',level:15,multiplier:2.1,aoe:true,curse:.12,description:'광역 마법 피해를 주고 4초 동안 적 공격력을 12% 낮춥니다.'},
  {name:'영혼의 보호막',animation:'soul_barrier',level:30,multiplier:0,shield:.18,team:true,description:'살아 있는 아군 전체에 최대 체력 18%의 보호막을 생성합니다.'},
  {name:'정령 소환',animation:'spirit_summon',level:35,multiplier:1.5,healing:1.2,team:true,description:'정령이 대상에게 피해를 주고 아군 전체를 회복합니다. 정령은 시전 연출입니다.'},
  {name:'심연의 의식',animation:'abyss_ritual',level:60,multiplier:3.6,aoe:true,curse:.2,ultimate:true,description:'광역 마법 피해를 주고 4초 동안 적 공격력을 20% 낮춥니다.'}
 ];
 for(const [job,spells,kind,color] of [['paladin',paladinSpells,'holy','#ffe49a'],['shaman',shamanSpells,'arcane','#9ebcf7']]){
  D.skills[job]={kind,color,cooldown:8,spells,names:spells.map(s=>s.name),multipliers:spells.map(s=>s.multiplier),hits:spells.map(()=>1)};
  if(!D.classLibrary.includes(job))D.classLibrary.push(job);
 }
 // Keep the reserved Paladin mission and its original requirements/identifier.
 if(!D.recruitMissions.some(m=>m.job==='paladin'))D.recruitMissions.push({id:'recruit-paladin',job:'paladin',name:'성기사의 시험',conditions:[{key:'best',target:60},{key:'kills',target:260},{key:'level',target:15}]});
 if(!D.recruitMissions.some(m=>m.job==='shaman'))D.recruitMissions.push({id:'recruit-shaman',job:'shaman',name:'주술사의 합류',description:'동료 한 명이 Lv.25에 도달하면 주술사를 영구 획득합니다.',conditions:[{key:'level',target:25}]});
 D.rpgCharacterVersion=1;return D;
}
const api={install};root.RPGCharacterData=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
