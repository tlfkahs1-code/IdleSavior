(function(root){
'use strict';
const LootRules=typeof module!=='undefined'?require('./loot-rules.js'):root.LootRules,ItemCombat=typeof module!=='undefined'?require('./combat-effects.js'):root.ItemCombat,CombatRules=typeof module!=='undefined'?require('./combat-rules.js'):root.CombatRules,SkillTree=typeof module!=='undefined'?require('./skill-tree-data.js'):root.SkillTree,World=typeof module!=='undefined'?require('./world-progression.js'):root.WorldProgression;
const StatGrowth=typeof module!=='undefined'?require('./stat-growth.js'):root.StatGrowth;
const MonsterProfiles=typeof module!=='undefined'?require('./monster-profiles.js'):root.MonsterProfiles;
const School=typeof module!=='undefined'?require('./school-system.js'):root.School;
const data=LootRules.install(typeof module!=='undefined'?require('./game-data.js'):root.GameData),jobs=data.jobs;
const maxParty=data.maxParty;
const baseJobs=['warrior','knight','priest','mage'],drawCost=240,maxRoster=50;
const growthSeconds=[0,300,1200,3600,10800,28800,72000,172800,432000];
function grow(s,seconds){if(!Number.isFinite(seconds)||seconds<=0)return;for(const h of s.heroes)h.growth=(h.growth||0)+seconds;}
const skillDefs=data.skills;
const skillLevels=[1,15,35,60];
function baseSkill(h){const def=skillDefs[h.job];if(def.spells){const unlocked=def.spells.filter(s=>h.level>=s.level),spell=unlocked[(h.skillCursor||0)%unlocked.length],index=def.spells.indexOf(spell);return {...spell,skillId:h.job+'_skill_'+index,kind:def.kind,color:def.color,cooldown:def.cooldown,rank:Math.min(4,1+Math.floor(h.level/30)),hits:1,healing:spell.healing||0,shield:spell.shield||0,multiplier:spell.multiplier||0};}const rank=h.level>=60?4:h.level>=35?3:h.level>=15?2:1,i=rank-1;return {skillId:h.job+'_skill_'+i,skillLineage:Array.from({length:rank},(_,j)=>h.job+'_skill_'+j),kind:def.kind,color:def.color,cooldown:def.cooldown,rank,name:def.names[i],multiplier:def.multipliers[i],hits:def.hits[i],healing:def.healing?.[i]||0,shield:def.shield?.[i]||0};}
function enhanceSkill(h,raw){const sk=SkillTree.enhanceSkill(h,raw),bonus=School?.forHero(h).skillDamagePct||0;return bonus>0&&sk.multiplier>0?{...sk,multiplier:sk.multiplier*(1+bonus/100)}:sk;}
function skill(h){return enhanceSkill(h,baseSkill(h));}
// Upgrade-line jobs have one effective active skill; spell jobs keep their
// original unlocked ring. Reservations never create a second cooldown.
function activeSkills(h){
 const def=skillDefs[h.job];if(!def)return [];
 if(!def.spells)return [baseSkill(h)];
 return def.spells.flatMap((spell,index)=>h.level>=spell.level?[{...spell,skillId:h.job+'_skill_'+index,kind:def.kind,color:def.color,cooldown:def.cooldown,rank:Math.min(4,1+Math.floor(h.level/30)),hits:1,healing:spell.healing||0,shield:spell.shield||0,multiplier:spell.multiplier||0}]:[]);
}
function automaticSkill(h,control){
 if(!control)return {raw:baseSkill(h),advance:1};
 const skills=activeSkills(h),raw=skills[(h.skillCursor||0)%skills.length],reserved=control.reservations[h.id];
 // A reserved ring slot remains a basic-attack-only action. This leaves the
 // shared cooldown ready for manual input until the next server tick. Other
 // slots keep their order; a fully reserved upgrade line stays manual.
 if(raw?.skillId===reserved){if(skillDefs[h.job].spells)h.skillCursor=(h.skillCursor||0)+1;return null;}
 return raw?{raw,advance:1}:null;
}
function skillAllowed(s,h){
 const restrictions=s.battle?.actionRestrictions?.[h.id];
 // The current engine has no hero stun/silence producer. This boss-only gate
 // also honors existing-style timed controls when supplied by server effects.
 return !restrictions?.stunned&&!restrictions?.silenced&&!(restrictions?.until>s.combatTime)&&!(h.stunnedUntil>s.combatTime)&&!(h.silencedUntil>s.combatTime);
}
function manualLockReason(s,h,control,elapsedMs){
 const index=s.party.indexOf(h.id);
 if(index<0||s.battle?.partyHp[index]<=0)return '전투불능 캐릭터는 스킬을 사용할 수 없습니다.';
 if(!control?.reservations[h.id])return '입장 전에 예약한 사용 가능한 스킬을 확인하세요.';
 if(!skillAllowed(s,h))return '행동 제한 중에는 스킬을 사용할 수 없습니다.';
 if(!Number.isFinite(h.cooldown)||h.cooldown>0||(control.castAtMs[h.id]??-1)>=elapsedMs)return '공용 스킬 쿨타임이 남아 있습니다.';
 return '';
}
const recipes=[['warrior','knight','rogue','grandmaster']];
const version=1,cap=8*3600,maxStage=50000;
const missions=[
 {id:'hunt',name:'첫 번째 사냥',detail:'몬스터 5마리 처치',target:5,gold:120,essence:3,value:s=>s.kills},
 {id:'recruit',name:'든든한 동료',detail:'캐릭터 뽑기 1회',target:1,gold:180,essence:4,value:s=>s.progress.recruits},
 {id:'evolve',name:'새로운 가능성',detail:'용병 1회 진화',target:1,gold:240,essence:8,value:s=>s.progress.evolutions},
 {id:'boss',name:'첫 보스에 도전',detail:'10라운드 보스 처치',target:1,gold:400,essence:12,value:s=>s.progress.bosses},
 {id:'round',name:'숲 너머로',detail:'20라운드 클리어',target:20,gold:600,essence:20,value:s=>s.best},
 {id:'tier',name:'최종 진화의 문',detail:'9단 용병 1명 달성',target:9,gold:1200,essence:30,value:s=>Math.max(s.progress.highestTier,...s.heroes.map(h=>h.tier))},
 {id:'fusion',name:'세 직업의 초월',detail:'10단 합성 1회',target:1,gold:1800,essence:40,value:s=>s.progress.fusions}
];
const zones=[{name:'에메랄드 숲',color:'#1b343b',ground:'#3e5749',enemies:['이끼 슬라임','들개','숲 고블린','돌 골렘'],boss:'고대 숲의 수호자'},
 {name:'잊혀진 폐허',color:'#35303d',ground:'#565064',enemies:['폐허 박쥐','떠도는 해골','망령 기사','저주받은 석상'],boss:'폐허의 검은 군주'},
 {name:'서리 협곡',color:'#203e53',ground:'#4b6774',enemies:['얼음 정령','설원 늑대','서리 골렘','얼어붙은 망령'],boss:'빙결의 드레이크'},
 {name:'잿빛 화산',color:'#492a30',ground:'#644644',enemies:['불꽃 임프','용암 슬라임','화산 거인','잿빛 기사'],boss:'화염의 폭군'},
 {name:'별빛 성역',color:'#302d50',ground:'#595076',enemies:['별의 파편','성역 파수꾼','공허 정령','타락한 천사'],boss:'공허의 지배자'}];
const monsterData=[["green_slime","초록 슬라임","slime",1],["mushroom","갈색 버섯","mushroom",1],["bat","박쥐","bat",1],["goblin","고블린","goblin",1],["skeleton","해골 병사","skeleton",1],["orc","오크","goblin",15],["stone_golem","돌 골렘","golem",15],["ghost","유령","spirit",15],["lizardman","리자드맨","goblin",15],["werewolf","늑대인간","wolf",15],["minotaur","미노타우로스","golem",35],["ogre","오우거","golem",35],["harpy","하피","bat",35],["dark_mage","흑마법사","spirit",35],["cyclops","사이클롭스","golem",35],["demon","악마","goblin",55],["vampire","흡혈귀","knight",55],["yeti","예티","golem",55],["ent","엔트","golem",55],["chimera","키메라","wolf",55],["kraken","거대 크라켄","boss",90],["phoenix","불사조","boss",90],["mech_golem","거대 기계 골렘","boss",90],["demon_lord","마왕","boss",90],["red_dragon","붉은 용","boss",90]];
const monsters=monsterData.map(([id,name,kind,minStage],atlasIndex)=>({id,name,kind,minStage,atlasIndex,color:['#91ba76','#a79dc8','#9ccddd','#e59f78','#b89dde'][Math.floor(atlasIndex/5)]}));
zones[0].boss='고대 엔트';zones[1].boss='고대 기계 골렘';zones[2].boss='빙하의 예티';zones[3].boss='붉은 용';zones[4].boss='마왕';
zones.push({name:'안개 해안',color:'#183e4c',ground:'#3c676c',enemies:[],boss:'심해의 크라켄'});
const regionPools=[['green_slime','mushroom','bat','goblin','orc','stone_golem','lizardman','werewolf','ogre','harpy','ent'],['skeleton','bat','ghost','stone_golem','dark_mage','minotaur','vampire'],['ghost','stone_golem','werewolf','harpy','cyclops','yeti'],['lizardman','orc','minotaur','ogre','demon','chimera'],['ghost','dark_mage','demon','vampire','cyclops','chimera'],['green_slime','lizardman','stone_golem','ghost','harpy','chimera']];
const bossRoutes=[['goblin','orc','stone_golem','ogre','ent'],['dark_mage','minotaur','vampire','mech_golem','mech_golem'],['werewolf','harpy','cyclops','yeti','yeti'],['lizardman','demon','chimera','phoenix','red_dragon'],['dark_mage','demon','vampire','demon_lord','demon_lord'],['lizardman','stone_golem','harpy','chimera','kraken']];
const bossNames=[['고블린 대장','오크 돌격대장','거대 돌 골렘','숲의 오우거','고대 엔트'],['폐허의 흑마법사','미노타우로스 수문장','흡혈귀 백작','고대 기계 골렘','폐허의 기계 군주'],['설원 늑대인간','빙풍의 하피','빙하의 사이클롭스','빙하의 예티','설원의 예티 왕'],['화산 리자드맨','화염 악마','용암 키메라','불사조','붉은 용'],['성역의 흑마법사','심연의 악마','흡혈귀 군주','마왕','공허의 마왕'],['해안 리자드맨','해안 돌 골렘','폭풍 하피','해안 키메라','심해의 크라켄']];
function monsterParty(stage,adventure){const region=adventure?.biome??zone(stage).biome??Math.floor((stage-1)/50)%zones.length,boss=stage%10===0,count=boss?3:5,pool=regionPools[region].map(id=>monsters.find(m=>m.id===id)).filter(m=>m.minStage<=stage),result=[];
 if(boss){const step=adventure?4:Math.floor(((stage-1)%50)/10),id=bossRoutes[region][step];result.push({...monsters.find(m=>m.id===id),name:bossNames[region][step]});}
 for(let i=boss?1:0;i<count;i++)result.push(pool[(stage*3+i*5)%pool.length]);return result;}
const biomeRules=[{title:'재생의 숲',element:'poison',hp:1.15,damage:.9,period:1.1,tint:'#a3d9a4'},{title:'저주의 폐허',element:'holy',hp:1,damage:1.18,period:1.15,tint:'#ba9ee0'},{title:'서리 협곡',element:'cold',hp:1.25,damage:1,period:1.2,tint:'#9cdcf5'},{title:'화산 전선',element:'fire',hp:.9,damage:1.35,period:.95,tint:'#ffaf87'},{title:'번개의 성역',element:'lightning',hp:1,damage:1.1,period:.85,tint:'#dfb6ff'},{title:'심해 경계',element:'cold',hp:1.3,damage:1.05,period:1.1,tint:'#81d6dd'}];
const frontierNames=['월광 수림','침몰한 왕국','폭풍의 절벽','붉은 사막','유리 빙원','황혼의 수도','천공 회랑','심연 요새','망각의 정원','신들의 전장','흑요석 성채','영원의 탑','백야의 해안','별무덤','혼돈의 관문','태양의 묘역','용의 산맥','성운 궁전','검은 왕좌','창세의 성역'];
function zone(stage,adventure){const chapter=Math.floor((stage-1)/50),base=zones[chapter%zones.length];const biome=stage<=1000?chapter%6:(chapter-20)%6,rules=biomeRules[biome],difficulty=Math.pow(1+Math.max(0,chapter-19)/20,.65);if(adventure)return {...zones[adventure.biome],...biomeRules[adventure.biome],biome:adventure.biome,difficulty:stage<=1000?1:difficulty,name:adventure.name};if(stage<=1000)return {...base,...rules,biome,difficulty:1};const index=chapter-20,region=Math.floor(index/frontierNames.length)+1;return {...base,...rules,biome,difficulty,name:frontierNames[index%frontierNames.length]+' · '+region+'구역',color:['#193943','#383047','#254954','#4b3138','#36334e','#254047'][index%6],ground:['#42615a','#62566e','#536e76','#76544a','#625c7c','#466968'][index%6]};}
function claimMission(s,id){const i=missions.findIndex(m=>m.id===id),m=missions[i];if(!m||s.claimed.includes(id)||missions.slice(0,i).some(m=>!s.claimed.includes(m.id))||m.value(s)<m.target)return false;s.claimed.push(id);s.gold+=m.gold;s.essence+=m.essence;addLog(s,'초보자 미션 완료 · '+m.name);return true;}
const items={emperor_blade:{name:'제왕의 검',job:'warrior',stage:100,attack:.12,hp:0},sovereign_armor:{name:'군주의 갑옷',job:'knight',stage:150,attack:0,hp:.2},phantom_dagger:{name:'암영의 단검',job:'rogue',stage:200,attack:.15,hp:0},origin_seal:{name:'초월의 인장',stage:250}};
function dropBoss(s,stage){const entry=Object.entries(items).find(([,item])=>item.stage===stage);if(!entry)return;s.inventory??={};s.inventory[entry[0]]=(s.inventory[entry[0]]||0)+1;addLog(s,'보스 전리품 · '+entry[1].name+' 획득');}
function equip(s,id,itemId){const h=s.heroes.find(h=>h.id===id),item=items[itemId];if(!h||!item?.job||item.job!==h.job||(s.inventory?.[itemId]||0)<1)return false;if(h.equipment)s.inventory[h.equipment]=(s.inventory[h.equipment]||0)+1;s.inventory[itemId]--;h.equipment=itemId;s.battle=null;return true;}
function unequip(s,id){const h=s.heroes.find(h=>h.id===id);if(!h?.equipment)return false;s.inventory??={};s.inventory[h.equipment]=(s.inventory[h.equipment]||0)+1;delete h.equipment;s.battle=null;return true;}
function chain(h){return h.job==='grandmaster'?[{tier:10,name:'드래곤나이트'}]:jobs[h.job].titles.map((name,i)=>({tier:i+1,name}));}
function hero(job,id){const tier=data.jobs[job]?.startingTier||1,level=data.jobs[job]?.startingLevel||data.upgradeLevels[tier-1]||1;return {id,job,tier,level,xp:0,growth:0,cooldown:2+id%3};}
function fresh(){return {version,inventory:{},gold:720,essence:12,stage:1,best:1,kills:0,progress:{recruits:0,evolutions:0,bosses:0,fusions:0,highestTier:1},claimed:[],heroes:[hero('warrior',1)],party:[1],nextId:2,paused:false,advance:true,speed:1,lastSaved:Date.now(),log:['작은 용병단의 모험이 시작됩니다.'],battle:null};}
function title(h){if(h.job==='grandmaster')return '드래곤나이트';return jobs[h.job].titles?.[h.tier-1]||jobs[h.job].name+' · '+h.tier+'단';}
function baseStats(h){const gear=items[h.equipment],a=h.itemEffects?.stats||{},all=a.all_attributes||0,magic=h.job==='high_priest'||['fire','arcane','sanctuary','heal','saint','fallen'].includes(skillDefs[h.job]?.kind)||jobs[h.job].family==='마법';return {attack:Math.round((jobs[h.job].base*StatGrowth.tierMultiplier(h)*(1+h.level*.1)*(1+(gear?.attack||0))+(h.flatAttack||0)+(a.attack_flat||0)+((a.strength||0)+all)*2+(a.dexterity||0)+all+(magic?((a.intelligence||0)+all)*2:0))*(1+(h.attackPct||0))*(1+((a.attack_pct||0)+(magic?a.spell_power_pct||0:0))/100)),hp:Math.round((jobs[h.job].hp*StatGrowth.tierMultiplier(h)*(1+h.level*.05)*(1+(gear?.hp||0))+(h.flatHp||0)+(a.health_flat||0)+((a.vitality||0)+all)*5)*(1+(h.hpPct||0)+(a.max_health_pct||0)/100))};}
function need(h){return 35+h.level*22+h.level*h.level*4;}
function stats(h){const base=baseStats(h),s=h.job==='grandmaster'?{attack:base.attack*2,hp:Math.round(base.hp*2.5)}:base,b=SkillTree.bonuses(h),trained={attack:Math.round(s.attack*(1+b.attackPct)),hp:Math.round(s.hp*(1+b.hpPct))},research=School?.forHero(h);return {attack:Math.round(trained.attack*(1+(research?.attackPct||0)/100)),hp:Math.round(Math.round(trained.hp*(1+(research?.hpPct||0)/100))*(1+StatGrowth.effects(h).hp))};}
function cost(h){return {gold:Math.round(80*Math.pow(1.55,h.tier-1)),essence:h.tier*3,level:[5,12,22,34,48,62,78,90][h.tier-1]||99,time:growthSeconds[h.tier]||0};}
function addLog(s,t){s.log.unshift(t);s.log.length=Math.min(s.log.length,8);}
function gainXp(h,n){h.xp+=n;while(h.level<300&&h.xp>=need(h)){h.xp-=need(h);h.level++;}if(h.level===300)h.xp=0;if(h.skillRanks)h.skillPoints=SkillTree.budget(h);if(h.statGrowth)StatGrowth.sync(h);}
function evolve(s,id){const h=s.heroes.find(h=>h.id===id);if(!h||h.tier>=9)return false;const c=cost(h);if((h.growth||0)<c.time||h.level<c.level||s.gold<c.gold||s.essence<c.essence)return false;s.gold-=c.gold;s.essence-=c.essence;h.tier++;s.progress.evolutions++;s.progress.highestTier=Math.max(s.progress.highestTier,h.tier);s.battle=null;addLog(s,title(h)+' — '+h.tier+'단 진화!');return true;}
function summon(s,rng=Math.random){if(s.heroes.length>=maxRoster||s.gold<drawCost)return false;const roll=rng();if(!Number.isFinite(roll)||roll<0||roll>=1)return false;const job=baseJobs[Math.floor(roll*baseJobs.length)],h=hero(job,s.nextId++);s.gold-=drawCost;s.heroes.push(h);s.progress.recruits++;addLog(s,'뽑기 · '+title(h)+' 획득 (1단)');return h;}
function recruit(s){return summon(s);}
// Bench excess deployed heroes without changing their progress or equipment.
function normalizeParty(s){if(!s||!Array.isArray(s.party)||s.party.length<=maxParty)return false;s.party=s.party.slice(0,maxParty);s.battle=null;s.events=[];return true;}
function toggleParty(s,id){normalizeParty(s);if(!s.heroes.some(h=>h.id===id))return false;let i=s.party.indexOf(id);if(i>=0){if(s.party.length===1)return false;s.party.splice(i,1);}else{if(s.party.length>=maxParty)return false;s.party.push(id);}s.battle=null;return true;}
function recipe(...names){return recipes.find(r=>names.length===3&&new Set(names).size===3&&names.every(n=>r.slice(0,3).includes(n)));}
function fusionStatus(s,ids){const heroes=ids.map(id=>s.heroes.find(h=>h.id===id)),checks=[];checks.push({ok:ids.length===3&&new Set(ids).size===3&&heroes.every(Boolean),label:'서로 다른 캐릭터 3명 선택'});for(const [job,item] of [['warrior','emperor_blade'],['knight','sovereign_armor'],['rogue','phantom_dagger']]){const h=heroes.find(h=>h?.job===job);checks.push({ok:!!h&&h.tier===9,label:jobs[job].name+' 9단'});checks.push({ok:!!h&&h.level>=90,label:jobs[job].name+' Lv.90 이상'});checks.push({ok:h?.equipment===item,label:jobs[job].name+' · '+items[item].name+' 장착'});}checks.push({ok:s.best>=250,label:'250라운드 클리어'},{ok:(s.inventory?.origin_seal||0)>=1,label:'초월의 인장 1개'},{ok:s.gold>=50000,label:'50,000 골드'},{ok:s.essence>=1000,label:'진화의 정수 1,000개'});return {ok:checks.every(c=>c.ok),checks};}
function fuse(s,...ids){if(!fusionStatus(s,ids).ok)return false;normalizeParty(s);const h=hero('grandmaster',s.nextId++);h.tier=10;h.level=90;h.growth=growthSeconds[8];s.gold-=50000;s.essence-=1000;s.inventory.origin_seal--;s.heroes=s.heroes.filter(h=>!ids.includes(h.id));s.heroes.push(h);s.party=s.party.filter(id=>!ids.includes(id));if(s.party.length<maxParty)s.party.push(h.id);s.progress.fusions++;s.progress.highestTier=10;s.battle=null;addLog(s,'검사 + 나이트 + 도적 → 10단 드래곤나이트 탄생!');return h;}
function spawn(s,options={}){const special=['relic','abyss'].includes(s.map),adventure=s.adventure&&(!s.map||s.map==='journey')?World.describe(s.stage,s.adventure.difficulty):null,d=adventure?World.combat(s.stage,adventure.difficultyId):{hp:1,damage:1},wave=s.dungeonWave||1,boss=special?(s.map==='abyss'||wave===6):adventure?!!adventure.bossKind:s.stage%10===0,hpBoss=boss&&adventure?.bossKind!=='mid',health=Math.round((adventure?d.health:38*Math.pow(1.12,Math.min(50,s.stage-1))*(1+Math.max(0,s.stage-51)*.045))*(hpBoss?2.5:1)),active=s.party.map(id=>s.heroes.find(h=>h.id===id)).filter(Boolean),pack=s.map==='abyss'?[{...monsters.find(m=>m.id==='demon_lord'),name:'심연의 군주'}]:s.map==='relic'?(wave===6?[{...monsters.find(m=>m.id==='stone_golem'),name:'고대 유물 수호자'}]:Array.from({length:Math.min(5,2+wave)},(_,i)=>monsters.find(m=>m.id===['ent','mushroom','stone_golem','ghost'][(wave+i)%4]))):monsterParty(s.stage,adventure),region=zone(s.stage,adventure);
 const enemies=pack.map((m,i)=>{const species=!special&&!options.encounterOnly?(MonsterProfiles?.get(m)||{hp:1,damage:1,xp:1}):{hp:1,damage:1,xp:1};const hp=Math.round(health*species.hp*region.hp*region.difficulty*d.hp*(s.map==='abyss'?25:s.map==='relic'?6+wave:1)*(hpBoss?(i===0?1:.18):.6)*(!hpBoss&&s.stage%5===0&&i===0?1.4:1)),isBoss=boss&&i===0,attackElement=s.map==='abyss'?'fire':s.map==='relic'?'holy':['ghost','demon_lord'].includes(m.id)?'dark':m.id==='dark_mage'?'arcane':['stone_golem','mech_golem','goblin','orc','skeleton'].includes(m.id)?'physical':region.element,resistances={[attackElement]:isBoss?25:15,physical:['stone_golem','mech_golem','knight'].includes(m.id)?15:0};return {...m,name:special?m.name:s.stage>1000?region.title.split(' ')[0]+' '+m.name:m.name,regionTitle:region.title,visualTint:region.tint,threat:Math.min(5,1+Math.floor((s.stage-1)/1000)),experienceWeight:species.xp,damageScale:species.damage*region.damage*region.difficulty*d.damage*(s.map==='abyss'?5:s.map==='relic'?2.2:1),baseAttackPeriod:region.period*(isBoss?CombatRules.bossAttackSeconds:CombatRules.normalAttackSeconds),attackPeriod:region.period*(isBoss?CombatRules.bossAttackSeconds:CombatRules.normalAttackSeconds),key:m.id+'-'+i,hp,max:hp,boss:isBoss,elite:!boss&&s.stage%5===0&&i===0,element:attackElement,resistances,wasAlive:true,nextAttackAt:(s.combatTime||0)+(region.period*(isBoss?CombatRules.bossAttackSeconds:CombatRules.normalAttackSeconds))};});const total=enemies.reduce((n,e)=>n+e.hp,0);s.battle={hp:total,max:total,name:boss?enemies[0].name:enemies[0].name+' 무리'+(special?' · '+wave+'웨이브':''),boss,enemies,partyHp:active.map(h=>stats(h).hp),partyShield:active.map(()=>0),second:0,hit:0};if(s.adventure)Object.assign(s.battle,{stage:s.stage,map:s.map||'journey',travelSerial:s.adventure.travelSerial,adventure:adventure?{...adventure,travelSerial:s.adventure.travelSerial}:null});}
function spawnDamageBoss(s){const active=s.party.map(id=>s.heroes.find(h=>h.id===id)).filter(Boolean),hp=1e15,m=monsters.find(m=>m.id==='demon_lord');s.battle={hp,max:hp,name:'무한룡 · 누적 피해 시험',boss:true,enemies:[{...m,name:'무한룡',key:'damageboss-0',hp,max:hp,boss:true,threat:5,damageScale:0,element:'fire',wasAlive:true,nextAttackAt:Infinity,attackPeriod:1e9,baseAttackPeriod:1e9}],partyHp:active.map(h=>stats(h).hp),partyShield:active.map(()=>0),second:0,hit:0};}
function eventContext(s,b){return s.adventure?{map:b.map||s.map||'journey',travelSerial:b.travelSerial??s.adventure.travelSerial,adventure:b.adventure?{...b.adventure}:null}:{};}
function castSkillEffects(s,b,h,active,atk,attackPower,raw,cooldownOverrun=0,{advance=1,targetId}={}){
 const values=h.itemEffects?.stats||{},sk=LootRules.skillBonus(h,enhanceSkill(h,raw)),heals=[],shields=[],buffs=[],bindings=[];h.cooldown=CombatRules.cooldownSeconds(sk.cooldown*(1-LootRules.clamp(values.cooldown_reduction,0,40)/100)/(1+LootRules.clamp(values.cast_speed,0,100)/100))+cooldownOverrun;if(skillDefs[h.job].spells)h.skillCursor=(h.skillCursor||0)+advance;
 let damage=Math.round(attackPower*sk.multiplier);if(sk.kind==='assassin'&&sk.rank===4&&b.hp/b.max<=.3)damage=Math.round(damage*1.4);
 if(sk.revive){const j=b.partyHp.findIndex(hp=>hp<=0);if(j>=0){b.partyHp[j]=Math.round(stats(active[j]).hp*sk.revive);heals.push({id:active[j].id,amount:b.partyHp[j],revived:true});}}
 if(sk.attackBuff){active.forEach((unit,j)=>{if(b.partyHp[j]<=0)return;const duration=sk.buffSeconds||4,current=CombatRules.addAttackBuff(b,unit.id,'skill:'+h.id+':'+sk.skillId,sk.attackBuff,duration,s.combatTime);buffs.push({id:unit.id,power:current.power,until:current.until,duration:current.until-s.combatTime,sourcePower:sk.attackBuff,sourceUntil:s.combatTime+duration});});}
 if(sk.bindSeconds){const enemy=b.enemies.find(e=>e.hp>0&&(!targetId||e.key===targetId));if(enemy){enemy.frozenUntil=Math.max(enemy.frozenUntil||0,s.combatTime+sk.bindSeconds);bindings.push({id:enemy.key,until:enemy.frozenUntil,duration:sk.bindSeconds});}}
 if(sk.curse){b.curseEffects??={};const source=h.id+':'+(sk.skillId||sk.name)+':'+sk.curse;b.curseEffects[source]={heroId:h.id,skillId:sk.skillId,power:sk.curse,until:s.combatTime+4};updateCurses(b,s.combatTime);}
 if(sk.healing){const alive=active.map((unit,j)=>({j,ratio:b.partyHp[j]/stats(unit).hp})).filter(v=>b.partyHp[v.j]>0).sort((a,b)=>a.ratio-b.ratio),targets=sk.team||(!skillDefs[h.job].spells&&sk.rank>=3)||sk.kind==='sanctuary'?alive:alive.slice(0,1);for(const{j}of targets){const amount=Math.min(stats(active[j]).hp-b.partyHp[j],Math.round(stats(h).attack*sk.healing*(1+(values.healing_power||0)/100)*(1+StatGrowth.effects(h).wis)));if(amount>0){b.partyHp[j]+=amount;heals.push({id:active[j].id,amount});}}}
 if(sk.shield)active.forEach((unit,j)=>{if(b.partyHp[j]<=0)return;const amount=Math.round(stats(unit).hp*sk.shield*(1+(values.barrier_power||0)/100)*(1+StatGrowth.effects(h).wis));b.partyShield[j]=Math.max(b.partyShield[j],amount);shields.push({id:unit.id,amount});});
 atk.damage+=damage;atk.skill={...sk,damage,heals,shields,...(buffs.length?{buffs}:{}),...(bindings.length?{bindings}:{})};
}
function enemyPower(s,b,attackers,ready=attackers){
 const control=attackers.reduce((n,e)=>n+(e.slowUntil>s.combatTime?1-e.slow:1),0)/ready.length,baseAttack=s.adventure&&(!s.map||s.map==='journey')?World.combat(s.stage,s.adventure.difficulty).attack:6*Math.pow(1.08,Math.min(50,s.stage-1))*(1+Math.max(0,s.stage-51)*.008);
 return Math.round(baseAttack*(attackers.some(e=>e.boss)?1.6:1)*(b.curseTicks>0?1-b.cursePower:1)*(.6+attackers.length*.2)*control*(attackers.reduce((n,e)=>n+(e.damageScale??1)*(e.weakenUntil>s.combatTime?1-e.weakenPercent:1),0)/attackers.length));
}
function partyDamage(s,raw,element,rng=Math.random){
 const b=s.battle,active=s.party.map(id=>s.heroes.find(h=>h.id===id)),impacts=[];b.itemEvents??=[];b.itemPhase='enemy';
 const dragon=active.some((h,i)=>h.job==='grandmaster'&&b.partyHp[i]>0);
 for(const [i,h]of active.entries())if(b.partyHp[i]>0){const r=ItemCombat.incoming(s,b,h,i,active,{stats},raw*(dragon?.8:1)*(h.job==='grandmaster'?.5:1),element,rng);b.partyHp[i]-=r.damage;impacts.push({heroId:h.id,...r,hp:b.partyHp[i],shield:(b.partyShield[i]||0)+(b.itemShields?.[i]?.amount||0)});}
 b.hp=b.enemies.reduce((n,e)=>n+e.hp,0);return impacts;
}
function manualSkill(s,{heroId,heroUuid,skillId,targetId,elapsedMs},control,rng=Math.random){
 const b=s.battle,active=s.party.map(id=>s.heroes.find(h=>h.id===id)),i=active.findIndex(h=>h.id===heroId&&h.uuid===heroUuid),h=active[i];
 if(!b||!control||!h)throw Error('출전한 실제 캐릭터를 확인하세요.');
 const lock=manualLockReason(s,h,control,elapsedMs);if(lock)throw Error(lock);
 const raw=activeSkills(h).find(sk=>sk.skillId===skillId);
 if(!raw||control.reservations[h.id]!==skillId)throw Error('입장 전에 예약한 사용 가능한 스킬을 확인하세요.');
 if(typeof targetId!=='string'||!b.enemies.some(e=>e.key===targetId&&e.hp>0))throw Error('살아 있는 유효한 적 대상을 확인하세요.');
 const before=[...b.partyHp],shieldBefore=active.map((_,j)=>(b.partyShield[j]||0)+(b.itemShields?.[j]?.amount||0)),buff=CombatRules.attackBuff(b,h.id,s.combatTime),power=Math.round(stats(h).attack*(buff?.until>s.combatTime?1+buff.power:1));
 b.itemEvents=[];b.itemPhase='hero';b.enemies.forEach(e=>{e.wasAlive=e.hp>0;e.hpBefore=e.hp;e.hpAfterOpening=e.hp;});const atk={id:h.id,job:h.job,damage:0,swings:0,manual:true};
 castSkillEffects(s,b,h,active,atk,power,raw,0,{advance:0,targetId});
 control.castAtMs[h.id]=elapsedMs;ItemCombat.hit(s,b,h,atk,active,i,{stats},rng,{targetId});b.hp=b.enemies.reduce((n,e)=>n+e.hp,0);b.hit=atk.damage;b.enemies.forEach(e=>{e.hpAfterAttacks=e.hp;});
 const shieldAfter=active.map((_,j)=>(b.partyShield[j]||0)+(b.itemShields?.[j]?.amount||0));
 return {enemy:{hp:b.hp,max:b.max,name:b.name,boss:b.boss,stage:b.stage??s.stage,focusId:targetId,enemies:b.enemies.map(e=>({...e})),...eventContext(s,b)},attacks:[atk],retaliation:0,absorbed:0,incoming:0,partyIds:active.map(h=>h.id),partyHpBefore:before,partyHpAfterOpening:[...before],partyHpAfterAttacks:[...b.partyHp],partyHpAfter:[...b.partyHp],partyShieldBefore:shieldBefore,partyShieldAfterOpening:[...shieldBefore],partyShieldAfterAttacks:[...shieldAfter],partyShieldAfter:shieldAfter,itemEffects:b.itemEvents,enemyAttackers:[],combatTime:s.combatTime||0};
}
function tick(s,dt,onAttack,rng=Math.random,options={}){
 normalizeParty(s);if(s.paused)return;s.dungeonReward=false;if(!s.battle){if(s.map==='damageboss')spawnDamageBoss(s);else spawn(s,options);}const b=s.battle,active=s.party.map(id=>s.heroes.find(h=>h.id===id)).filter(Boolean);b.second+=Math.max(0,dt);
 while(b.second>=1){
  b.second--;if(s.map==='abyss'){const e=b.enemies[0],phase=e.hp/e.max<=.3?3:e.hp/e.max<=.65?2:1;e.bossPhase=phase;e.attackPeriod=e.baseAttackPeriod*(phase===3?.55:phase===2?.75:1);e.damageScale=zone(s.stage).damage*zone(s.stage).difficulty*(phase===3?8:phase===2?6.5:5);e.threat=phase+2;b.name='심연의 군주 · '+phase+'페이즈';}b.curseTicks=Math.max(0,(b.curseTicks||0)-1);const attacks=[],partyHpBefore=[...b.partyHp],shieldTotals=()=>active.map((_,i)=>(b.partyShield[i]||0)+(b.itemShields?.[i]?.amount||0)),partyShieldBefore=shieldTotals(),focusId=b.enemies.find(e=>e.hp>0)?.key;
  b.enemies.forEach(e=>{e.wasAlive=e.hp>0;e.hpBefore=e.hp;});updateCurses(b,(s.combatTime||0)+1);ItemCombat.begin(s,b,active,{stats},rng);for(const [i,h] of active.entries())if(h.job==='grandmaster'&&b.partyHp[i]>0){const amount=Math.min(stats(h).hp-b.partyHp[i],Math.round(stats(h).hp*.08));if(amount>0){b.partyHp[i]+=amount;b.itemEvents.push({kind:'heal',heroId:h.id,phase:'opening',name:'불멸의 용맥',amount});}}
  const partyHpAfterOpening=[...b.partyHp],partyShieldAfterOpening=shieldTotals();b.enemies.forEach(e=>e.hpAfterOpening=e.hp);b.itemPhase='hero';
  active.forEach((h,i)=>{
   if(b.partyHp[i]<=0)return;const previousCooldown=h.cooldown??2,decrement=options.bossControl?Math.min(1,Math.max(0,(options.bossControl.elapsedMs-Math.max(options.bossControl.elapsedMs-1000,options.bossControl.castAtMs[h.id]??-Infinity))/1000)):1,cooldownOverrun=previousCooldown>0?Math.min(0,previousCooldown-decrement):0;h.cooldown=Math.max(0,previousCooldown-decrement);if(h.cooldown<1e-9)h.cooldown=0;const values=h.itemEffects?.stats||{},haste=Math.min(100,(values.attack_speed||0)+(h.bonuses?.haste||0)*100+StatGrowth.effects(h).attackSpeed);let swings=1;
   if(haste>0){h.attackCharge=(h.attackCharge||0)+1+haste/100;swings=Math.floor(h.attackCharge);h.attackCharge-=swings;}
   const buff=CombatRules.attackBuff(b,h.id,s.combatTime),attackPower=Math.round(stats(h).attack*(buff?.until>s.combatTime?1+buff.power:1));
   const atk={id:h.id,job:h.job,damage:attackPower*swings,swings};
   if(h.cooldown===0&&(!options.bossControl||skillAllowed(s,h))){
    const selected=automaticSkill(h,options.bossControl);
    if(selected){castSkillEffects(s,b,h,active,atk,attackPower,selected.raw,cooldownOverrun,{advance:selected.advance});if(options.bossControl)options.bossControl.castAtMs[h.id]=options.bossControl.elapsedMs;}
   }
   ItemCombat.hit(s,b,h,atk,active,i,{stats},rng);attacks.push(atk);
  });
  const partyHpAfterAttacks=[...b.partyHp],partyShieldAfterAttacks=shieldTotals();b.itemPhase='enemy';if(options.beforeEnemy)options.beforeEnemy(s);
  b.hp=b.enemies.reduce((n,e)=>n+e.hp,0);b.hit=attacks.reduce((n,a)=>n+a.damage,0);const target=b.partyHp.findIndex(x=>x>0);let retaliation=0,absorbed=0,incoming=0;
  for(const e of b.enemies){e.nextAttackAt??=s.combatTime+CombatRules.period(e)-1;e.preparing=e.hp>0&&e.boss&&e.nextAttackAt-s.combatTime===1;}
  const ready=b.enemies.filter(e=>e.hp>0&&e.nextAttackAt<=s.combatTime),attackers=ready.filter(e=>(e.frozenUntil||0)<=s.combatTime&&(!options.enemyCanAct||options.enemyCanAct(e)));
  if(b.hp>0&&target>=0&&attackers.length){const raw=enemyPower(s,b,attackers,ready),main=attackers.find(e=>e.boss)||attackers[0],r=ItemCombat.incoming(s,b,active[target],target,active,{stats},raw*(active.some(h=>h.job==='grandmaster'&&b.partyHp[active.indexOf(h)]>0)?.8:1)*(active[target].job==='grandmaster'?.5:1),main.element||'physical',rng);incoming=r.incoming;absorbed=r.absorbed;retaliation=r.damage;b.partyHp[target]-=retaliation;for(const e of attackers){e.nextAttackAt=s.combatTime+CombatRules.period(e);e.preparing=false;}}
  b.hp=b.enemies.reduce((n,e)=>n+e.hp,0);for(const [i,h]of active.entries())if(h.job==='grandmaster'&&b.partyHp[i]<=0&&(h.dragonReviveAt||0)<=s.combatTime){h.dragonReviveAt=s.combatTime+90;b.partyHp[i]=stats(h).hp;b.itemEvents.push({kind:'heal',heroId:h.id,phase:'enemy',name:'영원의 계약',amount:b.partyHp[i],revived:true});}if(onAttack)onAttack({enemy:{hp:b.hp,max:b.max,name:b.name,boss:b.boss,stage:b.stage??s.stage,focusId,enemies:b.enemies.map(e=>({...e})),...eventContext(s,b)},attacks,target:active[target]?.id,retaliation,absorbed,incoming,partyIds:active.map(h=>h.id),partyHpBefore,partyHpAfterOpening,partyHpAfterAttacks,partyHpAfter:[...b.partyHp],partyShieldBefore,partyShieldAfterOpening,partyShieldAfterAttacks,partyShieldAfter:shieldTotals(),itemEffects:b.itemEvents,combatTime:s.combatTime,enemyAttackers:incoming>0?attackers.map(e=>({key:e.key,kind:e.kind,id:e.id})):[]});
  // An isolated boss attempt shares every combat calculation above, but never
  // falls through into ordinary rewards, world progress or automatic respawn.
  if(options.encounterOnly){const bosses=b.enemies.filter(e=>e.boss);if(bosses.length?bosses.every(e=>e.hp<=0):b.hp<=0)return {outcome:'VICTORY'};if(b.partyHp.every(hp=>hp<=0))return {outcome:'DEFEAT'};continue;}
  if(s.map==='damageboss'){s.damageBoss??={elapsed:0,damage:0,complete:false};const run=s.damageBoss;run.damage+=Math.max(0,b.max-b.hp);run.elapsed=Math.min(60,run.elapsed+1);b.enemies[0].hp=b.enemies[0].max;b.hp=b.max;if(run.elapsed>=60){run.complete=true;run.rewardPending=true;s.paused=true;addLog(s,'무한룡의 시험 종료 · 누적 피해 '+Math.round(run.damage));return;}continue;}
  if(b.hp<=0){
   s.kills+=b.enemies.length;const dungeon=['relic','abyss'].includes(s.map),adventure=s.adventure&&!dungeon,tuning=adventure&&(!s.map||s.map==='journey')?World.combat(s.stage,s.adventure.difficulty):null,reward=adventure?World.difficulty(s.adventure.difficulty).reward:1;
   if(dungeon&&s.map==='relic'&&(s.dungeonWave||1)<6){const hp=[...b.partyHp];s.dungeonWave=(s.dungeonWave||1)+1;spawn(s);s.battle.partyHp=hp;return;}
   if(dungeon){s.dungeonReward=true;s.dungeonWave=1;s.dungeonClears??={};s.dungeonClears[s.map]=(s.dungeonClears[s.map]||0)+1;}
   const goldBonus=active.reduce((n,h)=>n+LootRules.clamp(h.itemEffects?.stats?.gold_find,0,200),0)/Math.max(1,active.length),gold=Math.round((12+s.stage*5)*(tuning?tuning.boss.gold:b.boss?3:1)*(1+goldBonus/100)*(tuning?tuning.gold:reward)),ess=Math.round((tuning?tuning.boss.essence:b.boss?8:1)*(tuning?tuning.essence:reward));
   if(b.boss){s.progress.bosses++;if(s.version!==2)dropBoss(s,s.stage);}s.gold+=gold;s.essence+=ess;
   s.heroes.forEach(h=>gainXp(h,(6+s.stage*2)*(s.party.includes(h.id)?1:.4)*(s.xpMultiplier??1)*(tuning?tuning.xp:reward)*(MonsterProfiles?.experience(b.enemies)??1)*(1+(s.party.includes(h.id)?LootRules.clamp(h.itemEffects?.stats?.experience_bonus,0,100):0)/100)));
   if(b.boss)addLog(s,b.name+' 격파 · '+s.stage+'라운드');
   if(adventure)World.finish(s);else{if(!dungeon)s.best=Math.max(s.best,s.stage);if(s.advance)s.stage=Math.min(maxStage,s.stage+1);}spawn(s);return;
  }
  if(b.partyHp.every(x=>x<=0)){const adventure=s.adventure&&(!s.map||s.map==='journey');addLog(s,adventure?'용병단 재정비 · 현재 라운드 재도전':'용병단 재정비 · 한 라운드 뒤에서 재도전');if(['relic','abyss'].includes(s.map)){s.dungeonWave=1;s.dungeonFailures=(s.dungeonFailures||0)+1;}else if(adventure)World.fail(s);else s.stage=Math.max(1,s.stage-1);spawn(s);return;}
 }
}
function updateCurses(b,time){
 // The old aggregate has already lost this tick before its one-time conversion.
 // Keep each strength's expiry separate: a weaker refresh cannot extend a
 // stronger curse, even when both casts came from the same hero and skill.
 if(!b.curseEffects){b.curseEffects={};if(b.curseTicks>0&&b.cursePower>0)b.curseEffects.legacy={power:b.cursePower,until:time+b.curseTicks};}
 for(const [source,effect]of Object.entries(b.curseEffects))if(effect.until<=time)delete b.curseEffects[source];
 const active=Object.values(b.curseEffects);b.cursePower=active.reduce((n,e)=>Math.max(n,e.power),0);b.curseTicks=active.reduce((n,e)=>Math.max(n,e.until-time),0);
}
// This scripted encounter uses the normal battle/packet format, but owns only
// temporary HP. It never calls loot, XP, passive, shield or world progression.
function createProfessorBattle(hero,runId){
 if(!hero?.uuid||!['warrior','priest','knight'].includes(hero.job)||typeof runId!=='string'||!runId)throw Error('모의전 참가 기록을 확인하세요.');
 const hp=stats(hero).hp;if(!Number.isFinite(hp)||hp<=0)throw Error('모의전 캐릭터 능력치를 확인하세요.');
 return {mode:'professor_tutorial',runId,heroId:hero.id,heroUuid:hero.uuid,phase:0,hp:100,max:100,name:'정준권 교수',boss:false,enemies:[{id:'professor_jeong',key:'professor_jeong',kind:'tutorial_professor',name:'정준권 교수',hp:100,max:100,boss:false,wasAlive:true,threat:1}],partyHp:[hp],partyShield:[0],second:0,hit:0};
}
function professorBattleStep(battle,hero,phase){
 if(battle?.mode!=='professor_tutorial'||battle.heroId!==hero?.id||battle.heroUuid!==hero?.uuid||![1,2].includes(phase)||battle.phase!==phase-1||battle.enemies?.length!==1||battle.enemies[0].key!=='professor_jeong')throw Error('유효한 모의전 회차를 확인하세요.');
 const enemy=battle.enemies[0],before=battle.partyHp[0],enemyBefore=enemy.hp;
 if(!Number.isFinite(before)||before<=0||!Number.isFinite(enemyBefore)||enemyBefore<=0)throw Error('비정상 전투 결과가 확인되었습니다. 모의전을 다시 시작해 주세요.');
 let damage=0,incoming=0;const attacks=[];
 if(phase===1){const attack=stats(hero).attack;if(!Number.isFinite(attack)||attack<0)throw Error('모의전 캐릭터 능력치를 확인하세요.');damage=Math.min(Math.max(0,Math.round(attack)),Math.max(0,enemyBefore-1));enemy.hp=enemyBefore-damage;attacks.push({id:hero.id,job:hero.job,damage,swings:1});}
 else{incoming=before;battle.partyHp[0]=0;}
 battle.partyShield[0]=0;battle.hp=enemy.hp;battle.phase=phase;battle.hit=damage;
 const exposed={...enemy,hpBefore:enemyBefore,hpAfterOpening:enemyBefore,hpAfterAttacks:enemy.hp,wasAlive:true};
 return {sequence:phase,professorTutorial:{runId:battle.runId,phase},enemy:{hp:enemy.hp,max:enemy.max,name:'정준권 교수',boss:false,stage:1,map:'professor_tutorial',focusId:enemy.key,enemies:[exposed]},attacks,target:hero.id,retaliation:incoming,absorbed:0,incoming,partyIds:[hero.id],partyHpBefore:[before],partyHpAfterOpening:[before],partyHpAfterAttacks:[before],partyHpAfter:[battle.partyHp[0]],partyShieldBefore:[0],partyShieldAfterOpening:[0],partyShieldAfterAttacks:[0],partyShieldAfter:[0],itemEffects:[],enemyAttackers:phase===2?[{key:enemy.key,kind:enemy.kind,id:enemy.id}]:[],combatTime:phase};
}
function simulate(s,seconds){for(let i=0;i<Math.floor(seconds);i++)tick(s,1);}
function save(s,now=Date.now()){s.lastSaved=now;return JSON.stringify(s);}
function load(raw,now=Date.now()){let s;try{s=JSON.parse(raw);}catch{return fresh();}if(!s||s.version!==version||!Array.isArray(s.heroes))return fresh();let d=fresh();const num=(v,a,b,f)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):f;d.heroes=[];const seen=new Set();for(const h of s.heroes.slice(0,maxRoster)){if(!jobs[h?.job]||!Number.isInteger(h.id)||h.id<1||seen.has(h.id))continue;seen.add(h.id);d.heroes.push({id:h.id,job:h.job,tier:h.job==='grandmaster'?10:Math.floor(num(h.tier,1,9,1)),level:Math.floor(num(h.level,1,300,1)),xp:num(h.xp,0,1e12,0),growth:num(h.growth,0,1e12,growthSeconds[Math.floor(num(h.tier,1,9,1))-1]),cooldown:num(h.cooldown,0,skillDefs[h.job].cooldown,2+h.id%3)});}for(const h of d.heroes){const tier=jobs[h.job]?.startingTier||1,level=jobs[h.job]?.startingLevel||data.upgradeLevels[tier-1]||1;h.tier=Math.max(h.tier,tier);h.level=Math.max(h.level,level);if(h.growth===0&&h.tier>1)h.growth=growthSeconds[h.tier-1];}if(!d.heroes.length)return fresh();for(const [id] of Object.entries(items))d.inventory[id]=Math.floor(num(s.inventory?.[id],0,1e9,0));for(const h of d.heroes){const original=s.heroes.find(o=>o.id===h.id);if(Object.hasOwn(original||{},'statGrowth'))h.statGrowth=JSON.parse(JSON.stringify(original.statGrowth));if(original?.skillRanks){h.skillRanks=SkillTree.ranks({...h,skillRanks:original.skillRanks});h.skillPoints=SkillTree.budget(h);}if(items[original?.equipment]?.job===h.job)h.equipment=original.equipment;}d.party=[...new Set(Array.isArray(s.party)?s.party:[])].filter(id=>seen.has(id)).slice(0,maxParty);if(!d.party.length)d.party=[d.heroes[0].id];d.nextId=Math.max(...d.heroes.map(h=>h.id))+1;for(const k of ['gold','essence','kills'])d[k]=num(s[k],0,1e12,0);d.stage=Math.floor(num(s.stage,1,maxStage,1));d.best=Math.floor(num(s.best,1,maxStage,1));const highest=Math.max(...d.heroes.map(h=>h.tier));const inferred={recruits:Math.max(0,d.heroes.length-3),evolutions:d.heroes.reduce((n,h)=>n+h.tier-1,0),bosses:d.best>=10?1:0,fusions:d.heroes.filter(h=>!baseJobs.includes(h.job)).length,highestTier:highest};for(const k of Object.keys(inferred))d.progress[k]=Math.floor(num(s.progress?.[k],0,1e9,inferred[k]));d.progress.highestTier=Math.max(highest,d.progress.highestTier);d.claimed=Array.isArray(s.claimed)?[...new Set(s.claimed.filter(id=>missions.some(m=>m.id===id)))]:[];d.paused=s.paused===true;d.advance=s.advance!==false;d.speed=[1,5,20].includes(s.speed)?s.speed:1;d.log=Array.isArray(s.log)?s.log.filter(x=>typeof x==='string').slice(0,8):[];d.lastSaved=num(s.lastSaved,0,now,now);const offline=Math.min(cap,Math.floor((now-d.lastSaved)/1000));grow(d,offline);if(offline>=30&&!d.paused){const kills=Math.floor(offline/8);const gold=kills*(12+d.best*5);d.gold+=gold;d.essence+=kills;d.heroes.forEach(h=>gainXp(h,kills*(6+d.best*2)*.4));d.offline={seconds:offline,gold,essence:kills};addLog(d,'부재 중 '+kills+'회 사냥 보상 도착');}d.lastSaved=now;return d;}
function loadWithAdventure(raw,now=Date.now()){
 const state=load(raw,now);let original;try{original=JSON.parse(raw);}catch{return state;}
 if(original?.version===version&&Array.isArray(original.heroes)&&original.adventure?.version===1){state.adventure=original.adventure;state.map=data.maps.some(m=>m.id===original.map)?original.map:'journey';state.hold=original.hold===true;World.ensure(state);}
 return state;
}
const api={maxParty,normalizeParty,items,dropBoss,equip,unequip,chain,fusionStatus,baseJobs,drawCost,maxRoster,growthSeconds,grow,summon,zones,regionPools,bossRoutes,monsters,monsterParty,skill,enhanceSkill,activeSkills,manualSkill,manualLockReason,enemyPower,partyDamage,skillDefs,skillLevels,missions,claimMission,maxStage,zone,jobs,recipes,fresh,title,stats,need,cost,evolve,recruit,toggleParty,recipe,fuse,tick,createProfessorBattle,professorBattleStep,simulate,save,load:loadWithAdventure};if(typeof module!=='undefined')module.exports=api;else root.IdleEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
