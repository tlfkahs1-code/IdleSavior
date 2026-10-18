/* Separate normal classes for the three user-provided animation packs. Existing server rules resolve every spell. */
(function(root){
'use strict';
const definitions={
 priest_sd:{name:'프리스트',color:'#ecd79a',role:'지원 · 여명의 성광과 치유',base:11,hp:100,family:'마법',weapon:'staff',level:15,mission:'mission_priest_sd',kind:'holy',cooldown:7,spells:[
  {name:'신성한 화살',animation:'skill_holy_bolt',level:1,multiplier:1.5,description:'신성한 화살로 대상 하나를 공격합니다.'},
  {name:'광휘의 심판',animation:'skill_radiant_judgment',level:15,multiplier:2,aoe:true,description:'광휘의 심판으로 적 전체를 공격합니다.'},
  {name:'성역의 보호',animation:'skill_sanctuary',level:20,shield:.18,team:true,description:'살아 있는 아군 전체에 최대 체력 18%의 보호막을 생성합니다.'},
  {name:'은총의 치유',animation:'skill_grace_heal',level:25,healing:1.5,description:'체력이 낮은 아군 한 명을 공격력의 150%만큼 회복합니다.'},
  {name:'여명의 기적',animation:'ultimate_divine_dawn',level:60,multiplier:3,healing:2,team:true,aoe:true,ultimate:true,description:'적 전체를 공격하고 살아 있는 아군 전체를 회복합니다.'},
  {name:'정화의 파동',animation:'skill_purifying_wave',level:30,multiplier:1.8,attackBuff:.1,buffSeconds:5,team:true,aoe:true,description:'적 전체를 공격하고 5초 동안 아군 공격력을 10% 높입니다.'},
  {name:'생명의 축복',animation:'skill_life_blessing',level:35,healing:1.2,attackBuff:.1,buffSeconds:5,team:true,description:'아군 전체를 회복하고 5초 동안 공격력을 10% 높입니다.'},
  {name:'서약의 방벽',animation:'skill_oath_aegis',level:40,shield:.24,team:true,description:'살아 있는 아군 전체에 최대 체력 24%의 보호막을 생성합니다.'},
  {name:'부활의 기도',animation:'skill_resurrection_prayer',level:45,healing:1.3,revive:.25,attackBuff:.1,buffSeconds:5,team:true,description:'쓰러진 동료 한 명을 최대 체력 25%로 부활시키고 아군을 치유·축복합니다.'},
  {name:'영원의 성역',animation:'ultimate_eternal_sanctuary',level:90,healing:2.5,shield:.3,attackBuff:.15,buffSeconds:5,team:true,ultimate:true,description:'아군 전체를 회복하고 최대 체력 30%의 보호막과 5초 공격력 15% 축복을 부여합니다.'}
 ]},
 sword_saint:{name:'검성',color:'#cfb9e8',role:'근접 · 검파와 반격의 검술',base:14,hp:120,family:'근접',weapon:'sword',level:20,mission:'mission_sword_saint',kind:'slash',cooldown:7,spells:[
  {name:'월영참',animation:'skill_moon_cut',level:1,multiplier:1.5,description:'달빛 검격으로 대상 하나를 공격합니다.'},
  {name:'섬광 돌파',animation:'skill_flash_step',level:15,multiplier:2,description:'섬광 돌파 동작으로 대상 하나를 공격합니다.'},
  {name:'무형의 수호',animation:'skill_formless_guard',level:20,shield:.15,team:true,description:'살아 있는 아군 전체에 최대 체력 15%의 보호막을 생성합니다.'},
  {name:'명경지수',animation:'skill_clear_mind',level:25,healing:.9,attackBuff:.1,buffSeconds:5,team:true,description:'아군 전체를 회복하고 5초 동안 공격력을 10% 높입니다.'},
  {name:'궁천일섬',animation:'ultimate_sky_sunder',level:60,multiplier:3.5,aoe:true,ultimate:true,description:'하늘을 가르는 검격으로 적 전체를 공격합니다.'},
  {name:'추격 연참',animation:'skill_chasing_cuts',level:30,multiplier:2.3,description:'연속 검격 동작으로 대상 하나에게 피해를 줍니다.'},
  {name:'반월검파',animation:'skill_halfmoon_wave',level:35,multiplier:2.2,aoe:true,description:'반월형 검파로 적 전체를 공격합니다.'},
  {name:'절대 반격',animation:'skill_absolute_counter',level:40,multiplier:1.8,shield:.12,team:true,description:'반격 동작으로 대상을 공격하고 아군 전체에 최대 체력 12%의 보호막을 생성합니다.'},
  {name:'검성의 서약',animation:'skill_saints_oath',level:45,attackBuff:.15,buffSeconds:5,team:true,description:'5초 동안 살아 있는 아군 전체의 공격력을 15% 높입니다.'},
  {name:'천영만검',animation:'ultimate_thousand_shadows',level:90,multiplier:4,aoe:true,ultimate:true,description:'다수의 검격을 펼쳐 적 전체에게 피해를 줍니다.'}
 ]},
 raphael:{name:'라파엘',color:'#b4e3c6',role:'지원 · 성봉과 천상의 수호',base:14,hp:110,family:'마법',weapon:'staff',level:35,mission:'mission_raphael',kind:'holy',cooldown:8,spells:[
  {name:'광휘의 창',animation:'skill_lance',level:1,multiplier:1.6,description:'빛의 창으로 대상 하나를 공격합니다.'},
  {name:'여명의 성벽',animation:'skill_aegis',level:15,shield:.2,team:true,description:'살아 있는 아군 전체에 최대 체력 20%의 보호막을 생성합니다.'},
  {name:'에메랄드의 축복',animation:'skill_heal',level:20,healing:1.6,description:'체력이 낮은 아군 한 명을 공격력의 160%만큼 회복합니다.'},
  {name:'정화의 성역',animation:'skill_sanctuary',level:25,healing:1.2,shield:.1,team:true,description:'성역을 펼쳐 살아 있는 아군 전체를 회복하고 보호합니다.'},
  {name:'라파엘의 새벽',animation:'ultimate_dawn',level:60,multiplier:3.2,healing:2.2,team:true,aoe:true,ultimate:true,description:'천상의 빛으로 적 전체를 공격하고 아군 전체를 회복합니다.'},
  {name:'천광 심판',animation:'skill_judgment',level:30,multiplier:2.1,aoe:true,description:'천광으로 적 전체를 공격합니다.'},
  {name:'성익의 반격',animation:'skill_reflect',level:35,multiplier:1.7,shield:.12,team:true,description:'반격 동작으로 대상을 공격하고 아군 전체에 최대 체력 12%의 보호막을 생성합니다.'},
  {name:'찬란한 서약',animation:'skill_haste',level:40,attackBuff:.15,buffSeconds:5,team:true,description:'5초 동안 살아 있는 아군 전체의 공격력을 15% 높입니다.'},
  {name:'광휘의 속박',animation:'skill_bind',level:45,bindSeconds:2,description:'빛의 사슬로 대상 하나를 2초 동안 속박해 공격을 멈춥니다.'},
  {name:'세라핌 대성가',animation:'ultimate_seraph',level:90,multiplier:3.6,healing:2.5,shield:.3,team:true,aoe:true,ultimate:true,description:'적 전체를 공격하고 아군 전체를 회복하며 최대 체력 30%의 보호막을 생성합니다.'}
 ]}
};
function install(D){
 if(D.recentCharacterVersion===1)return D;
 for(const [job,definition]of Object.entries(definitions)){
  const {name,color,role,base,hp,family,weapon,level,mission,kind,cooldown}=definition,spells=definition.spells.map(spell=>({...spell}));
  D.jobs[job]={name,color,role,base,hp,family,weapon,wave:0,acquisition:'mission',titles:Array(9).fill(name),titleStages:[{name,minTier:1,maxTier:9}]};
  D.skills[job]={kind,color,cooldown,spells,names:spells.map(s=>s.name),multipliers:spells.map(s=>s.multiplier||0),hits:spells.map(()=>1)};
  if(!D.classLibrary.includes(job))D.classLibrary.push(job);
  if(!D.recruitMissions.some(m=>m.id===mission))D.recruitMissions.push({id:mission,job,name:name+'의 합류',description:'동료 한 명이 Lv.'+level+'에 도달하면 '+name+' 영구 영입이 가능합니다.',conditions:[{key:'level',target:level}]});
 }
 D.recentCharacterVersion=1;return D;
}
const api={install,definitions};root.RecentCharacterData=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
