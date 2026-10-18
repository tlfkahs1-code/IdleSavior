'use strict';
const {randomUUID,createHash}=require('node:crypto');
const R=require('./loot-rules.js'),D=R.install(require('./game-data.js')),E=require('./engine.js'),Power=require('./combat-power.js'),Enhancement=require('./enhancement-rules.js');
const slots=Object.keys(R.slots),candidateLimit=180;
const School=require('./school-system.js');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fingerprint=i=>hash([i.id,i.owner,i.definition,i.options,i.state,i.bound,i.locked,i.enhance,i.item_revision]);
const context=h=>hash([h.id,h.uuid||null,h.job,h.tier,h.level,h.equipment||null,h.gear||{},h.skillRanks||{},h.statGrowth||null,School.heroFingerprint(h)]);
function heroFor(s,id){if(!Number.isInteger(id)||id<1)throw Error('자동 장착할 동료를 확인하세요');const h=s.heroes.find(h=>h.id===id);if(!h)throw Error('자동 장착할 동료를 확인하세요');return h;}
function challenge(s){if(s.map==='damageboss'&&!s.damageBoss?.complete)throw Error('60초 도전 중에는 장비를 바꿀 수 없습니다. 다른 지역으로 이동하면 도전을 종료합니다.');}
function affinity(h){
 const base=E.stats({id:h.id,job:h.job,tier:h.tier,level:h.level}),skills=Power.learnedSkills(h,E),tags=new Set(skills.flatMap(sk=>sk.tags)),magic=D.jobs[h.job].family==='마법'||h.job==='high_priest'||['fire','arcane','sanctuary','heal','saint','fallen'].includes(E.skillDefs[h.job].kind);
 const weights={attack_flat:100/Math.max(1,base.attack),health_flat:100/Math.max(1,base.hp),attack_pct:1,max_health_pct:1,strength:200/Math.max(1,base.attack),dexterity:100/Math.max(1,base.attack),vitality:500/Math.max(1,base.hp),all_attributes:300/Math.max(1,base.attack)+500/Math.max(1,base.hp),intelligence:magic?200/Math.max(1,base.attack):0,spell_power_pct:magic?1:0,defense_pct:.7,damage_reduction:1.4,damage_reduction_flat:80/Math.max(20,base.hp*.2),all_resistance:1.2,physical_resistance:1,critical_chance:.7,critical_damage:.15,attack_speed:1,basic_attack_damage:.8,skill_damage:skills.some(sk=>sk.multiplier>0)?.5:0,area_damage:skills.some(sk=>sk.aoe)?.3:0,cooldown_reduction:.5,cast_speed:.3,evasion_chance:1.2,block_chance:.7,block_reduction:.25,life_steal:2,health_regen:4,life_on_hit:100/Math.max(1,base.hp),life_on_kill:30/Math.max(1,base.hp),heal_on_block:20/Math.max(1,base.hp),healing_power:skills.some(sk=>sk.healing>0)?.4:0,barrier_power:skills.some(sk=>sk.shield>0)?.4:0,boss_damage:.25,elite_damage:.25,execute_damage:.3,thorns:.15,skill_all_level:6};
 if(magic)weights.all_attributes+=200/Math.max(1,base.attack);
 weights['skill_class_'+h.job+'_level']=6;
 for(const tag of tags)weights['skill_'+tag+'_level']=5;
 for(const element of ['fire','cold','lightning','poison','holy','dark','arcane']){weights[element+'_resistance']=.2;weights[element+'_infusion']=.8;weights[element+'_damage']=skills.some(sk=>R.element(h,sk)===element)?.4:0;weights[element+'_penetration']=weights[element+'_damage']+.15;}
 weights.physical_damage=.8;weights.physical_penetration=.8;
 for(const d of Object.values(R.definitions))if(['proc','signature'].includes(d.category)&&(!d.trigger.skill_id||tags.has(d.trigger.skill_id)))weights[d.id]=d.category==='signature'?18:1.5;
 return {weights,attackWeight:100/Math.max(1,base.attack),hpWeight:100/Math.max(1,base.hp)};
}
function candidates(game,owner,s,h){
 const referenced=new Set(s.heroes.flatMap(unit=>Object.values(unit.gear||{})));
 const otherIds=new Set(s.heroes.filter(unit=>unit.id!==h.id).flatMap(unit=>Object.values(unit.gear||{})));
 const worn=game.db.prepare("SELECT * FROM items WHERE owner=? AND id IN (SELECT value FROM json_each(?))").all(owner,JSON.stringify([...referenced]));
 const current=new Map(worn.map(i=>[i.id,i]));
 for(const [slot,id]of Object.entries(h.gear||{})){const i=current.get(id);if(!i||i.state!=='equipped'||D.items[i.definition]?.slot!==slot||otherIds.has(id))throw Error('현재 장비 상태를 확인하세요');}
 const {weights,attackWeight,hpWeight}=affinity(h),defs=Object.entries(D.items).filter(([,d])=>slots.includes(d.slot)&&d.level<=h.level).map(([id,d])=>({id,slot:d.slot,setId:d.setId||'',attack:d.attack||0,hp:d.hp||0,crit:d.crit||0,life:d.life||0}));
 const factor=fn=>'CASE min(10,max(0,i.enhance)) '+Array.from({length:11},(_,n)=>'WHEN '+n+' THEN '+fn(1,n)).join(' ')+' ELSE 1 END';
 const af=factor(Enhancement.value),hf=factor(Enhancement.secondary),procIds=JSON.stringify(Object.values(R.definitions).filter(d=>['proc','signature'].includes(d.category)).map(d=>d.id));
 // Only the bounded result crosses into JS. Both window rankings scan the same
 // eligible inventory once; candidate evaluation never performs item-by-item SQL.
 const sql=`WITH defs AS MATERIALIZED (SELECT json_extract(value,'$.id') id,json_extract(value,'$.slot') slot,json_extract(value,'$.setId') setId,json_extract(value,'$.attack') attack,json_extract(value,'$.hp') hp,json_extract(value,'$.crit') crit,json_extract(value,'$.life') life FROM json_each(?)), weights AS MATERIALIZED (SELECT key id,value weight FROM json_each(?)), eligible AS MATERIALIZED (
 SELECT i.*,d.slot,d.setId,((d.attack+coalesce(json_extract(i.options,'$.attack'),0))*(${af})*?+(d.hp+coalesce(json_extract(i.options,'$.hp'),0))*(${hf})*?+(d.crit+coalesce(json_extract(i.options,'$.crit'),0))*(${hf})*70+(d.life+coalesce(json_extract(i.options,'$.life'),0))*(${hf})*200+coalesce((SELECT sum(w.weight*json_extract(a.value,'$.value')*CASE WHEN json_extract(a.value,'$.id') IN (SELECT value FROM json_each(?)) THEN 1 WHEN json_extract(a.value,'$.id') IN ('attack_flat','attack_pct') THEN (${af}) ELSE (${hf}) END) FROM json_each(i.options,'$.affixes') a JOIN weights w ON w.id=json_extract(a.value,'$.id')),0)) cheap
 FROM items i CROSS JOIN defs d ON i.definition=d.id WHERE i.owner=? AND i.state='inventory' AND i.bound=0 AND i.locked=0 AND i.id NOT IN (SELECT value FROM json_each(?))
 ), ranked AS (SELECT *,row_number() OVER(PARTITION BY slot ORDER BY cheap DESC,created DESC,id) slotRank,row_number() OVER(PARTITION BY setId,slot ORDER BY cheap DESC,created DESC,id) setRank FROM eligible)
 SELECT * FROM ranked WHERE slotRank<=3 OR (setId<>'' AND setRank=1) ORDER BY (slotRank<=3) DESC,cheap DESC,id LIMIT ?`;
 const rows=game.db.prepare(sql).all(JSON.stringify(defs),JSON.stringify(weights),attackWeight,hpWeight,procIds,owner,JSON.stringify([...referenced]),candidateLimit);
 const protectedCount=game.db.prepare("SELECT count(*) n FROM items WHERE owner=? AND state='inventory' AND (bound<>0 OR locked<>0)").get(owner).n;
 return {rows,current,protectedCount};
}
function recommend(game,owner,s,h){
 const {rows,current,protectedCount}=candidates(game,owner,s,h),all=new Map([...current,...rows.map(i=>[i.id,{...i,state:'equipped'}])]);
 const baseline={...(h.gear||{})},fixed=new Set(Object.entries(baseline).filter(([,id])=>current.get(id)?.locked).map(([slot])=>slot));
 const bySlot=new Map(slots.map(slot=>[slot,rows.filter(i=>i.slot===slot)]));
 const refinements=new Map(slots.map(slot=>[slot,[...bySlot.get(slot).filter(i=>i.slotRank<=3),...(baseline[slot]?[current.get(baseline[slot])]:[])]]));
 const cached=new Map();let evaluations=0;
 const evaluate=gear=>{const key=JSON.stringify(slots.map(slot=>gear[slot]||null));if(cached.has(key))return cached.get(key);const unit=structuredClone(h);unit.gear={...gear};game.bonuses(owner,{heroes:[unit],school:s.school},all);const power=Power.profile(unit,E);cached.set(key,power);evaluations++;return power;};
 const beforePower=evaluate(baseline);let bestGear={...baseline},best=beforePower;
 // A full set can win even when replacing just its first piece loses power.
 const setIds=[...new Set(rows.map(i=>i.setId).filter(Boolean))],seeds=[baseline];
 for(const setId of setIds){const gear={...baseline};for(const slot of slots){if(fixed.has(slot))continue;const peer=bySlot.get(slot).find(i=>i.setId===setId);if(peer)gear[slot]=peer.id;}seeds.push(gear);}
 const improve=seed=>{
  let gear={...seed},power=evaluate(gear);
  for(let pass=0;pass<2;pass++){let changed=false;for(const slot of slots){if(fixed.has(slot))continue;let chosen=gear[slot],next=power;for(const i of refinements.get(slot)){if(i.id===gear[slot])continue;const p=evaluate({...gear,[slot]:i.id});if(p.total>next.total){chosen=i.id;next=p;}}if(chosen!==gear[slot]){gear[slot]=chosen;power=next;changed=true;}}if(!changed)break;}
  if(power.total>best.total){bestGear=gear;best=power;}
 };
 for(const seed of seeds)improve(seed);
 const changes=slots.filter(slot=>bestGear[slot]!==baseline[slot]).map(slot=>{const incoming=all.get(bestGear[slot]),previous=current.get(baseline[slot]);return {slot,previous:previous?{id:previous.id,name:D.items[previous.definition].name,enhance:previous.enhance||0}:null,incoming:{id:incoming.id,name:D.items[incoming.definition].name,enhance:incoming.enhance||0}};});
 const relevantIds=new Set([...Object.values(baseline),...Object.values(bestGear)]);
 return {beforePower,afterPower:best,changes,gear:bestGear,rows:[...relevantIds].map(id=>({id,hash:fingerprint(current.get(id)||rows.find(i=>i.id===id))})),examined:rows.length,protectedCount,evaluations};
}
function quote(game,owner,args){
 return game.transaction(()=>{
  if(!args||args.mode!=='auto-equip')throw Error('잘못된 자동 장착 요청');const s=game.read(owner),h=heroFor(s,args.heroId);challenge(s);
  const result=recommend(game,owner,s,h),id=randomUUID(),expires=game.now()+120000;
  const payload={mode:'auto-equip',heroId:h.id,heroName:E.title(h),context:context(h),...result};
  game.db.prepare('DELETE FROM item_quotes WHERE owner=? AND expires<?').run(owner,game.now());
  game.db.prepare('INSERT INTO item_quotes VALUES(?,?,?,?)').run(id,owner,expires,JSON.stringify(payload));
  const {context:ignored,rows:hashes,gear,...publicResult}=payload;
  return {id,expires,...publicResult,count:result.changes.length,canAfford:true,method:Power.method,limitation:'슬롯별 상위 후보와 세트 구성을 비교한 추천입니다. 현재 장비보다 전투력이 낮으면 교체하지 않습니다.'};
 });
}
function perform(game,owner,s,args,operation){
 challenge(s);const record=game.db.prepare('SELECT * FROM item_quotes WHERE id=? AND owner=?').get(args?.quoteId,owner);
 if(!record||record.expires<game.now())throw Error('자동 장착 확인이 만료됐습니다. 다시 확인하세요');
 const q=JSON.parse(record.payload);if(q.mode!=='auto-equip')throw Error('확인한 작업과 요청이 다릅니다');const h=heroFor(s,q.heroId);
 if(context(h)!==q.context)throw Error('동료나 장비 상태가 바뀌었습니다. 다시 확인하세요');
 const rows=game.db.prepare('SELECT * FROM items WHERE owner=? AND id IN (SELECT value FROM json_each(?))').all(owner,JSON.stringify(q.rows.map(i=>i.id))),byId=new Map(rows.map(i=>[i.id,i]));
 if(q.rows.some(i=>!byId.has(i.id)||fingerprint(byId.get(i.id))!==i.hash))throw Error('장비 상태가 바뀌었습니다. 다시 확인하세요');
 const otherIds=new Set(s.heroes.filter(unit=>unit.id!==h.id).flatMap(unit=>Object.values(unit.gear||{}))),incomingIds=new Set();
 for(const change of q.changes){const incoming=byId.get(change.incoming.id),previous=change.previous&&byId.get(change.previous.id),d=incoming&&D.items[incoming.definition];
  if(!incoming||incoming.owner!==owner||incoming.state!=='inventory'||incoming.bound||incoming.locked||!d||d.slot!==change.slot||h.level<d.level||otherIds.has(incoming.id)||incomingIds.has(incoming.id)||previous?.locked||previous&&(previous.state!=='equipped'||otherIds.has(previous.id))||(h.gear?.[change.slot]||null)!==(previous?.id||null))throw Error('자동 장착 조건이 바뀌었습니다. 다시 확인하세요');
  incomingIds.add(incoming.id);
 }
 h.gear??={};
 for(const change of q.changes){
  if(change.previous){const out=game.db.prepare("UPDATE items SET state='inventory',item_revision=item_revision+1 WHERE owner=? AND id=? AND state='equipped' AND locked=0").run(owner,change.previous.id);if(out.changes!==1)throw Error('현재 장비 상태가 바뀌었습니다');game.record(owner,change.previous.id,operation,'unequip',{heroId:h.id,slot:change.slot,automatic:true});}
  const update=game.db.prepare("UPDATE items SET state='equipped',bound=1,item_revision=item_revision+1 WHERE owner=? AND id=? AND state='inventory' AND bound=0 AND locked=0").run(owner,change.incoming.id);if(update.changes!==1)throw Error('추천 장비 상태가 바뀌었습니다');h.gear[change.slot]=change.incoming.id;game.record(owner,change.incoming.id,operation,'equip',{heroId:h.id,slot:change.slot,automatic:true,quoteId:record.id});
 }
 if(q.changes.length)s.battle=null;
 game.db.prepare('DELETE FROM item_quotes WHERE id=? AND owner=?').run(record.id,owner);
 return q.changes.length?E.title(h)+' · '+q.changes.length+'개 자동 장착 · 전투력 '+q.beforePower.total+' → '+q.afterPower.total:'현재 장비가 추천 후보보다 강합니다. 장비를 유지했습니다.';
}
module.exports={quote,perform,candidateLimit};
