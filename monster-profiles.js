/* Species identity. Goblin is the 1x reference; trial tuning lives in one place.
 * Visual profiles never change hit timing. Server weights apply only to ordinary
 * hunting; isolated boss attempts and existing dungeon rules keep their contracts. */
(function(root){
'use strict';
const neutral=Object.freeze({size:1,hp:1,damage:1,xp:1,lift:0});
// id, silhouette size, HP, damage, experience, height above the ground (world px)
const rows=[
 ['green_slime',.85,.80,.85,.80,0],['mushroom',.90,.85,.90,.85,0],
 ['bat',.85,.80,.85,.85,30],['goblin',1,1,1,1,0],['skeleton',1,1,1,1,0],
 ['orc',1.10,1.12,1.08,1.15,0],['stone_golem',1.30,1.35,1.12,1.40,0],
 ['ghost',1,1,1.05,1.05,26],['lizardman',1.08,1.10,1.08,1.12,0],
 ['werewolf',1.12,1.15,1.12,1.20,0],['minotaur',1.30,1.35,1.18,1.45,0],
 ['ogre',1.35,1.40,1.18,1.50,0],['harpy',1.05,1.05,1.10,1.12,40],
 ['dark_mage',1.05,1.05,1.15,1.20,24],['cyclops',1.40,1.45,1.22,1.60,0],
 ['demon',1.15,1.20,1.18,1.30,34],['vampire',1.10,1.18,1.18,1.30,28],
 ['yeti',1.40,1.45,1.22,1.60,0],['ent',1.40,1.50,1.15,1.60,0],
 ['chimera',1.28,1.35,1.22,1.50,0],['kraken',1.45,1.65,1.25,1.80,0],
 ['phoenix',1.30,1.40,1.25,1.65,48],['mech_golem',1.50,1.70,1.28,1.85,0],
 ['demon_lord',1.40,1.60,1.30,1.80,40],['red_dragon',1.50,1.70,1.30,1.90,54]
];
const profiles=Object.freeze(Object.fromEntries(rows.map(([id,size,hp,damage,xp,lift])=>[id,Object.freeze({size,hp,damage,xp,lift})])));
function get(entity){return entity?.kind==='tutorial_professor'?neutral:profiles[typeof entity==='string'?entity:entity?.id]||neutral;}
function size(entity){const p=get(entity);return entity?.boss?Math.min(1.30,p.size):p.size;}
function elevation(entity,time=0,index=0,death=0){const p=get(entity);return p.lift?Math.max(0,(p.lift+Math.sin(time/420+index*1.7)*3)*(1-Math.max(0,Math.min(1,death)))):0;}
// Encounter XP was already a single budget. Average the species shares so that
// five goblins still award 1x, rather than accidentally multiplying XP by five.
// Old saved encounters have no weights and finish at the original 1x rate.
function experience(enemies=[]){return enemies.length?enemies.reduce((n,e)=>n+(Number.isFinite(e.experienceWeight)&&e.experienceWeight>0?e.experienceWeight:1),0)/enemies.length:1;}
const api={version:1,trialTuning:true,neutral,profiles,get,size,elevation,experience};
root.MonsterProfiles=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
