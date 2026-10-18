(function(root){
'use strict';
// MVP values are temporary. All school balance and costs live in this file.
const config={
 version:1,name:'제논 황립대학교',temporary:true,
 buildingMaxLevel:3,researchMaxLevel:6,researchLevelsPerBuildingLevel:2,
 buildingCostPerLevel:10,researchCostPerLevel:5,bonusPerResearchLevel:1,
 materials:{academy_token:{id:'academy_token',name:'학교 증표',temporary:true}},
 buildings:[
  {id:'training_ground',name:'전투훈련장',description:'공격력과 체력 연구를 해금합니다.',temporary:true},
  {id:'magic_lab',name:'마법연구동',description:'스킬 피해 연구를 해금합니다.',temporary:true}
 ],
 research:[
  {id:'attack',name:'공격력 연구',building:'training_ground',bonus:'attackPct',temporary:true},
  {id:'health',name:'체력 연구',building:'training_ground',bonus:'hpPct',temporary:true},
  {id:'skill_damage',name:'스킬 피해 연구',building:'magic_lab',bonus:'skillDamagePct',temporary:true}
 ]
};
function freeze(value){if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}
freeze(config);
if(typeof module!=='undefined'&&module.exports)module.exports=config;else root.SchoolConfig=config;
})(typeof globalThis!=='undefined'?globalThis:this);
