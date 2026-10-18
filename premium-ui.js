/* Apply the kit's presentation to host-owned nodes. No demo data, requests or save writes. */
(function(root){
'use strict';
const frame=document.querySelector('.game-window'),U=root.RPGUI;
if(!frame||!U||!root.PremiumIcons)return;
const h=U.h,byId=id=>document.getElementById(id);
function icon(name){const box=h('span',{className:'premium-icon','aria-hidden':'true'});box.innerHTML=root.PremiumIcons.svg(name);return box;}
// Replace the previous theme scope instead of stacking conflicting dark card rules.
document.body.classList.remove('fantasy-ui');
document.body.classList.add('premium-game');frame.classList.add('premium-ui','premium-shell');
frame.querySelector(':scope > header')?.classList.add('game-top');
const nav=frame.querySelector(':scope > nav');nav?.classList.add('bottom-navigation');
const labels={battle:['battle','모험'],inventory:['inventory','장비'],missions:['missions','미션'],gacha:['summon','소환'],more:['menu','메뉴']};
for(const b of nav?.querySelectorAll('button[data-tab]')||[]){const entry=labels[b.dataset.tab];if(entry)b.replaceChildren(icon(entry[0]),h('span',{},entry[1]));}
const bar=frame.querySelector('.game-screen-bar');bar?.classList.add('screen-navigation');
const title=byId('game-screen-title');
if(title&&bar){const heading=h('div',{className:'premium-screen-heading'},h('small',{},'메뉴 / '+title.textContent),title);bar.insertBefore(heading,bar.querySelector('.game-menu'));}
const back=bar?.querySelector('.game-return');if(back)back.replaceChildren(icon('back'),h('span',{},'모험'));
const brand=frame.querySelector('.brand small');if(brand)brand.textContent='THE NINTH DAWN';
for(const [id,name] of [['gold','gold'],['essence','essence']]){const value=byId(id),parent=value?.closest('.wallet > span');if(parent&&!parent.querySelector('.premium-icon'))parent.prepend(icon(name));}
const activate=root.GameWindow?.activate;
if(activate)root.GameWindow.activate=function(tab){activate.call(this,tab);const crumb=bar?.querySelector('.premium-screen-heading small');if(crumb)crumb.textContent='메뉴 / '+(title?.textContent||'모험');};
const page=byId('inventory-view'),storage=page?.querySelector('.equipment-storage');
if(storage){const controls=storage.querySelector('.inventory-controls'),search=storage.querySelector('.inventory-search');if(controls&&search){const toolbar=h('div',{className:'premium-inventory-toolbar'},controls,search);storage.querySelector('.storage-heading').after(toolbar);}}
// Existing dialogs live outside .game-window. Give those same theme tokens only.
const dialogIds=['item-detail','item-confirm','item-art-dialog','fusion-confirm','summon-result'];
for(const id of dialogIds){const dialog=byId(id);if(dialog)dialog.classList.add('premium-ui','premium-dialog');}
const liveRender=root.FantasyUI?.render;
if(liveRender)root.FantasyUI.render=function(snapshot,selected,missions){
 liveRender(snapshot,selected,missions);
 const hero=snapshot.heroes.find(member=>member.id===selected)||snapshot.heroes[0];
 if(!hero)return;
 const caption=document.querySelector('.companion-art-caption');
 if(caption)caption.textContent='COMPANION / '+(root.GameData.jobs[hero.job]?.acquisition==='hidden'?'HIDDEN':'CLASS');
 const slots=byId('companion-equipment');if(slots)slots.setAttribute('aria-label',root.IdleEngine.title(hero)+' 장비 10칸');
};
root.PremiumLiveUI={version:'2.0-live',audit(){
 const ids=['scene','game-content','fantasy-menu','companions-view','companion-equipment','equipment-hero','slots','inventory','recruit-missions','gacha-banners'];
 const duplicates=ids.filter(id=>document.querySelectorAll('[id="'+id+'"]').length>1);
 return {duplicates,menuTiles:document.querySelectorAll('#fantasy-menu [data-menu-id]').length,companionSlots:byId('companion-equipment')?.children.length||0,canvasPreserved:!!document.querySelector('#scene canvas')};
}};
})(globalThis);
