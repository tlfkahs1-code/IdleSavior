/* Real Scene.actor pointer callback, inert display objects and DOM only. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let checks=0;function check(value,message){assert(value,message);checks++;}
const source=process.argv[2]||path.join(__dirname,'phaser-battle.js');
let modal=false,clicks=0,statReads=0;const queries=[],floating=[],canvas={tagName:'CANVAS',parentElement:{id:'scene'}},card={click(){clicks++;}};
class Display{
 constructor(x=0,y=0){this.x=x;this.y=y;this.listeners=new Map();}
 setOrigin(){return this;}setStrokeStyle(){return this;}add(){return this;}
 setInteractive(){this.interactive=true;return this;}
 on(name,callback){this.listeners.set(name,callback);return this;}
}
const ctx={console,Phaser:{Scene:class{}},PhaserTimeline:{Timeline:class{}},CombatFeedback:{},CombatMotion:{presentation:{heroScale:.55}},IdleEngine:{title:hero=>hero.job,stats(){statReads++;return {attack:9,hp:100};}},document:{querySelector(selector){queries.push(selector);return selector==='dialog[open]'?modal?{open:true}:null:card;}},fetch(){throw Error('Network is forbidden');},localStorage:{setItem(){throw Error('Save writes are forbidden');}}};
ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(source,'utf8'),ctx,{filename:source});
const scene=new ctx.IdleSaviorBattleScene();scene.sys={game:{canvas}};scene.add=Object.fromEntries(['ellipse','sprite','container','rectangle','text'].map(name=>[name,(x,y)=>new Display(x,y)]));scene.floating=(...args)=>floating.push(args);
const hero={id:7,uuid:'preserved-hero',job:'knight',level:15,gear:{weapon:'preserved-item'}},saved=JSON.stringify(hero),actor=scene.actor('h:7',true,hero);actor.entity=hero;
const pointer=actor.sprite.listeners.get('pointerdown');check(actor.sprite.interactive&&typeof pointer==='function','real hero actor keeps its native pointer handler');
pointer({event:{target:canvas}});check(clicks===1&&floating.length===1&&statReads===1,'an actual game-canvas click still opens hero details once');
check(queries.some(selector=>selector==='[data-hero="7"][data-inspect]'),'native click still targets the existing companion inspect control');
const baseline={clicks,floating:floating.length,statReads};
for(const target of [{tagName:'BUTTON',id:'settings-menu-tile'},{tagName:'path'},{tagName:'DIV',id:'menu-overlay'},{tagName:'BUTTON',id:'scene-pause'},{tagName:'BUTTON',id:'lobby-exit-combat'},{tagName:'CANVAS',id:'menu-portrait'}])pointer({event:{target}});
for(const value of [undefined,null,{}, {event:null},{event:{}}])pointer(value);
check(clicks===baseline.clicks&&floating.length===baseline.floating&&statReads===baseline.statReads,'menu, overlay, pause, exit, foreign canvas and unverified pointer events cannot inspect an underlying hero');
modal=true;pointer({event:{target:canvas}});check(clicks===baseline.clicks&&floating.length===baseline.floating,'an open native dialog blocks even a queued game-canvas pointer event');modal=false;
canvas.parentElement={id:'lobby-battle-host'};pointer({event:{target:canvas}});check(clicks===2&&floating.length===2,'moving the same native canvas into the lobby mini field preserves real character clicks');
actor.entity={...hero,id:8,job:'warrior'};pointer({event:{target:canvas}});check(clicks===3&&queries.some(selector=>selector==='[data-hero="8"][data-inspect]'),'a valid click uses the current actor entity rather than a stale captured hero');
const currentClicks=clicks;scene.sys.game.canvas=null;pointer({event:{target:canvas}});check(clicks===currentClicks,'missing scene canvas fails closed');scene.game={canvas};pointer({event:{target:canvas}});check(clicks===currentClicks+1,'the standard injected game canvas remains supported');
const enemy=scene.actor('e:1',false,{id:'goblin'});check(!enemy.sprite.interactive&&!enemy.sprite.listeners.has('pointerdown'),'enemy actors gain no new inspection behavior');
check(JSON.stringify(hero)===saved,'pointer validation changes no hero UUID, equipment, growth or saved state');
console.log(JSON.stringify({status:'PASS',checks,scope:'real Scene.actor pointer handler; native and lobby canvas clicks, dialog/DOM-event isolation; no browser/network/database/save access'}));
