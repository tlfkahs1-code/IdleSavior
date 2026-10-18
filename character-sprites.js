(function(root){
'use strict';
const E=root.IdleEngine;
function sprite(ctx,h,x,y,s=3,bob=0,pose={}){const j=E.jobs[h.job];if(root.SaintsCompleteArt?.supports(h)){root.SaintsCompleteArt.draw(ctx,h,x,y,s*34,pose);return;}if(root.RecentCharacterPack?.portrait(ctx,h,x,y,s*34))return;if(['paladin','shaman'].includes(h.job)&&root.RPGPortrait?.ready(h.job)){root.RPGPortrait.draw(ctx,h,x,y,s*34);return;}if(h.job==='high_priest'&&root.HighPriestPortrait?.ready()){root.HighPriestPortrait.draw(ctx,h,x,y,s*34);return;}if(h.job==='grandmaster'&&typeof DragonKnightArt!=='undefined'&&DragonKnightArt.ready()){DragonKnightArt.draw(ctx,h,x,y,s*42);return;}if(h.job==='knight'&&typeof KnightArt!=='undefined'&&KnightArt.ready(h.tier)){KnightArt.draw(ctx,h,x,y,s*42);return;}if(h.job==='priest'&&typeof ClericPortrait!=='undefined'&&ClericPortrait.ready(h.tier)){ClericPortrait.draw(ctx,h,x,y,s*34);return;}if(h.job==='fallen'&&h.tier>=8&&root.FallenRightPortrait?.ready()){root.FallenRightPortrait.draw(ctx,h,x,y,s*34);return;}if(h.job==='fallen'&&FallenTierArt.ready(h.tier)){FallenTierArt.draw(ctx,h,x,y,s*34,{state:'idle',frame:0});return;}if(h.job==='warrior'&&FighterArt.ready(h.tier)){FighterArt.draw(ctx,h,x,y,s*40,0,bob);return;}if(h.job==='saint'){if(h.tier>=4&&SaintAnimation.ready()){SaintAnimation.draw(ctx,x,y,s*34,{state:'idle',frame:0});return;}if(SaintTierArt.ready(h.tier)){SaintTierArt.draw(ctx,h,x,y,s*34,0,bob,0,null,0,false);return;}}if(h.job==='mage'&&MageAnimation.ready(h.tier)){MageAnimation.draw(ctx,h,x,y,s*27.88,{state:'idle',frame:0});return;}if(ClassArt.has(h.job)){ClassArt.draw(ctx,h,x,y,s,bob);return;}if(SaintArt.has(h.job)&&SaintArt.ready(h.job)){SaintArt.draw(ctx,h.job,x,y,s*44,0,bob);return;}
 if(h.job==='spellblade'&&SpellbladeArt.ready){SpellbladeArt.draw(ctx,x,y,s*44,0,bob);return;}
 if(h.job==='archer'&&ArcherArt.ready){ArcherArt.draw(ctx,x,y,s*44,0,bob);return;}
 if(h.job==='mage'&&MageArt.ready){MageArt.draw(ctx,x,y,s*44,0,bob);return;}
 ctx.save();ctx.translate(Math.round(x),Math.round(y-2*s+bob));ctx.scale(s,s);const p=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
 if(h.tier>=6){p(j.color+'44',-13,-2,26,2);p('#fff0c1',-12,-19,1,1);p('#fff0c1',10,-29,1,1);}
 if(h.tier===9){p(j.color,-15,-23,5,14);p('#c4e5e4',-12,-27,3,12);p(j.color,10,-23,5,14);p('#c4e5e4',9,-27,3,12);}
 const stride=pose.moving?Math.sin((pose.time||0)/68)*2.2:0;
 p('#26313b',-5-stride,-9,4,11-Math.max(0,stride*.7));p('#26313b',2+stride,-9,4,11-Math.max(0,-stride*.7));p('#bcc8c4',-6-stride,-Math.max(0,stride*.7),5,2);p('#bcc8c4',2+stride,-Math.max(0,-stride*.7),5,2);
 p('#17292e',-9,-22,18,14);p(j.color,-6,-23,12,14);p('#e6ede3',-5,-23,3,11);p('#56667a',3,-22,3,13);p('#d6b57b',-7,-11,14,2);
 p('#d9b69a',-5,-34,10,11);p('#f1d7b7',-4,-33,6,7);p('#3b3439',-6,-36,12,4);p('#3b3439',-6,-33,3,7);p('#27323a',2,-29,2,2);
 if(h.tier>=3){p('#c8d9d8',-6,-36,12,4);p('#718d99',-7,-33,3,7);p('#d5bd80',-1,-39,2,4);}
 p('#d9b69a',8,-20,3,5);p('#d9b69a',-11,-20,3,5);
 if(['mage','priest','oracle'].includes(h.job)){p('#826443',11,-30,2,31);p(j.color,9,-35,6,6);p('#fff3d0',10,-34,2,2);}else if(['archer','arcane','assassin'].includes(h.job)){p('#c8a76e',13,-28,2,24);p('#c8a76e',10,-30,3,3);p('#c8a76e',10,-5,3,3);p('#b0c4ba',10,-27,1,22);}else{ctx.save();ctx.translate(12,-8);if(pose.attack&&pose.progress>=.28&&pose.progress<.62)ctx.rotate(-.6+Math.min(1,(pose.progress-.28)/.20)*1.6);ctx.translate(-12,8);p('#85999e',11,-30,3,23);p('#e4eeeb',11,-30,1,22);p('#d8be7d',9,-9,7,2);p('#79593f',12,-7,2,6);ctx.restore();}
 ctx.restore();}
root.CharacterSprites={draw:sprite};
})(globalThis);
