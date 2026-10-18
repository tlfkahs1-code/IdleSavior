(function(root){
'use strict';
if(typeof document==='undefined')return;const audio=root.BattleAudio,sound=document.getElementById('battle-sound'),volume=document.getElementById('battle-volume'),motion=document.getElementById('battle-motion');if(!sound||!volume||!motion||!audio)return;
let saved={};try{saved=JSON.parse(root.localStorage?.getItem('ninth-dawn-presentation')||'{}');}catch{}
if(!saved||typeof saved!=='object')saved={};
const effects=document.getElementById('battle-effect-quality');let quality=['high','low','off'].includes(saved.effectQuality)?saved.effectQuality:'high';if(effects)effects.value=quality;root.BattleArt?.configureEffects?.({quality});
let reduced=saved.reduced??!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function save(){try{root.localStorage?.setItem('ninth-dawn-presentation',JSON.stringify({sound:audio.enabled,volume:audio.volume,reduced,effectQuality:quality}));}catch{}}
function label(){sound.textContent=audio.enabled?'소리 끄기':'소리 켜기';sound.setAttribute?.('aria-pressed',String(audio.enabled));}
audio.setVolume(saved.volume??.35);volume.value=String(Math.round(audio.volume*100));motion.checked=reduced;root.CombatFeedback.configure(reduced);label();
sound.disabled=!audio.available();if(sound.disabled)sound.textContent='소리 지원 안 됨';
sound.onclick=async()=>{await audio.enable(!audio.enabled);label();save();};volume.oninput=()=>{audio.setVolume(Number(volume.value)/100);save();};motion.onchange=()=>{reduced=motion.checked;root.CombatFeedback.configure(reduced);save();};
if(effects)effects.onchange=()=>{quality=effects.value;root.BattleArt?.configureEffects?.({quality});save();};
// A remembered preference still waits for an interaction in this page.
if(saved.sound)document.addEventListener?.('pointerdown',async e=>{if(e.target?.closest?.('#battle-sound, .adventure-sound'))return;await audio.enable(true);label();},{once:true});
})(globalThis);
