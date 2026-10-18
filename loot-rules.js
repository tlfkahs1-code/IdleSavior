(function(root){
'use strict';
const config=typeof module!=='undefined'?require('./item-option-config.json'):root.ItemOptionData;
const catalog=typeof module!=='undefined'?require('./item-catalog.json'):root.ItemCatalogData;
const slots={weapon:'무기',offhand:'보조 장비',helmet:'투구',armor:'갑옷',gloves:'장갑',boots:'장화',belt:'허리띠',cape:'망토',ring:'반지',charm:'부적'};
const grades={normal:'노말',magic:'매직',rare:'레어',unique:'유니크',set:'세트',mythic:'신화'};
const skillNames={fireball:'화염구 계열',lightning_spear:'번개창',frost_lance:'빙결·룬 계열',healing_light:'치유 계열',holy_burst:'신성 공격',whirlwind:'회전·분노 공격',multishot:'다중 사격',poison_blade:'독날·암습 계열'};
const unsupported=new Set(['max_mana_pct','mana_cost_reduction','mana_regen','movement_speed']);
const generalSkill={id:'skill_all_level',name:'습득한 스킬 레벨',category:'skill',unit:'levels',duplicate_group:'skill_all_level',allowed_rarities:['magic','rare','unique'],allowed_slots:[...Object.keys(slots),'body','cloak'],value_ranges:{magic:{min:1,max:1},rare:{min:1,max:2},unique:{min:2,max:3}}};
const guardian={id:'unique_guardian',name:'불멸의 수호',category:'signature',trigger:{event:'on_damage_taken',chance_percent:100,internal_cooldown_seconds:8,cooldown_group:'guardian'},effect:{action:'barrier',amount:12,scale:'owner_max_health_percent',duration_seconds:4}};
const definitions=Object.fromEntries([generalSkill,...config.affixes,...config.unique_signatures,guardian].map(a=>[a.id,a]));
const supportedOptionIds=Object.keys(definitions).filter(id=>!unsupported.has(id)&&definitions[id].supported!==false),unsupportedOptionIds=[...unsupported];
const release=typeof module!=='undefined'?require('./class-release.json'):{released:config.available_skill_jobs},releasedSkills=new Set(release.released||config.available_skill_jobs||[]),unavailableTags=new Set(config.unavailable_skill_tags||[]);
const dropOptionIds=supportedOptionIds.filter(id=>{const a=definitions[id];return (!a.skill_job||releasedSkills.has(a.skill_job))&&!unavailableTags.has(a.skill_id)&&!unavailableTags.has(a.trigger?.skill_id);});
for(const a of Object.values(definitions))if(a.skill_id)skillNames[a.skill_id]=a.name.replace(/ 레벨$/,'');
function install(D){
 if(D.runtimeItemVersion===3)return D;
 Object.assign(D.items,catalog);
 for(const[id,set]of Object.entries(D.sets)){
  const pending=set.statsPending;
  if(pending){set.two={attack:.12,hp:.12};set.three={};set.statsPending=false;}
  set.four={attack:.12,hp:.15,...(id==='hermes'?{haste:.1,find:.1}:id==='hades'?{life:.03}:id==='apollo'?{crit:.08}:{})};
  for(const slot of ['weapon','armor','charm']){const d=D.items[id+'_'+slot];if(d){d.obtainable=true;d.statsPending=false;}}
  D.items[id+'_helmet']={name:set.name+' 투구',slot:'helmet',level:set.level,rarity:'set',setId:id,hp:Math.round(set.level*2+12),icon:'assets/equipment-grades/'+(set.level>=100?'unique':set.level>=30?'rare':'magic')+'-4.png',obtainable:true};
 }
 const pack=typeof module!=='undefined'?require('./divine-pack-data.js'):root.DivinePackData;if(pack){Object.assign(D.items,pack.items);for(const[id,set]of Object.entries(pack.sets))Object.assign(D.sets[id],set);}for(const d of Object.values(D.items))if(d.divineFixed){const peers=Object.values(catalog).filter(x=>x.rarity==='unique'&&x.slot===d.slot&&x.level<=d.level),ref=peers.sort((a,b)=>b.level-a.level)[0];for(const fixed of d.divineFixed)if(fixed.unit==='unique_baseline'){const multiplier=d.level/Math.max(1,ref?.level||d.level),ratio=fixed.ratio||.7;if(fixed.stat==='attack')d.attack=Math.round((ref?.attack||d.level*1.4)*multiplier*ratio);if(fixed.stat==='maxHp')d.hp=Math.round((ref?.hp||d.level*2+12)*multiplier*ratio);}}
D.runtimeItemVersion=3;return D;
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number(n)||0));
function random(rng){return clamp(rng(),0,.999999999);}
function integer(a,b,rng){return a+Math.floor(random(rng)*(b-a+1));}
function normalizedSlot(d){return d.slot==='armor'?'body':d.slot==='cape'?'cloak':d.slot;}
function magicWeapon(d){return d.baseAttackType==='magic'||/지팡이|완드|마법서|오브|스태프/.test(d.artType||d.name);}
function signature(d){
 if(!['weapon','offhand','charm','ring'].includes(d.slot))return guardian;
 let id=/활|석궁/.test(d.artType||d.name)?'unique_endless_quiver':/단검/.test(d.artType||d.name)?'unique_venom_burst':magicWeapon(d)?['unique_meteor_echo','unique_storm_chain','unique_frozen_domain','unique_holy_judgment','unique_solar_blessing','unique_saint_oath','unique_fallen_oath','unique_high_priest_oath','unique_shaman_oath','unique_priest_sd_oath','unique_raphael_oath'][[...(d.name||'')].reduce((n,c)=>n+c.charCodeAt(0),0)%11]:['unique_phoenix_wave','unique_paladin_oath','unique_grandmaster_oath','unique_sword_saint_oath'][[...(d.name||'')].reduce((n,c)=>n+c.charCodeAt(0),0)%4];
 if(/번개/.test(d.name))id='unique_storm_chain';if(/서리|빙결/.test(d.name))id='unique_frozen_domain';if(/성녀|치유/.test(d.name))id='unique_solar_blessing';
 return dropOptionIds.includes(id)?definitions[id]:guardian;
}
function fixedOptions(d,o){if(d?.setId!=='zeus'||d.slot!=='weapon')return o;return {...o,schema:2,affixes:[{id:'attack_pct',value:35,fixed:true},{id:'skill_all_level',value:3,fixed:true},...(o.affixes||[]).filter(a=>!['attack_pct','skill_all_level'].includes(a.id))]};}
function roll(d,rng=Math.random){
 const grade=config.rarity_rules[d.rarity]?d.rarity:d.rarity==='mythic'?'unique':d.rarity==='set'?'rare':'normal',rule=config.rarity_rules[grade],count=integer(rule.option_count.min,rule.option_count.max,rng),used=new Set(),affixes=[];
 const candidates=config.affixes.filter(a=>dropOptionIds.includes(a.id)&&rule.allowed_categories.includes(a.category)&&a.allowed_rarities.includes(grade)&&a.allowed_slots.includes(normalizedSlot(d))&&!(a.id==='spell_power_pct'&&!magicWeapon(d)));
 const add=a=>{if(!a||used.has(a.duplicate_group||a.id))return false;const range=a.value_ranges?.[grade]||{min:1,max:1},value=range.min%1||range.max%1?Math.round((range.min+random(rng)*(range.max-range.min))*100)/100:integer(range.min,range.max,rng);affixes.push({id:a.id,value});used.add(a.duplicate_group||a.id);return true;};
 const choose=category=>{const focus=affixes.map(x=>definitions[x.id].skill_job).find(Boolean),pool=candidates.filter(a=>(!category||category.includes(a.category))&&(!focus||!a.skill_job||a.skill_job===focus)&&!used.has(a.duplicate_group||a.id)&&(a.category!=='proc'||!affixes.some(x=>definitions[x.id].category==='proc'))),categories=[...new Set(pool.map(a=>a.category))],selected=categories[integer(0,categories.length-1,rng)];let family=pool.filter(a=>a.category===selected);if(selected==='skill'){const bands=[family.filter(a=>a.skill_index!==undefined),family.filter(a=>a.skill_job&&a.skill_index===undefined),family.filter(a=>!a.skill_job)].filter(a=>a.length);family=bands[integer(0,bands.length-1,rng)];}return family?.[integer(0,(family?.length||0)-1,rng)];};
 if(d.setId==='zeus'&&d.slot==='weapon'){affixes.push({id:'attack_pct',value:35,fixed:true},{id:'skill_all_level',value:3,fixed:true});used.add('attack_pct');used.add('skill_all_level');}
 if(grade==='unique'){const s=signature(d);affixes.push({id:s.id,value:1});used.add(s.id);const skill=s.trigger?.skill_id;add((skill&&candidates.find(a=>a.skill_id===skill))||definitions.skill_all_level);}
 if(!affixes.some(a=>definitions[a.id].category==='basic'))add(choose(['basic']));
 if(grade==='rare'&&!affixes.some(a=>['skill','proc'].includes(definitions[a.id].category)))add(choose(['skill','proc']));
 while(affixes.length<count){if(!add(choose()))throw Error('이 장비의 유효 옵션 후보가 부족합니다');}
 return fixedOptions(d,{schema:2,affixes,attack:0,hp:0,find:0});
}
function aggregate(rows){const stats={},procs=new Map();for(const row of rows){const raw=typeof row.options==='string'?JSON.parse(row.options):row.options,rule=typeof module!=='undefined'?require('./enhancement-rules.js'):root.EnhancementRules,o=rule.options(raw,row.enhance,definitions);for(const a of o?.affixes||[]){const d=definitions[a.id];if(!d)continue;if(['proc','signature'].includes(d.category)){const group=d.trigger.cooldown_group||a.id,old=procs.get(group);if(!old||a.value>old.value||d.category==='signature'&&old.category!=='signature')procs.set(group,{...d,value:a.value});}else stats[a.id]=(stats[a.id]||0)+a.value;}}
 return {stats,procs:[...procs.values()]};}
function skillTags(h,sk){const tags=[],kind=sk.kind||'',el=element(h,sk);if(sk.skillId)tags.push(sk.skillId);for(const id of sk.skillLineage||[])if(!tags.includes(id))tags.push(id);if(el==='fire'&&sk.rank>=2)tags.push('fireball');if(el==='lightning')tags.push('lightning_spear');if(el==='cold'&&sk.rank>=2)tags.push('frost_lance');if((sk.healing>0||['heal','sanctuary'].includes(kind))&&h.level>=15)tags.push('healing_light');if(el==='holy'&&h.level>=15&&sk.multiplier>0)tags.push('holy_burst');if(['slash','rage'].includes(kind)&&sk.rank>=3)tags.push('whirlwind');if(kind==='arrow'&&sk.rank>=2)tags.push('multishot');if(['shadow','assassin'].includes(kind)&&sk.rank>=2)tags.push('poison_blade');return tags;}
function skillBonus(h,sk){const s=h.itemEffects?.stats||{},tags=skillTags(h,sk),levels=clamp((s.skill_all_level||0)+(s['skill_class_'+h.job+'_level']||0)+tags.reduce((n,t)=>n+(s['skill_'+t+'_level']||0),0),0,30),factor=1+levels*.1;return {...sk,tags,bonusLevels:levels,multiplier:(sk.multiplier||0)*factor,healing:(sk.healing||0)*factor,shield:Math.min(1,(sk.shield||0)*factor),drain:Math.min(.6,(sk.drain||0)*factor),attackBuff:Math.min(.5,(sk.attackBuff||0)*factor),curse:Math.min(.6,(sk.curse||0)*factor),revive:Math.min(1,(sk.revive||0)*factor),bindSeconds:Math.min(5,(sk.bindSeconds||0)*(1+levels*.05))};}
function element(h,sk){if(!sk)return 'physical';if(sk.element)return sk.element;const kind=sk.kind||'',name=sk.name||'';if(h.job==='fallen'||/어둠|암흑|심연|흑화/.test(name))return 'dark';if(h.job==='ice_mage'||/서리|냉기|빙하|절대영도/.test(name))return 'cold';if(h.job==='lightning_mage'||/번개|뇌전|천둥|뇌신/.test(name))return 'lightning';if(/독성|중독/.test(name)||sk.tags?.includes('poison_blade'))return 'poison';if(/fire/.test(kind))return 'fire';if(/thunder|lightning|storm/.test(kind))return 'lightning';if(/frost|cold|ice/.test(kind)||kind==='rune')return 'cold';if(['holy','heal','sanctuary'].includes(kind)||h.job==='saint')return 'holy';if(['shadow','assassin'].includes(kind))return 'dark';if(kind==='arcane')return 'arcane';return 'physical';}
function describe(options){const number=n=>Number(n||0).toLocaleString('ko-KR',{maximumFractionDigits:2}),a=options?.affixes||[];if(!a.length)return [['attack','공격'],['hp','체력'],['find','발견']].filter(([k])=>options?.[k]).map(([k,n])=>n+' +'+(k==='find'?number(options[k]*100)+'%':number(options[k])));return a.map(x=>{const d=definitions[x.id];if(!d)return x.id;if(d.category==='signature')return d.name+' · '+(d.trigger.skill_id?(skillNames[d.trigger.skill_id]||d.trigger.skill_id)+' 습득 필요 · ':'')+d.trigger.internal_cooldown_seconds+'초 재사용';const unit=d.unit==='levels'?'레벨':d.unit==='points'?'':'%';return (x.fixed?'[고정] ':'')+d.name+' +'+number(x.value)+unit;});}
function sellValue(d,enhance=0){const factor={normal:1,magic:2,rare:5,unique:15,set:8,mythic:20}[d.rarity]||1;return Math.round((8+d.level*2)*factor*(1+enhance*.15));}
function salvage(d){const f={normal:1,magic:2,rare:4,unique:8,set:5,mythic:10}[d.rarity]||1;return {shard:f+Math.floor(d.level/20),essence:d.rarity==='normal'?0:Math.ceil(f/2),sunstone:['unique','mythic'].includes(d.rarity)?1:0};}
const api={fixedOptions,config,definitions,supportedOptionIds,unsupportedOptionIds,dropOptionIds,slots,grades,install,roll,aggregate,skillBonus,skillTags,element,describe,sellValue,salvage,clamp};if(typeof module!=='undefined')module.exports=api;else root.LootRules=api;
})(globalThis);
