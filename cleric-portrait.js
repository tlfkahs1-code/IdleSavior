/* UI portraits use the same supplied cleric sheet as Phaser. Battle drawing stays in Phaser. */
(function(root){
const images={},key=t=>t<=4?'basic':t<=7?'mid':'high';let revision=0;
if(typeof Image!=='undefined')for(const [band,folder] of Object.entries({basic:'tier_1_4',mid:'tier_5_7',high:'tier_8_9'})){const im=new Image();im.onload=()=>{images[band]=im;revision++;};im.src='incoming/cleric_game_pack_v2/'+folder+'/atlas.png';}
root.ClericPortrait={ready:t=>!!images[key(t)],get revision(){return revision;},draw(ctx,h,x,y,size){const band=key(h.tier),def=root.PhaserBattleAssets?.heroes['priest:'+band]?.actions.idle[0],im=images[band];if(!im||!def)return;const [left,top,right,bottom]=def.sourceCrop,scale=def.sourceScale*size/100;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(im,left,top,right-left,bottom-top,x-(def.sourceAnchor[0]-left)*scale,y-(def.sourceAnchor[1]-top)*scale,(right-left)*scale,(bottom-top)*scale);ctx.restore();}};
})(globalThis);
