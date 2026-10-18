/* Presentation bridge for reviewed native sheets. No saves, RNG or combat writes. */
(function(root){
'use strict';
const providers=()=>[
 {assets:root.BarrierMageAssets,motion:root.BarrierMageMotion,portrait:root.BarrierMagePortrait},
 {assets:root.FighterEvolutionAssets,motion:root.FighterEvolutionMotion,portrait:root.FighterEvolutionPortrait},
 {assets:root.SDCharacterAssets,motion:root.SDCharacterMotion,portrait:root.SDCharacterPortrait},
 {assets:root.RaphaelAssets,motion:root.RaphaelMotion,portrait:root.RaphaelPortrait}
].filter(p=>p.assets&&p.motion);
const provider=value=>providers().find(p=>p.motion.owns(typeof value==='string'?value:value?.job));
const owns=value=>!!provider(value);
function register(A=root.PhaserBattleAssets){
 if(!A||A.recentPackRegistered)return;
 for(const p of providers())p.assets.register(A);
 const previous=A.heroKey;
 A.heroKey=h=>provider(h)?.assets.classKey(h)||previous?.(h)||null;
 A.recentPackRegistered=true;
}
function manifestsFor(h,extra=[]){
 const p=provider(h);if(!p)return [];
 // Load playable motions only; unused showcase/emote sheets stay on disk.
 const clips=p.motion.clips(p.assets.variantOf?h:h.job),names=new Set(['idle','battle_idle','walk','run','attack','hit','death','victory','cast','dodge',...extra]);
 for(const spell of root.GameData?.skills?.[h.job]?.spells||[])if(h.level>=spell.level)names.add(spell.animation);
 return p.assets.manifestsFor(h,[...names].filter(n=>clips[n]));
}
function packetDuration(event,fallback){for(const p of providers())fallback=p.motion.packetDuration(event,fallback);return fallback;}
function holdAfter(event){return Math.max(0,...providers().map(p=>p.motion.holdAfter(event)));}
const api={owns,provider,register,manifestsFor,packetDuration,holdAfter,
 get revision(){return providers().reduce((n,p)=>n+(p.portrait?.revision||0),0);},
 portraitReady:h=>{const p=provider(h);return !!p?.portrait?.ready(p.assets.variantOf?h:h.job);},
 resource:h=>provider(h)?.assets.resourceGet(h),
 pose:(h,...args)=>provider(h)?.motion.pose(h,...args),
 portrait(ctx,h,x,y,height){const p=provider(h);if(!p)return false;if(p.portrait?.ready(p.assets.variantOf?h:h.job)){p.portrait.draw(ctx,h,x,y,height);return true;}return false;}
};
root.RecentCharacterPack=api;register();
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
