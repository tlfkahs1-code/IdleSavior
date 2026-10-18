(function(root){
class Director{
 constructor(){this.stage=null;this.previous=null;this.start=0;this.camera=0;this.base=0;this.duration=1200;this.distance=0;this.region=null;this.previousRegion=null;this.contextKey='';this.adventure=null;this.transition=0;this.banner=null;this.travelDuration=1200;}
 // Calling update(stage,time) retains the original 50-stage presentation API.
 // A server-authored adventure descriptor uses its ten-round region and difficulty.
 update(stage,time,context){const adventure=context?.adventure||(context?.round?context:null),map=context?.map||'journey',world=!!adventure&&map==='journey',key=world?map+':'+adventure.difficultyId:map+':legacy',region=world?Number(adventure.biome??adventure.regionIndex)%6:Math.floor((stage-1)/50)%6;
 const first=this.stage===null,sync=!!context?.sync,changed=!first&&(stage!==this.stage||key!==this.contextKey);
 if(first||sync){this.stage=stage;this.previous=stage;this.region=region;this.previousRegion=region;this.contextKey=key;this.adventure=adventure||null;this.base=this.camera;this.distance=0;this.travelDuration=this.duration;this.start=time-this.travelDuration;this.banner=null;}
 // Region numbers select encounters, not a spatial direction. Even an earlier
 // region is entered facing its enemies on the right; only legacy travel has retreat.
 else if(changed){const old=this.adventure;this.previous=this.stage;this.previousRegion=this.region;this.stage=stage;this.region=region;this.base=this.camera;this.distance=!world&&stage<this.previous&&key===this.contextKey?-100:160;this.start=time;
  const boundary=world&&(region!==this.previousRegion||key!==this.contextKey||adventure.expedition!==old?.expedition);this.contextKey=key;this.adventure=adventure||null;this.travelDuration=boundary?1600:this.duration;this.banner=boundary?{...adventure,id:++this.transition}:null;if(boundary)this.distance=this.distance<0?-240:340;
 }
 else{this.adventure=adventure||this.adventure;}
 if(context?.reduced){this.base=this.camera;this.distance=0;this.travelDuration=0;this.banner=null;}
 const p=this.travelDuration>0?Math.max(0,Math.min(1,(time-this.start)/this.travelDuration)):1,ease=p*p*(3-2*p),retry=this.distance<0;this.camera=this.base+ease*this.distance;
 return {moving:p<1,retry,progress:p,camera:this.camera,stage:this.stage,previous:this.previous,region:this.region,previousRegion:this.previousRegion,adventure:this.adventure,map,regionTransition:!!this.banner&&p<1,banner:p<1?this.banner:null,transition:this.transition,duration:this.travelDuration};
 }
}
root.JourneyDirector=Director;if(typeof module!=='undefined')module.exports=Director;
})(globalThis);
