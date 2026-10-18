import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SpritePlayer, CanvasSpriteRenderer } from '../integration/updated_project_files/sprite_player.mjs';
const root = new URL('../', import.meta.url);
const catalog = JSON.parse(fs.readFileSync(new URL('authoring/catalog.json', root), 'utf8'));
let tests = 0, rendered = 0;
const results = [];
const duration = clip => clip.durations_ms.reduce((a,b) => a+b, 0);
for (const character of catalog.characters) {
  const data = JSON.parse(fs.readFileSync(new URL(`animation_data/${character.id}.json`, root), 'utf8'));
  const test = (name, callback) => { callback(); tests++; results.push({ character: character.id, name, ok: true }); };
  test('all events survive a render tick spanning every frame', () => {
    for (const [id,clip] of Object.entries(data.animations)) {
      const events = [], completed = [];
      const p = new SpritePlayer(data, { onEvent: e => events.push(e), onComplete: e => completed.push(e) });
      p.play(id, { force: true, restart: true });
      const before = events.filter(e => e.animation === id).length;
      p.update(duration(clip));
      const received = events.filter(e => e.animation === id);
      if (clip.loop) assert.deepEqual(received.slice(0,clip.events.length).map(e=>e.name), clip.events.map(e=>e.name));
      else assert.deepEqual(received.map(e=>e.name),clip.events.map(e=>e.name));
      assert.equal(completed.length, clip.loop ? 0 : 1, id);
    }
  });
  test('impact hold uses exact per-frame durations', () => {
    const p = new SpritePlayer(data); p.play('attack');
    const d = p.clip.durations_ms;
    p.update(d.slice(0,6).reduce((a,b)=>a+b,0)); assert.equal(p.frame,6);
    p.update(d[6]-1); assert.equal(p.frame,6);
    p.update(1); assert.equal(p.frame,7);
  });
  test('idle walk run complete three seamless timing cycles', () => {
    for (const id of ['idle','walk','run']) {
      const p = new SpritePlayer(data); p.play(id,{restart:true});
      p.update(duration(p.clip)*3+1);
      assert.equal(p.animation,id);assert.equal(p.frame,0);assert.equal(p.cycles,3);
    }
  });
  test('death holds frame 12 and prevents accidental revival', () => {
    let count = 0; const p = new SpritePlayer(data,{onComplete:()=>count++});
    p.play('death'); p.update(10000); p.update(10000);
    assert.equal(p.frame,11); assert.equal(p.finished,true); assert.equal(count,1);
    assert.equal(p.play('walk'),false); assert.equal(p.animation,'death');
    assert.equal(p.play('idle',{force:true}),true);
  });
  test('victory holds frame 8 and skills return to idle', () => {
    const p = new SpritePlayer(data); p.play('victory'); p.update(5000);
    assert.equal(p.frame,7); assert.equal(p.finished,true);
    for (const [id,clip] of Object.entries(data.animations)) {
      if (!clip.skill_id) continue;
      p.play(id,{restart:true}); p.update(duration(clip)+10);
      assert.equal(p.animation,'idle'); assert.equal(p.elapsedMs,10);
    }
  });
  test('movement speed follows world-space stride', () => {
    const p = new SpritePlayer(data), speed = data.animations.walk.locomotion.nominal_speed_px_s;
    p.setMovementSpeed(speed*2,'walk'); assert.equal(p.rate,2);
    p.setMovementSpeed(0);assert.equal(p.animation,'idle');assert.equal(p.rate,1);
  });
  test('scrubbing never applies damage and paused time is ignored', () => {
    const events=[];const p=new SpritePlayer(data,{onEvent:e=>events.push(e)});p.play('attack');
    p.seekFrame(6);assert.equal(events.length,0);p.paused=true;p.update(1000);assert.equal(p.frame,6);
  });
  test('callback-selected next states are preserved', () => {
    let p; p=new SpritePlayer(data,{onComplete:()=>p.play('walk',{force:true})});
    p.play('hit');p.update(duration(p.clip)+10);assert.equal(p.animation,'walk');assert.equal(p.elapsedMs,10);
  });
  test('invalid identifiers rates and time are rejected', () => {
    const p=new SpritePlayer(data);
    assert.throws(()=>p.play('missing'));assert.throws(()=>p.play('walk',{rate:0}));
    assert.throws(()=>p.update(-1));assert.throws(()=>p.update(NaN));assert.throws(()=>p.seekFrame(999));
  });
  test('all 134 atlas cells use the same foot origin', () => {
    const calls=[],ctx={save(){},restore(){},translate(...v){calls.push(v);},scale(){},drawImage(...v){calls.push(v);}};
    const p=new SpritePlayer(data), r=new CanvasSpriteRenderer({});
    let count=0;
    for(const id of Object.keys(data.animations)){
      p.play(id,{force:true,restart:true});
      for(let i=0;i<p.clip.frame_count;i++){
        p.seekFrame(i);r.draw(ctx,p,100,200,{effects:false});
        const call=calls.at(-1);assert.deepEqual(call.slice(1,5),p.currentFrame.rect);
        assert.deepEqual(call.slice(5,7),[-128,-232]);count++;rendered++;
      }
    }
    assert.equal(count,134);
  });
}
const report={ok:true,tests,characters:2,clips:24,character_frames:rendered,results};
fs.writeFileSync(new URL('qa/player_test_report.json',root),JSON.stringify(report,null,2));
console.log(JSON.stringify({ok:true,tests,character_frames:rendered}));
