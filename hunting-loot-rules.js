(function(root){
'use strict';
// Random hunting equipment is ten times rarer. Explicit challenge rewards are separate.
const equipmentScale=.1, legacyChanceCap=.85;
function chance(map,bonus=0,kind='normal'){
 const loot=Math.max(0,Number(map?.loot)||0),find=Math.max(0,Number(bonus)||0);
 const multiplier=kind==='boss'?1.8:kind==='elite'?1.3:1;
 return Math.min(legacyChanceCap,loot*(1+find)*multiplier)*equipmentScale;
}
function partyFind(state){
 const party=(state.party||[]).map(id=>(state.heroes||[]).find(h=>h.id===id)).filter(Boolean);
 return party.reduce((n,h)=>n+Math.max(0,Number(h.bonuses?.find)||0)+Math.min(200,Math.max(0,Number(h.itemEffects?.stats?.magic_item_find)||0))/100,0)/Math.max(1,party.length);
}
const api={equipmentScale,chance,partyFind};
if(typeof module!=='undefined')module.exports=api;else root.HuntingLootRules=api;
})(typeof globalThis!=='undefined'?globalThis:this);
