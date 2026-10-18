(function(root){
'use strict';
const loot=typeof module!=='undefined'?require('./loot-rules.js'):root.LootRules;
const grades=['normal','magic','rare','unique'];
// Kept for compatibility with policies saved before every option was selectable.
const thresholds={critical_chance:6,critical_damage:20,attack_speed:7,cooldown_reduction:4,boss_damage:10,healing_power:8,life_steal:1,max_health_pct:15,damage_reduction:3};
const fallbackUnsupported=new Set(['max_mana_pct','mana_cost_reduction','mana_regen','movement_speed']);
const categoryNames={basic:'기본 능력',utility:'전투 · 회복 · 파밍',element:'속성 피해 · 저항',skill:'스킬 레벨',proc:'확률 발동',signature:'고유 효과'};
let definitionCache,recommendedCache;
const metaCache=new WeakMap(),recommendationCache=new WeakMap();
function optionDefinitions(){
 if(definitionCache)return definitionCache;
 const ids=loot.supportedOptionIds||Object.keys(loot.definitions).filter(id=>!fallbackUnsupported.has(id));
 // Loot definitions are static for a loaded game version. Share the read-only index.
 definitionCache=Object.freeze(Object.fromEntries(ids.filter(id=>Object.hasOwn(loot.definitions,id)).map(id=>[id,loot.definitions[id]])));
 return definitionCache;
}
function optionMeta(d){
 if(metaCache.has(d))return metaCache.get(d);
 const ranges=Object.values(d.value_ranges||{}),largest=Math.max(1,...ranges.map(r=>Number(r.max)||1));
 const fixed=d.category==='signature',integer=d.unit==='levels'||d.unit==='points'||d.unit==='flat';
 const step=fixed||integer?1:.01,min=step,max=fixed?1:integer?largest:Math.max(100,largest);
 const unitLabel=fixed?'효과':d.unit==='levels'?'레벨':['points','flat'].includes(d.unit)?'포인트':d.unit==='percentage_points'?'%p':d.unit==='proc_chance_percent'?'% 발동 확률':d.unit==='percent_max_health_per_second'?'% 체력/초':d.unit==='percent_damage_dealt'?'% 피해량':'%';
 const meta=Object.freeze({min,max,step,unitLabel,fixed,category:d.category||'utility',categoryName:categoryNames[d.category]||'기타 옵션'});metaCache.set(d,meta);return meta;
}
function recommended(d){
 if(recommendationCache.has(d))return recommendationCache.get(d);
 let value;
 if(Object.hasOwn(thresholds,d.id))value=thresholds[d.id];
 else if(['attack_pct','spell_power_pct'].includes(d.id))value=.01;
 else if(['skill','signature','proc'].includes(d.category))value=optionMeta(d).min;
 else{const m=optionMeta(d),ranges=Object.values(d.value_ranges||{}),highest=Math.max(m.min,...ranges.map(r=>Number(r.max)||m.min));value=Math.min(m.max,Math.max(m.min,Math.ceil(highest*.8/m.step-1e-8)*m.step));}
 recommendationCache.set(d,value);return value;
}
function recommendedThresholds(){
 recommendedCache??=Object.freeze(Object.fromEntries(Object.values(optionDefinitions()).map(d=>[d.id,Number(recommended(d).toFixed(2))])));
 // Editable settings never share the cached defaults or each other's thresholds.
 return {...recommendedCache};
}
function defaults(){return {version:2,enabled:false,grades:[...grades],keepSkills:true,keepEffects:true,keepHighRolls:true,thresholds:recommendedThresholds()};}
function normalize(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('자동분해 설정을 확인하세요.');
 const keys=['version','enabled','grades','keepSkills','keepEffects','keepHighRolls','thresholds'];
 if(Object.keys(input).some(k=>!keys.includes(k))||input.version!==undefined&&input.version!==2)throw Error('지원하지 않는 자동분해 설정입니다.');
 for(const k of ['enabled','keepSkills','keepEffects','keepHighRolls'])if(typeof input[k]!=='boolean')throw Error('보관 기준을 확인하세요.');
 if(!Array.isArray(input.grades)||input.grades.length>4||new Set(input.grades).size!==input.grades.length||input.grades.some(g=>!grades.includes(g))||input.enabled&&!input.grades.length)throw Error('자동분해할 등급을 선택하세요.');
 const values=input.thresholds,definitions=optionDefinitions();
 if(!values||typeof values!=='object'||Array.isArray(values))throw Error('옵션 보관 수치를 확인하세요.');
 const legacy=input.version===undefined;
 if(legacy&&(Object.keys(values).length!==Object.keys(thresholds).length||Object.keys(values).some(k=>!Object.hasOwn(thresholds,k))))throw Error('옵션 보관 수치를 확인하세요.');
 if(!legacy&&Object.keys(values).some(k=>!Object.hasOwn(definitions,k)))throw Error('지원하지 않는 옵션 보관 기준입니다.');
 const normalized=legacy?Object.fromEntries(Object.keys(definitions).map(id=>[id,null])):recommendedThresholds();
 if(legacy){for(const id of ['attack_pct','spell_power_pct','skill_all_level'])if(Object.hasOwn(definitions,id))normalized[id]=recommended(definitions[id]);}
 for(const [id,n]of Object.entries(values)){
  const m=legacy?{min:.1,max:100,step:.1,unitLabel:'%'}:optionMeta(definitions[id]);
  if(n!==null&&(typeof n!=='number'||!Number.isFinite(n)||n<m.min||n>m.max||Math.abs(n/m.step-Math.round(n/m.step))>1e-7))throw Error((definitions[id]?.name||id)+' 보관 수치는 '+m.min+'~'+m.max+' '+m.unitLabel+' 범위로 입력하세요.');
  normalized[id]=n;
 }
 return {version:2,enabled:input.enabled,grades:grades.filter(g=>input.grades.includes(g)),keepSkills:input.keepSkills,keepEffects:input.keepEffects,keepHighRolls:input.keepHighRolls,thresholds:normalized};
}
// One selected minimum or a separate whole-group rule keeps the whole item.
function decide(item,definition,policy,affixes=loot.definitions){
 const keep=reason=>({dismantle:false,reason});
 if(!item||!definition)return keep('미등록 장비 보호');
 if(item.state!=='inventory'||item.bound||item.locked||Number(item.enhance)>0)return keep('장착·귀속·잠금·강화 장비');
 if(definition.setId||['set','mythic'].includes(definition.rarity))return keep('세트·신화 장비');
 if(!policy.grades.includes(definition.rarity))return keep('선택하지 않은 등급');
 const options=item.options;
 if(!options||typeof options!=='object'||!Array.isArray(options.affixes))return keep('기존 형식 옵션 보호');
 if(Object.entries(options).some(([k,v])=>!['affixes','schema'].includes(k)&&typeof v==='number'&&v!==0))return keep('기존 형식 옵션 보호');
 const supported=optionDefinitions();
 for(const a of options.affixes){
  const d=Object.hasOwn(affixes,a?.id)?affixes[a.id]:null;
  if(!d||!Object.hasOwn(supported,a.id)||typeof a.value!=='number'||!Number.isFinite(a.value)||a.value<0)return keep('미확인 옵션 보호');
  if(a.value<=0)continue;
  if(policy.keepSkills&&d.category==='skill')return keep('스킬 레벨 전체 보관');
  if(policy.keepEffects&&['signature','proc'].includes(d.category))return keep('고유·발동 효과 전체 보관');
  const min=policy.thresholds[a.id];
  if(typeof min==='number'&&a.value>=min)return keep(d.name+' 최소 수치 충족');
  const max=d.value_ranges?.[definition.rarity]?.max;
  if(policy.keepHighRolls&&max>0&&a.value>=max*.8)return keep(d.name+' 등급 최대치 80% 이상');
 }
 return {dismantle:true,reason:'보관할 옵션 없음'};
}
const api={grades,thresholds,categoryNames,optionDefinitions,optionMeta,recommendedThresholds,defaults,normalize,decide};if(typeof module!=='undefined')module.exports=api;else root.AutoDismantleRules=api;
})(typeof globalThis!=='undefined'?globalThis:this);
