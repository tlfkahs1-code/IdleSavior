/* Trial growth tuning; balanceVersion changes only for an approved migration. */
(function(root){
'use strict';
const version=1,balanceVersion=1,keys=['str','dex','int','vit','wis'];
const labels={str:'힘',dex:'민첩',int:'지능',vit:'체력',wis:'정신'};
const rates={physical:.001,elemental:.001,hp:.0015,wis:.0015,speed:.05,critical:.02};
const barrier=typeof module!=='undefined'?require('./barrier-mage-balance.js'):root.BarrierMageBalance;
const weights={barrier_mage:[...(barrier?.weights||[0,5,30,30,35])],warrior:[55,15,0,30,0],knight:[20,5,20,45,10],priest:[10,0,0,25,65],mage:[0,10,65,25,0],saint:[0,5,25,25,45],high_priest:[0,5,25,25,45],priest_sd:[0,5,25,25,45],raphael:[0,5,25,25,45],fallen:[0,10,55,20,15],shaman:[0,10,55,20,15],paladin:[10,5,30,35,20],sword_saint:[50,15,0,25,10],grandmaster:[20,10,40,20,10]};
const steps=[1,1.05,1.05,1.10,1.05,1.05,1.05,1.15,1.15];

const config={version,balanceVersion,keys,labels,rates,weights,steps,trial:true};
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}freeze(config);
if(typeof module!=='undefined'&&module.exports)module.exports=config;else root.StatGrowthConfig=config;
})(typeof globalThis!=='undefined'?globalThis:this);
