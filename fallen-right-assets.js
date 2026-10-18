/* User-selected right-facing GIF replaces high-tier artwork only. */
(function(root){
 'use strict';const A=root.PhaserBattleAssets;if(!A)return;
 A.atlases.push({texture:'fallen-right-v1',png:'assets/fallen-right/atlas.png',atlas:'assets/fallen-right/atlas.json'});
 const f=n=>({texture:'fallen-right-v1',frame:String(n),duration:130,origin:[.5,.84375],scale:.3723,authoredFlip:false,sourceFacing:'right'});
 const sequence=ns=>ns.map(f),actions={idle:sequence([0]),walk:sequence([0]),run:sequence([0]),attack:sequence([0,1,2,3,4,5,6,7]),cast:sequence([0,1,2,6,7]),skill:sequence([0,1,2,6,7]),ultimate:sequence([0,1,2,3,4,5,6,7]),hurt:sequence([0]),death:sequence([0])};
 A.heroes['fallen:high']={texture:'fallen-right-v1',actions};
 const im=new Image();im.src='assets/fallen-right/frame-0.png';
 root.FallenRightPortrait={get revision(){return im.complete&&im.naturalWidth?1:0;},ready:()=>im.complete&&im.naturalWidth>0,draw(ctx,h,x,y,height){const scale=height/376;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(im,x-256*scale,y-432*scale,512*scale,512*scale);ctx.restore();}};
})(globalThis);
