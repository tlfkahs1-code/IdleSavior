(function(root){
'use strict';
const colors={fire:'#ff9558',cold:'#82dcff',lightning:'#c3a1ff',poison:'#a9e976',holy:'#ffe3a0',dark:'#d798ee',arcane:'#8fb9ff',physical:'#efc58a'};
function draw(ctx,event,p,party,active,enemyPositions,clock){if(!event)return;const enemies=event.enemy?.enemies||[];
 const position=key=>enemyPositions[Math.max(0,enemies.findIndex(e=>e.key===key))];
 for(const effect of event.itemEffects||[]){const owner=Math.max(0,active.findIndex(h=>h.id===effect.heroId)),source=party[owner];ctx.save();ctx.strokeStyle=colors[effect.element]||'#9edfb5';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=3;
  const at=CombatFeedback.phase(effect);if(p>=at&&p<Math.min(1,at+.32)){const q=(p-at)/.32;ctx.globalAlpha=1-q;
   if(effect.kind==='chain'){let from=[source[0],source[1]-55];for(const hit of effect.impacts||[]){const target=position(hit.id),to=[target[0],target[1]-45];ctx.beginPath();ctx.moveTo(...from);for(let i=1;i<=6;i++){const t=i/6;ctx.lineTo(from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t+(i%2?9:-9));}ctx.stroke();from=to;}}
   else if(['wave','freeze','dot'].includes(effect.kind)){for(const key of effect.targets||effect.impacts?.map(h=>h.id)||[]){const[x,y]=position(key);ctx.beginPath();ctx.ellipse(x,y-40,12+q*42,15+q*48,0,0,Math.PI*2);ctx.stroke();if(effect.kind==='freeze'){ctx.strokeRect(x-24,y-80,48,72);ctx.font='12px sans-serif';ctx.fillText('빙결',x-14,y-90);}}}
   else if(['heal','barrier','block','evade'].includes(effect.kind)&&effect.name!=='재생'){ctx.beginPath();ctx.ellipse(source[0],source[1]-46,28,48,0,0,Math.PI*2);ctx.stroke();}
  }ctx.restore();
 }
 if(p>=.72&&p<1&&event.loot?.length){const q=(p-.72)/.28,gear=event.loot.filter(i=>i.id).slice(0,4);ctx.save();ctx.textAlign='center';for(let i=0;i<gear.length;i++){const item=gear[i],x=550+i*28-(400+i*28)*q,y=330-170*Math.sin(q*Math.PI);ctx.globalAlpha=1-q*.4;ctx.fillStyle=item.rarity==='unique'?'#ffa353':item.rarity==='rare'?'#ffdc63':item.rarity==='magic'?'#80b8ff':'#d9e5d3';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();if(item.rarity==='unique'){ctx.font='bold 16px sans-serif';ctx.fillText('유니크 발견 · '+item.name,380,86);}}ctx.restore();}
}
root.ItemFX={draw};
})(globalThis);
