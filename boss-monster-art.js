/* Visual-only routing for authored monster sheets in existing boss encounters. */
(function(root){
'use strict';
const definitions=root.BossMonsterArtData||{};
const difficultyRank={easy:0,normal:1,nightmare:2,hell:3,corruption:4};
const bossHeights={mutated_slime_king:132,forest_goblin_raider:106,steel_fang_orc:122,frost_troll:140,wraith_lich:128,moonshadow_werewolf:122,black_crystal_arachne:128,jade_scale_lamia:132,stormfeather_harpy:122,black_iron_minotaur:140,ancient_ent:150,amethyst_golem:142,spore_mushroom:116,devourer_mimic:134,deepsea_kraken:154,dawn_wyvern:150,poison_mist_basilisk:132,golden_beetle_king:142,azure_jinn:134,void_wraith:130,primordial_bull:164,abyss_sovereign:168,kaen:146,magye_gunju:158};
for(const [key,height]of Object.entries(bossHeights))if(definitions[key])definitions[key].bossHeight=height;
function contextParts(context){
 const packet=context?.enemy?context:{enemy:context||{},pack:context?.pack||[]};
 const enemy=packet.enemy||{},adventure=enemy.adventure||{};
 return {packet,enemy,adventure,map:enemy.map||packet.map||'journey',region:Number.isFinite(adventure.regionIndex)?adventure.regionIndex:Number(adventure.biome??-1),difficulty:adventure.difficultyId||adventure.difficulty||packet.difficulty||'normal',stage:Number(enemy.stage||packet.stage)||0};
}
function isBossEncounter(context){
 const {enemy,packet,map}=contextParts(context);
 if(enemy.kind==='tutorial_professor'||enemy.key?.startsWith('damageboss-'))return false;
 return !!enemy.boss||!!packet.boss||!!packet.pack?.some(entity=>entity?.boss)||map==='abyss'&&!!packet.pack?.length||map==='relic'&&Number(enemy.dungeonWave||packet.dungeonWave)===6;
}
function keyFor(entity,context){
 const {map,region,difficulty,stage}=contextParts(context),rank=difficultyRank[difficulty]??1,id=entity?.id;
 if(id==='demon_lord')return map==='abyss'?'abyss_sovereign':'magye_gunju';
 if(id==='minotaur')return rank>=3&&entity?.boss?'primordial_bull':'black_iron_minotaur';
 if(id==='demon')return rank>=3&&entity?.boss?'kaen':'azure_jinn';
 if(id==='mech_golem')return rank>=3&&entity?.boss||stage>=1000&&rank>=2?'golden_beetle_king':'devourer_mimic';
 if(id==='lizardman')return region===0?'poison_mist_basilisk':'jade_scale_lamia';
 if(id==='stone_golem'&&map==='relic'&&entity?.boss)return 'devourer_mimic';
 if(id==='dark_mage'&&region===0)return 'azure_jinn';
 const direct={
  green_slime:'mutated_slime_king',mushroom:'spore_mushroom',goblin:'forest_goblin_raider',orc:'steel_fang_orc',
  ogre:'frost_troll',yeti:'frost_troll',dark_mage:'wraith_lich',werewolf:'moonshadow_werewolf',
  cyclops:'black_crystal_arachne',chimera:'poison_mist_basilisk',vampire:'void_wraith',ghost:'void_wraith',
  skeleton:'wraith_lich',bat:'stormfeather_harpy',harpy:'stormfeather_harpy',minotaur:'black_iron_minotaur',
  ent:'ancient_ent',stone_golem:'amethyst_golem',kraken:'deepsea_kraken',phoenix:'dawn_wyvern',red_dragon:'dawn_wyvern',
 };
 return direct[id]||null;
}
function resolve(entity,context){
 if(!entity||entity.kind==='tutorial_professor'||entity.key?.startsWith('damageboss-')||!isBossEncounter(context))return null;
 const key=keyFor(entity,context);return definitions[key]||null;
}
function list(context){
 const packet=context?.enemy?context:{enemy:context||{},pack:context?.pack||[]};
 const seen=new Set(),result=[];
 for(const entity of packet.pack||[]){const def=resolve(entity,packet);if(def&&!seen.has(def.id)){seen.add(def.id);result.push(def);}}
 return result;
}
root.BossMonsterArt={definitions,resolve,list,isBossEncounter};
})(globalThis);
