/* One continuous world surface for scenery, feet, shadows and travel. */
(function(root){
'use strict';
const width=760,height=430,chunkWidth=768,cache=new Map();
const palettes=[
 {sky:['#b4c7b0','#d5dac0'],far:'#8daba0',hill:'#688b7c',ground:['#65805a','#394c3d'],road:'#ae9472',edge:'#746f50',grain:'#8f7a5d',light:'#c6ae87',leaves:['#315442','#446c4c','#608256','#82965d'],trunk:'#625348',grass:'#819366',accent:'#d4bb79'},
 {sky:['#b1bbc3','#d3cdc0'],far:'#889ba2',hill:'#617e79',ground:['#6c7970','#3c5049'],road:'#9c9a88',edge:'#676f64',grain:'#777f72',light:'#b6b3a0',leaves:['#354e48','#4b6652','#677865','#879178'],trunk:'#615951',grass:'#8b9980',accent:'#c4bd9d'},
 {sky:['#a9c5d5','#dce3db'],far:'#91aeb9',hill:'#6e97a8',ground:['#c4d5d0','#839b9f'],road:'#b2c3c0',edge:'#8ca6ab',grain:'#94aaab',light:'#d7e2dd',leaves:['#405d64','#557780','#7b9698','#bfd2c9'],trunk:'#646f73',grass:'#dde8df',accent:'#dfeae6'},
 {sky:['#b08f87','#ceb7a1'],far:'#8b7776',hill:'#635e60',ground:['#786c60','#3f4442'],road:'#9c8471',edge:'#625a53',grain:'#806b5e',light:'#b9a28a',leaves:['#474a40','#5e6550','#78785b','#999373'],trunk:'#5b5049',grass:'#938465',accent:'#e9aa71'},
 {sky:['#b7b7cf','#e2d7cc'],far:'#9e9cac',hill:'#818b90',ground:['#7d877c','#435c59'],road:'#b4aca1',edge:'#747e76',grain:'#969889',light:'#d0c9b6',leaves:['#405f59','#587b6a','#7c987b','#a9b993'],trunk:'#6e6260',grass:'#b5b397',accent:'#d7c3e6'},
 {sky:['#abc9cc','#dad7bc'],far:'#8caeb4',hill:'#698e97',ground:['#96a487','#567b6c'],road:'#c0b494',edge:'#8b9d80',grain:'#a5a185',light:'#d8cfb3',leaves:['#365f52','#4e7960','#76a07a','#a0b18a'],trunk:'#6f6657',grass:'#b6b99a',accent:'#e0d6b2'}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function center(worldX){return 316+Math.sin(worldX/370)*9+Math.sin(worldX/143)*3;}
function ground(x,lane=0,camera=0){return center(x+camera)+lane;}
function canvas(w,h){const c=typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(w,h);c.width=w;c.height=h;return c;}
function polygon(ctx,points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
function tree(ctx,x,y,size,p,seed){
 const h=(114+hash(seed+2)*38)*size,w=46*size;ctx.fillStyle='#203d353b';ctx.beginPath();ctx.ellipse(x+12*size,y+4,w*.87,7*size,0,0,Math.PI*2);ctx.fill();
 polygon(ctx,[[x-8*size,y],[x-4*size,y-h*.72],[x+3*size,y-h*.74],[x+7*size,y],[x+15*size,y+3],[x-14*size,y+3]],p.trunk);
 ctx.fillStyle='#ad93763b';ctx.fillRect(x-3*size,y-h*.65,3*size,h*.61);polygon(ctx,[[x-4*size,y-h*.42],[x-26*size,y-h*.66],[x-22*size,y-h*.69],[x+3*size,y-h*.48]],p.trunk);
 function crown(cx,cy,rx,ry,color,n){const points=[];for(let k=0;k<16;k++){const angle=k*Math.PI/8,r=.9+hash(seed+n+k)*.14;points.push([Math.round(cx+Math.cos(angle)*rx*r),Math.round(cy+Math.sin(angle)*ry*r)]);}polygon(ctx,points,color);}
 crown(x,y-h*.66,w*1.13,h*.33,p.leaves[0],23);
 const lobes=[[-.62,.01,.55,.67],[.01,-.54,.69,.75],[.65,-.06,.61,.65],[-.22,.22,.72,.64],[.42,.27,.55,.51]];
 lobes.forEach(([dx,dy,rx,ry],i)=>crown(x+dx*w,y-h*.70+dy*w,w*rx,w*ry,p.leaves[i<3?1:2],i*11));
 for(let n=0;n<72;n++){const angle=hash(seed*3+n)*Math.PI*2,r=Math.sqrt(hash(seed+n*3)),xx=x+Math.cos(angle)*w*r,yy=y-h*.72+Math.sin(angle)*w*.78*r;ctx.fillStyle=p.leaves[hash(n+seed)>.65?3:2];ctx.fillRect(Math.round(xx/2)*2,Math.round(yy/2)*2,3+hash(n+21)*4,2+hash(n+43)*2);}
 ctx.fillStyle='#1c342d25';ctx.fillRect(x-4*size,y-5*size,10*size,5*size);
}
function stone(ctx,x,y,size,p){polygon(ctx,[[x-size,y],[x-size*.65,y-size*.6],[x+size*.35,y-size*.78],[x+size,y-size*.18],[x+size*.8,y+size*.25],[x-size*.7,y+size*.3]],p.grain);polygon(ctx,[[x-size*.65,y-size*.6],[x+size*.35,y-size*.78],[x+size*.73,y-size*.3],[x-size*.22,y-size*.24]],p.light);}
function terrain(region,index){const key=region+':'+index;if(cache.has(key))return cache.get(key);const p=palettes[region],c=canvas(chunkWidth,height),ctx=c.getContext('2d'),start=index*chunkWidth;
 const fill=ctx.createLinearGradient(0,180,0,height);fill.addColorStop(0,p.ground[0]);fill.addColorStop(1,p.ground[1]);ctx.fillStyle=fill;ctx.fillRect(0,180,chunkWidth,height-180);
 function strip(extra,color){const points=[];for(let x=0;x<=chunkWidth;x+=16)points.push([x,center(start+x)-70-extra]);for(let x=chunkWidth;x>=0;x-=16)points.push([x,center(start+x)+70+extra]);polygon(ctx,points,color);}
 strip(9,p.edge);strip(3,p.grain);strip(0,p.road);
 const first=Math.floor(start/19)-1,last=Math.ceil((start+chunkWidth)/19)+1;
 for(let i=first;i<=last;i++){const wx=i*19,x=wx-start,y=center(wx);for(let j=0;j<8;j++){const seed=i*13+j*23,px=x+hash(seed)*16,py=y+(hash(seed+5)*2-1)*63;ctx.fillStyle=j%2?p.grain:p.light;ctx.globalAlpha=.18+hash(seed+8)*.19;ctx.fillRect(Math.round(px),Math.round(py),2+hash(seed+11)*6,1+hash(seed+13)*2);}ctx.globalAlpha=1;if(hash(i+121)>.80)stone(ctx,x+hash(i+83)*16,y+(hash(i+77)*2-1)*52,3+hash(i+24)*5,p);
  for(const side of [-1,1]){const yy=y+side*(75+hash(i+side*3)*34),xx=x+hash(i+17)*13;ctx.fillStyle=p.grass;for(let n=0;n<3;n++)ctx.fillRect(xx+n*3,yy-3-hash(i+n)*5,2,5+hash(i+n)*5);if(hash(i+25)> .66)stone(ctx,xx+8,yy+2,3+hash(i+31)*4,p);}
 }
 for(let i=Math.floor(start/95)-1;i<=Math.ceil((start+chunkWidth)/95)+1;i++){const wx=i*95+hash(i+7)*24,x=wx-start,y=center(wx)-89-hash(i+12)*19;tree(ctx,x,y,.85+hash(i+16)*.27,p,i);if(region===1&&i%3===0){ctx.fillStyle=p.grain;ctx.fillRect(x+28,y-52,15,54);ctx.fillStyle=p.light;ctx.fillRect(x+25,y-55,21,7);ctx.fillRect(x+28,y-8,15,5);}if(region===3&&i%3===0){polygon(ctx,[[x+27,y],[x+30,y-18],[x+37,y-13],[x+44,y]],p.accent);} }
 cache.set(key,c);if(cache.size>14)cache.delete(cache.keys().next().value);return c;
}
function drawRegion(ctx,region,camera,alpha=1){const p=palettes[region];ctx.save();ctx.globalAlpha*=alpha;const sky=ctx.createLinearGradient(0,0,0,220);sky.addColorStop(0,p.sky[0]);sky.addColorStop(1,p.sky[1]);ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
 for(let layer=0;layer<2;layer++){const offset=camera*(layer?.22:.1),spacing=170,base=145+layer*45;ctx.fillStyle=layer?p.hill:p.far;ctx.beginPath();ctx.moveTo(-30,230);const first=Math.floor(offset/spacing)-1;ctx.lineTo(first*spacing-offset,base);for(let i=first;i<=Math.ceil((offset+width)/spacing)+1;i++){const x=i*spacing-offset;ctx.bezierCurveTo(x+spacing*.28,base-45-hash(i+3)*25,x+spacing*.69,base-45-hash(i+9)*25,x+spacing,base);}ctx.lineTo(width+30,230);ctx.closePath();ctx.fill();}
 for(let i=Math.floor(camera*.35/63)-1;i<=Math.ceil((camera*.35+width)/63)+1;i++){const x=i*63-camera*.35;tree(ctx,x,205+hash(i+47)*10,.46+hash(i+27)*.15,{...p,leaves:[p.hill,p.hill,p.hill,p.far],trunk:p.hill},i+31);}
 const first=Math.floor(camera/chunkWidth);for(let i=first;i<=first+1;i++)ctx.drawImage(terrain(region,i),i*chunkWidth-camera,0);
 ctx.restore();
}
function background(ctx,j={}){const region=clamp(j.region||0,0,5),previous=clamp(j.previousRegion??region,0,5),camera=j.camera||0;drawRegion(ctx,previous,camera);if(region!==previous)drawRegion(ctx,region,camera,clamp(j.progress??1,0,1));return true;}
function foreground(ctx,j={}){const p=palettes[clamp(j.region||0,0,5)];ctx.save();ctx.fillStyle=p.ground[1];for(let i=0;i<22;i++){const x=i*37-(j.camera||0)%37,y=421+hash(i+73)*8;ctx.fillRect(x,y,22,12);ctx.fillStyle=p.grass;ctx.fillRect(x+8,y-4,2,8);ctx.fillStyle=p.ground[1];}const shade=ctx.createLinearGradient(0,0,0,height);shade.addColorStop(0,'#263e3912');shade.addColorStop(.65,'#263e3900');shade.addColorStop(1,'#1c302c24');ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);ctx.restore();}
function shadow(ctx,x,y,size=21,opacity=.25){ctx.save();ctx.fillStyle='rgba(29,42,34,'+opacity+')';ctx.beginPath();ctx.ellipse(x+3,y+2,size,size*.25,0,0,Math.PI*2);ctx.fill();ctx.restore();}
// The native scene shares restrained environmental light with the painting and
// actors. Source art, terrain coordinates and authoritative combat stay intact.
const fieldTreatments=Object.freeze([
 {id:'woodland',tint:0xf2f2e6,haze:0x9eafa0,hazeAlpha:.045,floor:0x20372f,floorAlpha:.075},
 {id:'ruins',tint:0xe4e3dd,haze:0x939a91,hazeAlpha:.10,floor:0x2b3532,floorAlpha:.14},
 {id:'frost',tint:0xe3edf0,haze:0xa3bdc6,hazeAlpha:.09,floor:0x334a50,floorAlpha:.12},
 {id:'wastes',tint:0xece0d4,haze:0xa79483,hazeAlpha:.10,floor:0x3c3029,floorAlpha:.13},
 {id:'twilight',tint:0xe5e0ec,haze:0x9693ac,hazeAlpha:.10,floor:0x2e2c40,floorAlpha:.13},
 {id:'coast',tint:0xe0ece6,haze:0x84a6a2,hazeAlpha:.10,floor:0x233c39,floorAlpha:.13}
].map(Object.freeze));
const abyssTreatment=Object.freeze({id:'abyss',tint:0xdad9e7,haze:0x777b91,hazeAlpha:.08,floor:0x252332,floorAlpha:.14});
function fieldTreatment(journey={}){
 if(journey.map==='abyss')return abyssTreatment;
 const region=Number.isFinite(journey.region)?clamp(Math.floor(journey.region),0,fieldTreatments.length-1):0;
 return fieldTreatments[journey.map==='relic'?0:region];
}
function blend(a,b,t){let out=0;for(const shift of [16,8,0])out|=Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;return out;}
const actorGrades=new Map();
// Display-only light shared by the painting and every native sprite. The lower
// vertices receive the ground bounce; source pixels, origins and stats stay intact.
function actorTreatment(journey={},hero=true,tint=null){
 const field=fieldTreatment(journey),base=hero?0xffffff:Number.isInteger(tint)?tint:0xf1eee4,key=field.id+':'+hero+':'+base;
 if(actorGrades.has(key))return actorGrades.get(key);
 const neutral=blend(base,field.tint,.22),warm=field.id==='abyss'?0xe2e2fa:0xfff2d7;
 const profile=Object.freeze({id:field.id,topLeft:blend(neutral,0xe3ebdd,.16),topRight:blend(neutral,warm,.28),bottomLeft:blend(neutral,field.floor,.12),bottomRight:blend(neutral,field.floor,.065),shadow:field.floor});
 actorGrades.set(key,profile);if(actorGrades.size>128)actorGrades.delete(actorGrades.keys().next().value);return profile;
}
function stageComposition(journey={}){
 const camera=Number.isFinite(journey.camera)?journey.camera:0;
 // Continuous, bounded parallax avoids the old modulo reset between encounters.
 return Object.freeze({zoom:1.045,centerX:380,centerY:209.6,parallax:Math.sin(camera/1900)*9,frontDepth:700,airDepth:680,motes:14});
}
const api={background,foreground,shadow,ground,center,palettes,width,height,fieldTreatment,actorTreatment,stageComposition};root.BattleWorld=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
