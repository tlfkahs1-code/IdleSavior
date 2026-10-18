(function(root){
function has(job){return GameData.classLibrary.includes(job)&&!GameData.drawPool.includes(job);}
function draw(ctx,h,x,y,s=3,bob=0){const j=GameData.jobs[h.job],weapon=j.weapon;ctx.save();ctx.translate(Math.round(x),Math.round(y+bob));ctx.scale(s,s);const p=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
p('#0a152780',-11,1,23,3);p('#253045',-7,-10,5,12);p('#253045',2,-10,5,12);p('#b7ad98',-8,0,6,3);p('#b7ad98',2,0,6,3);p('#171b30',-9,-26,18,20);p(j.color,-7,-25,14,15);p('#f4e0af',-4,-25,2,15);p('#6d7484',4,-25,3,14);p('#a68c65',-8,-11,16,3);p('#edd1b0',-6,-37,12,11);p('#ffe6be',-4,-35,8,6);p('#4b383b',-7,-39,14,6);p('#4b383b',-7,-35,3,9);p('#192833',-3,-30,2,2);p('#192833',3,-30,2,2);p('#e7bf9c',-12,-23,4,8);p('#e7bf9c',9,-23,4,8);
if(j.family==='지원'||j.family==='마법'){p(j.color,-10,-43,20,5);p(j.color,-7,-49,14,7);p('#fae8b9',-6,-43,12,2);p(j.color,-10,-9,20,7);}else if(j.family==='근접'){p('#b4c1c6',-12,-26,8,5);p('#b4c1c6',5,-26,8,5);p('#d4c294',-6,-40,12,3);}
switch(weapon){
case 'gun':p('#999aa4',9,-24,15,4);p('#e5c275',10,-20,4,7);p('#5a6374',20,-26,4,8);break;
case 'spear':case 'dragon':p('#9d7b52',13,-42,2,43);p('#b9d7df',10,-49,8,10);p('#fce7a4',12,-51,3,13);if(weapon==='dragon'){p(j.color,-16,-30,6,18);p('#a65b60',-19,-27,3,12);}break;
case 'scythe':p('#95755c',14,-47,2,48);p('#d6dcdf',-1,-47,18,3);p('#d6dcdf',-4,-44,5,10);break;
case 'shield':p('#819fae',-17,-27,10,24);p('#e0d4ac',-15,-25,6,18);p('#617d96',-13,-24,2,17);break;
case 'fist':case 'claw':p(j.color,-15,-25,7,7);p(j.color,10,-25,7,7);if(weapon==='claw'){p('#f9dfb6',12,-28,1,12);p('#f9dfb6',15,-28,1,12);}break;
case 'harp':p('#debd72',11,-31,2,28);p('#debd72',12,-31,10,3);p('#debd72',20,-28,3,23);p('#debd72',12,-6,10,3);for(let n=0;n<3;n++)p('#e7dac3',14+n*2,-28,1,21);break;
case 'bottle':p('#e8e6c9',13,-28,4,6);p(j.color,10,-22,10,15);p('#eefbf3',12,-19,2,7);break;
case 'gear':p('#997347',9,-31,14,16);p('#bfc8d0',12,-28,8,10);p('#74dfe6',14,-25,4,4);break;
case 'rapier':case 'sword':p('#d1e2e7',13,-41,2,31);p('#ddbd7f',10,-11,8,2);break;
case 'bow':p('#c8a76e',13,-32,2,28);p('#c8a76e',10,-34,3,3);p('#c8a76e',10,-7,3,3);p('#b0c4ba',10,-31,1,26);break;
default:p('#9a805b',14,-38,2,38);p(j.color,11,-43,8,7);p('#faf0d8',13,-41,3,3);if(weapon==='skull'){p('#faf0d8',10,-45,9,9);p('#323146',11,-42,2,2);p('#323146',16,-42,2,2);}if(weapon==='horn'){p(j.color,-9,-46,3,10);p(j.color,6,-46,3,10);}break;
}if(h.tier>=3){p('#ffdd8d',-3,-46,6,3);p(j.color,-14,-20,3,20);}ctx.restore();}
root.ClassArt={has,draw};
})(globalThis);
