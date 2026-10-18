/** Execute the full embedded preview JS with real PNG decoding and a native Canvas.
 * Minimal DOM shims test controls/state; this is NOT a browser CSS/layout test.
 * Dependency: @napi-rs/canvas (or the supplied runtime's equivalent).
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let graphics;
try { graphics=require('@napi-rs/canvas'); }
catch(e){if(!process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES)throw e;graphics=require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'@napi-rs/canvas'));}
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'preview/index.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function decorate(el={}){
  el.children=[];el.className='';el.textContent='';el.dataset={};el.value='';el.checked=false;
  el.append=(...items)=>el.children.push(...items);el.replaceChildren=(...items)=>{el.children=items;};
  el.setAttribute=(name,value)=>{el[name]=value;};
  el.classList={toggle(name,value){const s=new Set(el.className.split(' ').filter(Boolean));if(value===undefined)value=!s.has(name);if(value)s.add(name);else s.delete(name);el.className=[...s].join(' ');},add(name){this.toggle(name,true);}};
  return el;
}
const elements={};
for(const match of html.matchAll(/\bid="([^"]+)"/g))elements[match[1]]=decorate();
elements.stage=decorate(graphics.createCanvas(800,500));elements.fx.checked=true;elements.speed.value='1';elements.background.value='dark';
const raf=[];
function descendants(el){return [el,...el.children.flatMap(descendants)];}
const document={documentElement:{style:{setProperty(){}}},baseURI:'file://'+root+'/',getElementById:id=>elements[id],addEventListener(){},
  createElement:type=>type==='canvas'?decorate(graphics.createCanvas(128,128)):decorate(),
  querySelectorAll:selector=>Object.values(elements).flatMap(descendants).filter(el=>el.className.split(' ').includes(selector.slice(1)))};
const context=vm.createContext({document,window:{},Image:graphics.Image,URL,console,setTimeout,clearTimeout,
  requestAnimationFrame:fn=>{raf.push(fn);return raf.length;}});
vm.runInContext(code,context,{timeout:30000});
function paint(time){const fn=raf.shift();assert.ok(fn,'Missing animation loop');fn(time);}
(async()=>{
  const deadline=Date.now()+10000;
  while(!context.window.animationLab?.ready){if(Date.now()>deadline)throw new Error('Preview did not become ready');await new Promise(r=>setTimeout(r,10));}
  const lab=context.window.animationLab;
  assert.equal(document.querySelectorAll('.motion').length,12);
  let rendered=0;const results=[];
  for(const cid of ['paladin','shaman']){
    lab.selectCharacter(cid);
    for(const [id,clip]of Object.entries(lab.data.animations)){
    lab.select(id);const p=lab.player;
    // Render every actual character pose and its two VFX layers through the embedded HTML code.
    for(let i=0;i<clip.frame_count;i++){
      p.seekFrame(i);p.paused=true;paint(1000);
      const raw=elements.stage.toBuffer('image/png');assert.ok(raw.length>20000,`${id}/${i} did not draw artwork`);rendered++;
      if(i===(clip.events.find(e=>['hit','projectile','aoe','shield','heal','summon'].includes(e.type))?.frame??Math.min(clip.frame_count-1,3)))fs.writeFileSync(path.join(root,`qa/${cid}_${id}_runtime.png`),raw);
    }
    lab.select(id);p.update(clip.durations_ms.reduce((a,b)=>a+b,0));p.paused=true;
    if(clip.loop){assert.equal(p.animation,id);assert.equal(p.frame,0);}
    else if(clip.end_behavior==='hold'){assert.equal(p.finished,true);assert.equal(p.frame,clip.frame_count-1);}
    else assert.equal(p.animation,'idle');
    results.push({character:cid,id,frames:clip.frame_count,end_state:p.animation,hold:p.finished});
  }
  }
  assert.equal(rendered,268);
  lab.select('attack');document.querySelectorAll('.thumb')[6].onclick();
  assert.equal(lab.player.frame,6);assert.equal(lab.player.paused,true);
  assert.equal(elements.events.textContent,'발동 프레임에 이벤트가 표시됩니다.');
  elements.speed.value='1.5';elements.speed.oninput({target:elements.speed});assert.equal(lab.player.rate,1.5);
  elements.pause.onclick();assert.equal(lab.player.paused,false);elements.pause.onclick();
  elements.background.value='checker';elements.origin.checked=true;paint(1000);
  fs.writeFileSync(path.join(root,'qa/preview_alpha_debug.png'),elements.stage.toBuffer('image/png'));
  elements.background.value='dark';elements.origin.checked=false;
  lab.select('abyss_ritual');lab.player.seekFrame(10);lab.player.paused=true;paint(1000);
  fs.writeFileSync(path.join(root,'preview/shaman_stage.png'),elements.stage.toBuffer('image/png'));
  elements.paladin.onclick();assert.equal(lab.data.character_id,'paladin');lab.select('heaven_judgment');lab.player.seekFrame(10);lab.player.paused=true;paint(1000);
  fs.writeFileSync(path.join(root,'preview/paladin_stage.png'),elements.stage.toBuffer('image/png'));
  elements.shaman.onclick();assert.equal(lab.data.character_id,'shaman');lab.select('soul_arrow');lab.player.seekFrame(6);lab.player.paused=true;paint(1000);
  elements.fx.checked=false;paint(1000);
  fs.writeFileSync(path.join(root,'qa/character_only_runtime.png'),elements.stage.toBuffer('image/png'));
  const report={ok:true,embedded_html_executed:true,real_png_decoding:true,frames_rendered:rendered,clips:results,
    controls:['character_switch','motion_selection','pause_resume','frame_scrub_without_gameplay_events','speed','effects','checkerboard','origin'],
    environment:'JavaScript VM + minimal DOM + native Canvas rasterizer',
    unverified:['browser_CSS_layout_and_mobile_viewport','existing_game_project_no_source']};
  fs.writeFileSync(path.join(root,'qa/offline_preview_test_report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({ok:true,embedded_html_executed:true,real_png_frames_rendered:rendered,controls:report.controls.length}));
})().catch(e=>{console.error(e);process.exit(1);});
