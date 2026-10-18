/* Character allocations are distinct from item attributes and skill SP. */
(function(root){
'use strict';
const Config=typeof module!=='undefined'?require('./stat-growth-config.js'):root.StatGrowthConfig;
const {version,balanceVersion,keys,labels,rates,weights,steps}=Config;
const tierMultipliers=steps.map((_,i)=>steps.slice(0,i+1).reduce((n,v)=>n*v,1));
const empty=()=>Object.fromEntries(keys.map(k=>[k,0]));
const earned=h=>Math.max(0,Math.min(299,Math.floor(Number(h.level)||1)-1));
function issue(h){
 const g=h.statGrowth;if(!g||typeof g!=='object'||Array.isArray(g))return '신규 성장 정보가 없습니다.';
 if(g.version!==version||g.balanceVersion!==balanceVersion)return '지원하지 않는 성장 버전입니다. 원본은 보존됩니다.';
 if(!Number.isSafeInteger(g.revision)||g.revision<0||!['auto','manual'].includes(g.mode))return '성장 설정을 확인해야 합니다. 원본은 보존됩니다.';
 const a=g.allocation;
 if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==keys.length||keys.some(k=>!Number.isSafeInteger(a[k])||a[k]<0||a[k]>299))return '스탯 투자 기록을 확인해야 합니다. 원본은 보존됩니다.';
 if(keys.reduce((n,k)=>n+a[k],0)>earned(h))return '스탯 투자가 레벨 예산을 초과합니다. 원본은 보존됩니다.';
 if(g.mode==='auto'&&(!weights[h.job]||g.presetId!==h.job+'-balanced'||g.presetVersion!==1))return '추천안 버전을 확인해야 합니다. 기존 투자는 보존됩니다.';
 return '';
}
function distribute(h,allocation){
 const a={...allocation},w=weights[h.job];if(!w)return a;
 let spent=keys.reduce((n,k)=>n+a[k],0);
 while(spent<earned(h)){
  let best=0,debt=-Infinity;
  keys.forEach((k,i)=>{if(w[i]>0){const d=w[i]*(spent+1)-a[k]*100;if(d>debt){best=i;debt=d;}}});
  a[keys[best]]++;spent++;
 }
 return a;
}
function initialize(h,{legacy=false}={}){
 if(Object.hasOwn(h,'statGrowth'))return h;
 h.statGrowth={version,balanceVersion,revision:0,mode:legacy||!weights[h.job]?'manual':'auto',allocation:empty(),presetId:h.job+'-balanced',presetVersion:1,needsConfirmation:legacy};
 if(h.statGrowth.mode==='auto')h.statGrowth.allocation=distribute(h,h.statGrowth.allocation);
 return h;
}
function sync(h){
 if(issue(h)||h.statGrowth.mode!=='auto')return false;
 const a=distribute(h,h.statGrowth.allocation);if(keys.every(k=>a[k]===h.statGrowth.allocation[k]))return false;
 h.statGrowth.allocation=a;h.statGrowth.revision++;return true;
}
function migrate(s){for(const h of s.heroes||[]){initialize(h,{legacy:true});sync(h);}return s;}
function effects(h){
 const a=issue(h)?empty():h.statGrowth.allocation;
 return {physical:a.str*rates.physical,elemental:a.int*rates.elemental,hp:a.vit*rates.hp,wis:a.wis*rates.wis,attackSpeed:a.dex*rates.speed,criticalChance:a.dex*rates.critical};
}
function damageFactor(h,element){const e=effects(h);return 1+(element==='physical'?e.physical:['fire','cold','lightning','poison','holy','dark','arcane'].includes(element)?e.elemental:0);}
function tierMultiplier(h){return !issue(h)&&h.tier>=1&&h.tier<=9?tierMultipliers[h.tier-1]:Math.pow(1.05,h.tier-1);}
function status(h){
 const error=issue(h),g=h.statGrowth,allocation=error?empty():{...g.allocation},spent=keys.reduce((n,k)=>n+allocation[k],0);
 return {heroId:h.id,version,balanceVersion,revision:g?.revision??0,mode:g?.mode||'manual',allocation,earned:earned(h),spent,available:Math.max(0,earned(h)-spent),effects:effects(h),error,needsConfirmation:g?.needsConfirmation===true,presetId:g?.presetId,presetVersion:g?.presetVersion,weights:weights[h.job]?[...weights[h.job]]:null,tierMultiplier:tierMultiplier(h),trial:true};
}
function catalog(s){return {version,balanceVersion,trial:true,heroes:(s.heroes||[]).map(status)};}
function perform(s,args){
 if(!args||Object.keys(args).some(k=>!['heroId','expectedRevision','verb','mode','allocation'].includes(k))||!Number.isSafeInteger(args.heroId))throw Error('스탯 요청 인자를 확인하세요.');
 const h=s.heroes.find(h=>h.id===args.heroId);if(!h)throw Error('보유한 캐릭터를 선택하세요.');
 const error=issue(h);if(error)throw Error(error);
 const g=h.statGrowth;if(!Number.isSafeInteger(args.expectedRevision)||args.expectedRevision!==g.revision)throw Error('성장 정보가 변경되었습니다. 최신 상태에서 다시 확인하세요.');
 if(args.verb==='reset'){
  if(args.allocation!==undefined||args.mode!==undefined)throw Error('초기화 요청을 확인하세요.');
  if(keys.every(k=>g.allocation[k]===0))throw Error('초기화할 스탯 투자가 없습니다.');
  g.allocation=empty();g.mode='manual';
 }else if(args.verb==='save'){
  if(!['auto','manual'].includes(args.mode))throw Error('자동 또는 수동 분배를 선택하세요.');
  const next={...h,statGrowth:{...g,allocation:args.allocation,mode:args.mode}};
  const reason=issue(next);if(reason)throw Error(reason);
  if(keys.some(k=>args.allocation[k]<g.allocation[k]))throw Error('기존 투자를 줄이려면 무료 스탯 초기화를 사용하세요.');
  const allocation=args.mode==='auto'?distribute(next,args.allocation):{...args.allocation};
  if(!g.needsConfirmation&&args.mode===g.mode&&keys.every(k=>allocation[k]===g.allocation[k]))throw Error('변경한 스탯 분배가 없습니다.');
  g.allocation=allocation;g.mode=args.mode;
 }else throw Error('스탯 저장 또는 초기화를 선택하세요.');
 g.revision++;g.needsConfirmation=false;s.battle=null;s.events=[];
 return args.verb==='reset'?'스탯 포인트 반환 · 기존 스킬 SP 유지':'스탯 분배 저장 · '+(g.mode==='auto'?'자동 추천':'수동 분배');
}
const api={version,balanceVersion,keys,labels,rates,weights,tierMultipliers,empty,earned,issue,initialize,migrate,sync,effects,damageFactor,tierMultiplier,status,catalog,distribute,perform};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.StatGrowth=api;
})(typeof globalThis!=='undefined'?globalThis:this);
