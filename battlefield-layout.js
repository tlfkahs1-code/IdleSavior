/* Presentation only. The imported paintings never define progression or combat. */
(function(root){
'use strict';
const names=['01_verdant_ruins','02_glacial_falls','03_ember_caldera','04_celestial_sanctum','05_abyssal_palace','06_sun_dune_observatory','07_amethyst_hollow','08_moonlotus_realm','09_clockwork_metropolis','10_astral_garden'];
const catalog=Object.freeze(names.map(id=>Object.freeze({id,key:'battlefield-'+id,url:'assets/battlefields/worlds-v1/'+id+'.webp',width:1600,height:800})));
// Existing region IDs and unlocks stay intact. Unassigned artwork is retained
// without manufacturing seven new regions or changing the player's progress.
const routes=Object.freeze({forest:0,graveyard:5,frost:1,relic:3,abyss:4});
function resolve(journey={}){
 const map=journey.map||'journey';if(map==='relic'||map==='abyss')return catalog[routes[map]];
 if(!['journey','boss'].includes(map))return null;
 const region=journey.adventure?.regionId||['forest','graveyard','frost'][journey.region||0];return catalog[routes[region]??0];
}
const active=Object.freeze([...new Set(Object.values(routes))].map(i=>catalog[i]));
// Foot pivots in the existing 760x430 world, viewed through the 0.72 camera.
// Both teams share the center of the full field. The toggleable management
// panel is an overlay, not a reserved strip that moves the actors sideways.
// Preserve the five distinct ground lanes and the authoritative 2+3 order.
const party=Object.freeze([[340,-90],[395,-6],[175,-124],[255,-56],[181,9]].map(Object.freeze));
// Two forward opponents and three rear opponents face the front two heroes.
const enemies=Object.freeze([[510,-86],[510,-12],[592,-114],[592,-48],[592,18]].map(Object.freeze));
const boss=Object.freeze([550,-28]);
const presentation=Object.freeze({heroScale:.57,monsterScale:.40,monsterHeight:58,bossHeight:140,bossScale:.85,effectScale:.60});
function ground(x,lane=0,camera=0){return 330+lane;}
// The compact HUD exposes the canvas edges previously hidden by the footer.
// Cover that full area without stretching the supplied 2:1 painting.
function fit(width=1600,height=800,zoom=1){const scale=Math.max(760/width,430/height);return {scale:scale/zoom,x:380,y:215,width:width*scale,height:height*scale};}
// Read-only diagnostic contract: actual poses, not screenshots of a mock game.
function screenPoint(x,y,framing={zoom:.72,panX:0}){return {x:380+(x+(framing.panX||0)-380)*framing.zoom,y:215+(y-215)*framing.zoom};}
const api={catalog,active,routes,resolve,party,enemies,boss,presentation,ground,fit,screenPoint,meleeTravel:320};root.BattlefieldLayout=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
