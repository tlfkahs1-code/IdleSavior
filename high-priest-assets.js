(function(root){
'use strict';
const A=root.PhaserBattleAssets,config=root.HighPriestAnimationConfig;if(!A||!config)return;
for(const sheet of root.HighPriestAtlasMap.atlases)A.atlases.push({texture:'high-priest-'+sheet.tag,png:sheet.png,atlas:sheet.atlas});
const actions={};for(const [name,clip]of Object.entries(config.animations))actions[name]=clip.frames.map(f=>({texture:'high-priest-'+root.HighPriestAtlasMap.routes[f.image.split('/').pop()],frame:f.image.split('/').pop(),duration:f.duration_ms,origin:[.5,.84375],scale:.30}));
A.heroes['high-priest']={texture:'high-priest',actions};const prior=A.heroKey;A.heroKey=h=>h.job==='high_priest'?'high-priest':prior(h);
const portrait=new Image();portrait.src='assets/high-priest/compatible/A_movement_0.png';
root.HighPriestPortrait={get revision(){return portrait.complete&&portrait.naturalWidth>0?1:0;},ready:()=>portrait.complete&&portrait.naturalWidth>0,draw(ctx,h,x,y,height){const scale=height/291;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(portrait,0,0,512,512,x-256*scale,y-432*scale,512*scale,512*scale);ctx.restore();}};
})(globalThis);
