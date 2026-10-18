(function(root){
const image=new Image();let ready=false,canvas=null;image.onload=()=>{ready=true;canvas=null;};image.src='assets/crystal-islands-v1.webp';
function draw(ctx){if(!ready)return false;if(!canvas){canvas=document.createElement('canvas');canvas.width=760;canvas.height=430;const c=canvas.getContext('2d'),scale=Math.max(760/image.naturalWidth,430/image.naturalHeight),w=image.naturalWidth*scale,h=image.naturalHeight*scale;c.imageSmoothingEnabled=true;c.drawImage(image,(760-w)/2,(430-h)/2,w,h);const shade=c.createLinearGradient(0,0,0,430);shade.addColorStop(0,'#07121d28');shade.addColorStop(.65,'#07121d00');shade.addColorStop(1,'#07121d22');c.fillStyle=shade;c.fillRect(0,0,760,430);}ctx.drawImage(canvas,0,0);return true;}
root.BattleBackground={draw};
})(globalThis);
