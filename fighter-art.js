/* User-provided female fighter sprites. Visual tier ranges do not change progression. */
(function(root){
const images={},loaded={};let revision=0;
function variant(tier){return tier<=4?'fighter':tier<=7?'gladiator':'emperor';}
function pose(p,attacking=false,skill=null,hurt=false,dead=false,time=0,tier=1){
 if(dead)return 33;
 if(hurt)return p<.84?32:34;
 if(!attacking)return Math.floor(time/180)%6;
 if(p<.28)return 6+Math.floor(time/65)%6;
 if(p>=.86)return Math.floor(time/180)%6;
 if(skill){
  const ultimate=tier>=8||(skill.level??0)>=60;
  const seq=ultimate?[24,25,26,28,29]:[18,19,20,21,22,23];
  return seq[Math.min(seq.length-1,Math.floor((p-.28)/.58*seq.length))];
 }
 return p<.44?13:p<.68?15:17;
}
function ready(tier){return loaded[variant(tier)]===36;}
function draw(ctx,h,x,y,size,index=0,bob=0){
 const key=variant(h.tier),def=root.FighterAssets[key].frames[index],img=images[key]?.[index];
 if(!img)return;
 const scale=size/200;
 ctx.save();ctx.imageSmoothingEnabled=false;
 ctx.drawImage(img,x-def.anchor[0]*scale,y-def.anchor[1]*scale+bob,def.width*scale,def.height*scale);
 ctx.restore();
}
if(typeof Image!=='undefined')for(const [key,def]of Object.entries(root.FighterAssets)){
 images[key]=[];loaded[key]=0;
 def.frames.forEach((frame,i)=>{const img=new Image();img.onload=()=>{images[key][i]=img;loaded[key]++;revision++;};img.src=frame.file;});
}
const api={variant,pose,draw,ready,get revision(){return revision;}};
root.FighterArt=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
