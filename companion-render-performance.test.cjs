'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('./engine'),D=require('./game-data');
const source=fs.readFileSync('farming-app.js','utf8'),elements=new Map();
function element(){return {textContent:'',htmlWrites:0,children:[],style:{},dataset:{},value:'',hidden:false,classList:{toggle(){}},setAttribute(){},removeAttribute(){},set innerHTML(value){this.html=String(value);this.htmlWrites++;},get innerHTML(){return this.html||'';}};}
const $=id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id);};
const state=E.fresh(),base=state.heroes[0];state.materials={essence:0};state.lootHistory=[];state.map='journey';state.heroes=['priest_sd','sword_saint'].map((job,i)=>({...base,id:11+i,job,tier:1,level:100,cooldown:4.1,skillCursor:0,gear:{},sets:[]}));state.party=state.heroes.map(h=>h.id);
let profiles=0,companionRenders=[],menuSelections=[];
const document={querySelector:()=>$('mission-dock'),querySelectorAll:()=>['battle','inventory','missions','gacha','more'].map(tab=>({...element(),dataset:{tab}}))};
const context={document,E,D,state,$,fmt:String,uiNumber:String,setUINumber:(id,n)=>{$(id).textContent=String(n);},selected:11,equipmentHero:11,items:[],promotions:[],recruitMissions:[],signature:'',activeTab:'battle',mainTabs:['battle','inventory','missions','gacha','more'],itemName:()=>'',lootRows:()=>'',sprite:()=>{},BattleArt:{displayEnemy:()=>null,reset(){}},GameWindow:{activate(){}},BattleHUD:{render(){}},ItemCombat:{profile(){profiles++;return {stats:{criticalChance:0,attackSpeed:0,lifeSteal:0}};}},CompanionUI:{render:(s,h)=>companionRenders.push(h.id)},FantasyUI:{render:(s,id)=>menuSelections.push(id),closeMenu(){},afterNavigate(){},openMenu(){}},SaintArt:{has:()=>false,ready:()=>false},FighterArt:{revision:0},SaintTierArt:{revision:0},SaintAnimation:{revision:0},MageAnimation:{revision:0},FallenTierArt:{revision:0},FallenAnimation:{revision:0},MageArt:{ready:false},ArcherArt:{ready:false},SpellbladeArt:{ready:false},renderMaps(){},renderClassCatalog(){},renderFusionPanel(){},renderRecruitMissions(){},renderGacha(){},renderInventory(){},renderCraft(){}};
vm.createContext(context);
const render=source.slice(source.indexOf('function render(){'),source.indexOf('\nfunction renderInventory(){'));
const navigate=source.slice(source.indexOf('function switchTab('),source.indexOf('\nfunction lootRows('));
const skills=source.slice(source.indexOf('function renderHeroSkills(h)'));
vm.runInContext(render+'\n'+navigate+'\n'+skills,context);
for(let i=0;i<20;i++){const saved=JSON.stringify(state);vm.runInContext('render()',context);assert.equal(JSON.stringify(state),saved);}
vm.runInContext("switchTab('inventory')",context);for(let i=0;i<20;i++)vm.runInContext('render()',context);
assert.equal($('hero-skill').htmlWrites,0,'hidden snapshots must not rebuild the companion skill subtree');
assert.equal(profiles,0,'hidden skill details do not need a secondary-stat profile');assert.equal(companionRenders.length,0);
context.selected=12;state.heroes[1].cooldown=7.2;const beforeEntry=JSON.stringify(state);
vm.runInContext("switchTab('companions')",context);
assert.equal($('hero-skill').htmlWrites,1);assert.equal(profiles,1);assert.deepEqual(companionRenders,[12]);assert($('hero-skill').innerHTML.includes(D.skills.sword_saint.spells[0].name));assert($('hero-skill').innerHTML.includes('다음 시전 · 8초'),'screen entry reads the current selected hero cooldown');
assert.equal(JSON.stringify(state),beforeEntry);assert.equal(context.selected,12);assert.equal(context.equipmentHero,11,'presentation must not change the equipment owner');assert.equal(menuSelections.at(-1),12);
vm.runInContext("switchTab('battle')",context);state.heroes[1].cooldown=2.2;for(let i=0;i<20;i++)vm.runInContext('render()',context);
assert.equal($('hero-skill').htmlWrites,1);assert.equal(profiles,1);
vm.runInContext("switchTab('companions')",context);assert.equal($('hero-skill').htmlWrites,2);assert($('hero-skill').innerHTML.includes('다음 시전 · 3초'));
console.log('PASS: 60+ hidden snapshots create no companion skill DOM/profile work; screen entry displays current selected skills/cooldown without state or equipment-owner changes.');
