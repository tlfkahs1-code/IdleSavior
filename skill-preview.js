(function(root){
let elapsed=0,last=performance.now();
function draw(sprite){const now=performance.now();elapsed+=Math.min(100,now-last);last=now;const job=document.getElementById('preview-job').value,p=(elapsed%1900)/1450;
 for(const [id,level,tier] of [['low-skill',1,1],['high-skill',60,9]]){const canvas=document.getElementById(id),ctx=canvas.getContext('2d'),hero={id:1,job,level,tier},sk=IdleEngine.skill(hero),stats=IdleEngine.stats(hero);ctx.clearRect(0,0,760,340);ctx.fillStyle=level===1?'#18272b':'#25263c';ctx.fillRect(0,0,760,340);ctx.fillStyle='#354448';ctx.beginPath();ctx.ellipse(380,280,290,40,0,0,6.29);ctx.fill();
  if(job==='spellblade'&&SpellbladeArt.ready)SpellbladeArt.draw(ctx,250,278,148,SpellbladeArt.pose(p,p<=1,p<=1,false),Math.sin(elapsed/280));else if(job==='mage'&&MageArt.ready)MageArt.draw(ctx,250,278,136,p<.12?0:p<.18?1:p<.45?2:p<.67?3:p<.86?4:0);else if(job==='archer'&&ArcherArt.ready)ArcherArt.draw(ctx,250,278,136,ArcherArt.pose(p,p<=1),Math.sin(elapsed/280));else sprite(ctx,hero,250,278,2.8,Math.sin(elapsed/280));
  ctx.fillStyle='#687c70';ctx.fillRect(509,220,52,58);ctx.fillStyle='#c0cdad';ctx.fillRect(516,218,31,12);ctx.fillStyle='#25383d';ctx.fillRect(520,238,6,6);ctx.fillRect(543,238,6,6);
  const heals=sk.healing?[{id:1,amount:Math.round(stats.attack*sk.healing)}]:[],shields=sk.shield?[{id:1,amount:Math.round(stats.hp*sk.shield)}]:[];
  SkillFX.draw(ctx,{attacks:[{id:1,job,skill:{...sk,heals,shields,damage:Math.round(stats.attack*sk.multiplier)}}],target:1},p,[[250,278]],[hero]);ctx.fillStyle='#e5e8d8';ctx.font='18px Malgun Gothic';ctx.textAlign='center';ctx.fillText('Lv. '+level+' · '+sk.name,380,32);canvas.dataset.previewSkill=sk.name;
 }
}
root.SkillPreview={draw};
})(globalThis);
