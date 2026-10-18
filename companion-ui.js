/* Companion character sheet: reuse artwork, stats and server-backed equipment actions. */
(function(root){
'use strict';
const $=id=>document.getElementById(id),page=$('companions-view'),panel=page?.querySelector('.hero-panel');
if(!panel)return;
const U=root.RPGUI,h=U.h,portrait=$('portrait'),info=$('battle-hero-info');
page.classList.add('companion-page');info.open=true;info.querySelector('summary').hidden=true;
panel.classList.add('companion-layout');
const stage=h('div',{className:'companion-illustration','aria-label':'선택한 동료 일러스트'},
 h('span',{className:'companion-art-caption'},'COMPANION'),portrait,
 h('div',{className:'companion-art-footer'},h('span',{id:'companion-art-name'}),h('small',{id:'companion-deployment'})));
portrait.width=720;portrait.height=880;portrait.setAttribute('role','img');portrait.setAttribute('aria-label','선택한 동료 일러스트');
const identity=h('div',{className:'companion-identity'},h('div',{className:'companion-rank'},$('hero-tier'),$('hero-level')),$('hero-name'),$('hero-role'));
const experience=h('div',{className:'companion-experience'},$('hero-xp'),$('xp-bar').parentElement);
const secondary=$('hero-secondary'),stats=panel.querySelector('.hero-stats');
const tabs=h('div',{className:'companion-tabs',role:'tablist','aria-label':'동료 상세 정보'});
const panels=h('div',{className:'companion-tab-panels'}),tabButtons={},tabPanels={};
for(const [id,label] of [['equipment','장비'],['skills','스킬'],['growth','성장']]){
 const button=h('button',{type:'button',role:'tab',id:'companion-tab-'+id,'aria-controls':'companion-panel-'+id,'aria-selected':String(id==='equipment'),tabindex:id==='equipment'?0:-1,'data-companion-tab':id},label);
 const content=h('section',{role:'tabpanel',id:'companion-panel-'+id,'aria-labelledby':button.id,hidden:id!=='equipment',tabindex:0});
 tabButtons[id]=button;tabPanels[id]=content;tabs.append(button);panels.append(content);
}
const equipment=h('div',{id:'companion-equipment',className:'companion-equipment'});
tabPanels.equipment.append(h('p',{className:'companion-section-hint'},'장비를 눌러 옵션과 강화를 확인하세요'),equipment,$('set-summary'));
tabPanels.skills.append($('hero-skill'));
tabPanels.growth.append(panel.querySelector('.next-evolution'),$('promote'));
const controls=h('div',{id:'companion-actions',className:'companion-actions'},panel.querySelector('.hero-equipment'),$('deploy'));
controls.querySelector('.hero-equipment').textContent='장비 바꾸기';
const sheet=h('div',{className:'companion-sheet'},identity,stats,experience,secondary,tabs,panels,controls);
panel.prepend(stage,sheet);
root.CompanionStats?.init(sheet);
// Old duplicate summaries keep their IDs for the existing render function.
panel.querySelector('.hero-details').hidden=true;panel.querySelector('.eyebrow').hidden=true;
panel.querySelector('.xp-caption').hidden=true;$('hero-illustration').hidden=true;
const roster=page.querySelector('.roster-section');roster.classList.add('companion-roster');
root.CompanionFormation?.init(page,roster);
page.querySelector('h2').textContent='동료';
let gearStamp='',portraitStamp='';
const buffer=document.createElement('canvas');buffer.width=800;buffer.height=900;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function activate(id,focus=false){
 for(const key of Object.keys(tabButtons)){const selected=key===id;tabButtons[key].setAttribute('aria-selected',String(selected));tabButtons[key].tabIndex=selected?0:-1;tabPanels[key].hidden=!selected;}
 if(focus)tabButtons[id].focus();
}
tabs.addEventListener('click',e=>{const id=e.target.closest('button')?.dataset.companionTab;if(id)activate(id);});
tabs.addEventListener('keydown',e=>{const ids=Object.keys(tabButtons),index=ids.indexOf(e.target.dataset.companionTab);if(index<0)return;let next;if(e.key==='ArrowRight')next=(index+1)%ids.length;else if(e.key==='ArrowLeft')next=(index+ids.length-1)%ids.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=ids.length-1;else return;e.preventDefault();activate(ids[next],true);});
function paint(hero,stamp){
 const waiting=root.SaintsCompleteArt?.supports(hero)?!root.SaintsCompleteArt.ready(hero):root.RecentCharacterPack?.owns(hero)?!root.RecentCharacterPack.portraitReady(hero):hero.job==='fallen'&&hero.tier>=8?!root.FallenRightPortrait?.ready():hero.job==='grandmaster'?!root.DragonKnightArt?.ready():hero.job==='high_priest'?!root.HighPriestPortrait?.ready():['paladin','shaman'].includes(hero.job)?!root.RPGPortrait?.ready(hero.job):false;
 const artRevision=JSON.parse(stamp).slice(3);
 const key=JSON.stringify([hero.id,hero.job,hero.tier,artRevision,root.SaintsCompleteArt?.revision,waiting]);if(key===portraitStamp)return;portraitStamp=key;
 const target=portrait.getContext('2d');target.clearRect(0,0,720,880);target.imageSmoothingEnabled=true;target.imageSmoothingQuality='high';
 if(waiting){target.fillStyle='#a7c2cc';target.font='20px "Malgun Gothic", sans-serif';target.textAlign='center';target.fillText('일러스트 불러오는 중…',360,440);portrait.setAttribute('aria-label','일러스트 불러오는 중');return;}
 const ctx=buffer.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,800,900);
 root.CharacterSprites.draw(ctx,hero,400,830,12);
 // Fit the visible artwork, rather than transparent frame padding, into the sheet.
 const pixels=ctx.getImageData(0,0,800,900).data;let left=800,top=900,right=-1,bottom=-1;
 for(let y=0;y<900;y++)for(let x=0;x<800;x++)if(pixels[(y*800+x)*4+3]>12){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 if(right>=left){const width=right-left+1,height=bottom-top+1,scale=Math.min(660/width,790/height);target.drawImage(buffer,left,top,width,height,(720-width*scale)/2,835-height*scale,width*scale,height*scale);}
 portrait.setAttribute('aria-label',root.IdleEngine.title(hero)+' 일러스트');
}
function render(state,hero,items,artStamp){
 if(!hero)return;
 root.CompanionFormation?.render(state,artStamp);root.CompanionStats?.render(state,hero);
 $('companion-art-name').textContent=root.IdleEngine.title(hero);$('companion-deployment').textContent=state.party.includes(hero.id)?'현재 출전 중':'대기 중';
 const equipped=Object.entries(root.LootRules.slots).map(([slot,label])=>({slot,label,item:items.find(i=>i.id===hero.gear?.[slot])}));
 const stamp=JSON.stringify([hero.id,equipped.map(({slot,item})=>[slot,item?.id,item?.definition,item?.enhance,item?.locked])]);
 if(stamp!==gearStamp){gearStamp=stamp;equipment.innerHTML=equipped.map(({slot,label,item})=>{
  const def=item?root.GameData.items[item.definition]:null,name=def?.name||label;
  return '<button type="button" class="companion-gear '+esc(def?.rarity||'empty')+'" '+(item?'data-inspect-item="'+esc(item.id)+'" data-companion-equipment="true"':'data-tab="inventory" data-selected-equipment="true" data-slot-filter="'+slot+'"')+' aria-label="'+esc(item?label+' · '+(item.enhance?'+'+item.enhance+' ':'')+name+' 보기':label+' 장비 선택')+'"><span class="companion-gear-label">'+esc(label)+'</span>'+(item?root.itemArtwork(item.definition,'companion-gear-art'):'<span class="companion-empty-gear" aria-hidden="true">＋</span>')+'<span class="companion-gear-grade">'+(item?(item.enhance?'+'+item.enhance:root.LootRules.grades[def?.rarity]||'장착'):'선택')+'</span></button>';
 }).join('');}
 paint(hero,artStamp);
}
root.CompanionUI={render};
})(globalThis);
