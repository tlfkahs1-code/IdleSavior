'use strict';
const {completeProfessorTutorial}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),{Economy}=require('./economy.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-v6-'));let game;
try{
 game=new Economy(path.join(dir,'test.sqlite'),{now:()=>fixtureClock});game.action('local-player','v6-fixture-starter-choice','starter-select',{job:'warrior'});completeProfessorTutorial(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-regression-v6'});const key='v6-compression-replay';const result=game.action('local-player',key,'pause',{paused:true});
 const stored=game.db.prepare('SELECT result FROM operations WHERE key=?').get(key).result;assert(stored.startsWith('gzip:'));assert(stored.length<JSON.stringify(result).length);assert.deepEqual(game.action('local-player',key,'pause',{paused:true}),result);
 game.db.prepare('UPDATE operations SET result=? WHERE key=?').run(JSON.stringify(result),key);assert.deepEqual(game.action('local-player',key,'pause',{paused:true}),result);assert.throws(()=>game.action('local-player',key,'pause',{paused:false}));game.close();game=null;
 const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,{value:'all',dataset:{}});return elements.get(id);};
 // The current inventory creates its tooltip during initialization. Model the
 // real document operations while retaining every pagination/cache assertion.
 const body={children:[],append(node){this.children.push(node);}};
 const box={EnhancementRules:require('./enhancement-rules'),document:{getElementById:el,addEventListener(){},body,createElement:()=>({dataset:{},style:{},setAttribute(){}})},state:{heroes:[{id:1}]},equipmentHero:1,items:[],activeTab:'battle',busy:false,Set,Map,URLSearchParams,fmt:String};vm.createContext(box);vm.runInContext(fs.readFileSync('inventory-ui.js','utf8')+'\nglobalThis.ui=InventoryUI;',box);assert.equal(body.children.length,1);assert.equal(body.children[0].className,'equipment-hover');assert.equal(body.children[0].hidden,true);
 // Load a second-page item, then simulate a smaller periodic bootstrap snapshot.
 box.fetch=async()=>({ok:true,json:async()=>({items:[{id:'second-page',definition:'x',state:'inventory',options:{}}],total:1,owned:1,nextOffset:null})});el('item-search').value='';el('inventory').innerHTML='';box.D={items:{x:{name:'x',level:1}},materials:{}};box.LootRules={describe:()=>[],grades:{}};box.itemArtwork=()=>'';box.toast=()=>{};
 (async()=>{await box.ui.load();let merged=box.ui.mergeSnapshot([{id:'first-page',state:'inventory'}]);assert(merged.some(i=>i.id==='second-page'));merged=box.ui.mergeSnapshot([{id:'second-page',locked:true}]);assert(merged.find(i=>i.id==='second-page').locked);box.ui.invalidate();assert.equal(box.ui.mergeSnapshot([]).length,0);console.log('PASS: compressed and legacy idempotent replay, conflict rejection, paginated snapshot preservation, current lock updates and invalidation');})().catch(e=>{console.error(e);process.exitCode=1;});
}finally{if(game)game.close();fs.rmSync(dir,{recursive:true,force:true});}
