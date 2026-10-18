/* Character book and battle share the replacement character art. */
(function(root){
'use strict';
const labels={idle:'대기',special_idle:'특수 대기',walk:'이동',run:'달리기',basic_attack:'기본 공격',attack_variant:'보조 공격',skill_cast:'스킬 시전',special_skill:'필살기',buff:'버프',debuff:'저주',hit:'피격',heavy_hit:'강피격',guard:'방어',down:'쓰러짐',death:'전투불능',victory:'승리',entry:'등장',select:'선택 반응'};
let selected='saint',generation=0;
function render(job){
 const gallery=document.getElementById('saint-gallery'),art=root.SaintsCompleteArt;if(!gallery||!art?.supports(job))return;
 selected=job;const current=++generation,def=root.GameData.jobs[job],variants=art.variants.filter(v=>v.job===job),spells=root.GameData.skills[job].spells;
 gallery.replaceChildren();
 const heading=document.createElement('h2');heading.textContent=def.name;gallery.append(heading);
 const info=document.createElement('p');info.textContent='4~7단 · 8~9단 외형 / 실제 전투와 같은 18종 동작';gallery.append(info);
 for(const variant of variants){
  const section=document.createElement('section'),title=document.createElement('h3');title.textContent=variant.tiers.join('·')+'단';section.append(title);
  const grid=document.createElement('div');grid.className='saint-poses';section.append(grid);
  for(const name of Object.keys(variant.clips)){
   const figure=document.createElement('figure'),canvas=document.createElement('canvas'),caption=document.createElement('figcaption');
   canvas.width=220;canvas.height=220;canvas.setAttribute('aria-label',labels[name]);caption.textContent=labels[name];figure.append(canvas,caption);grid.append(figure);
   const frame=Math.floor(variant.actions[name].length/2);let tries=0;
   const paint=()=>{if(current!==generation)return;const hero={job,tier:variant.tiers[0]};if(!art.ready(hero,name,frame)&&tries++<80){setTimeout(paint,150);return;}art.draw(canvas.getContext('2d'),hero,110,202,170,{state:name,frame});};paint();
  }
  gallery.append(section);
 }
 const headingSkills=document.createElement('h3');headingSkills.textContent='기존 스킬';gallery.append(headingSkills);
 for(const skill of spells){const p=document.createElement('p');p.textContent=skill.name+' · Lv.'+skill.level+' · '+skill.description;gallery.append(p);}
 document.querySelectorAll('[data-saint]').forEach(button=>button.classList.toggle('primary',button.dataset.saint===job));
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-saint]');if(button)render(button.dataset.saint);});
document.addEventListener('DOMContentLoaded',()=>render(selected));
})(globalThis);
