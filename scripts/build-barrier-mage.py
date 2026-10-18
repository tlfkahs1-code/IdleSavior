"""Build lossless Barrier Mage master-PNG atlases. Supplier scripts are never executed."""
from pathlib import Path
from PIL import Image, ImageDraw
from zipfile import ZipFile
from collections import defaultdict
import json, shutil, hashlib, math

ROOT=Path(__file__).resolve().parent.parent
SRC=ROOT/'work/barrier-mage-v1/IdleSavior_BarrierMage_3Stages_18Motions_SkillVFX_v1'
DEST=ROOT/'assets/barrier-mage-v1'
REPORT=ROOT/'outputs/barrier-mage-apply-20261018'
PREFIX='assets/barrier-mage-v1'
SIZE=2048
PAD=2
PIVOT=[192,360]
FX_PIVOT=[128,232]
WORLD_HEIGHT=141.474

def load(p): return json.loads(p.read_text(encoding='utf-8-sig'))
def dump(p,x):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def sha(b): return hashlib.sha256(b).hexdigest()
def bounds(im,threshold=0): return im.getchannel('A').point(lambda a:255 if a>threshold else 0).getbbox()
def p2(n): return max(4,2**math.ceil(math.log2(max(1,n))))
def pack(entries):
 pages=[]
 for e in sorted(entries,key=lambda q:(-q['crop'].height,-q['crop'].width,q['name'])):
  w,h=e['crop'].size
  assert w+PAD*2<=SIZE and h+PAD*2<=SIZE
  placed=False
  for page in pages:
   for shelf in page['shelves']:
    if h+PAD*2<=shelf['height'] and shelf['x']+w+PAD<=SIZE:
     x,y=shelf['x'],shelf['y'];shelf['x']+=w+PAD*2
     page['entries'].append((e,x,y));placed=True;break
   if placed: break
   y=page['next_y']
   if y+h+PAD<=SIZE:
    page['shelves'].append({'x':w+PAD*3,'y':y,'height':h+PAD*2})
    page['entries'].append((e,PAD,y));page['next_y']+=h+PAD*2;placed=True;break
  if not placed:
   pages.append({'shelves':[{'x':w+PAD*3,'y':PAD,'height':h+PAD*2}],'entries':[(e,PAD,PAD)],'next_y':h+PAD*3})
 return pages

def main():
 spec=load(SRC/'source/spec.json');calibration=load(SRC/'source/calibration.json');registration=load(SRC/'source/registration_frames.json')
 DEST.mkdir(parents=True,exist_ok=True);REPORT.mkdir(parents=True,exist_ok=True)
 data={'version':'barrier-mage-v1-20261018','job':'barrier_mage','sourceCanvas':spec['body_canvas'],'pivot':PIVOT,'effectCanvas':spec['effect_canvas'],'effectPivot':FX_PIVOT,'effectHitCenter':spec['effect_hit_center'],'hasAuthoredEffects':True,'icons':{},'atlases':[],'variants':{},'effects':{},'effectClips':{}}
 qa={'supplierScriptsExecuted':False,'pixelResampling':False,'sourceCopiesByteIdentical':True,'atlasCropsRGBAIdentical':True,'visibleRGBAReconstructionIdentical':True,'bodyFrames':0,'effectFrames':0,'iconCount':0,'emptyFrames':[],'duplicateRGBAFrames':[],'duplicateAlphaFrames':[],'variants':[],'effects':[],'sourceFiles':[],'atlases':[],'missingSourceFiles':[],'supplierLimitations':['No supplied icon PNGs.','Supplier registered job key and registered skill names are null. Effect names are visual labels, not combat definitions.','Generated source has fine facial and ornament variation; unique hashes do not prove animation quality.','Supplier previews are composites, not game/FPS/phone verification.','No impact/hit frame event markers supplied. Combat timing remains server-owned.']}
 rgba_hashes=defaultdict(list);alpha_hashes=defaultdict(list)
 contact=Image.new('RGBA',(1152,430),'#162333');draw=ImageDraw.Draw(contact)
 fxcontact=Image.new('RGBA',(1024,580),'#162333');fxdraw=ImageDraw.Draw(fxcontact)
 all_source_paths=[]

 def entry(file,name,ms,canvas,pivot,output,scale):
  if not file.exists():qa['missingSourceFiles'].append(str(file));raise FileNotFoundError(file)
  with Image.open(file) as opened:opened.verify()
  im=Image.open(file).convert('RGBA');assert list(im.size)==canvas,(file,im.size,canvas)
  box=bounds(im)
  if not box:qa['emptyFrames'].append(str(file));raise AssertionError('empty '+str(file))
  target=DEST/output;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(file,target)
  filebytes=file.read_bytes();assert filebytes==target.read_bytes()
  rgba_hashes[sha(im.tobytes())].append(name);alpha_hashes[sha(im.getchannel('A').tobytes())].append(name)
  rec={'texture':None,'frame':name,'duration':ms,'origin':[pivot[0]/canvas[0],pivot[1]/canvas[1]],'scale':scale,'sourceSize':canvas,'sourceRect':[box[0],box[1],box[2]-box[0],box[3]-box[1]],'sourceFacing':'right','authoredFlip':False,'width':canvas[0],'height':canvas[1],'file':f'{PREFIX}/{output.as_posix()}'}
  qa['sourceFiles'].append({'path':file.relative_to(ROOT).as_posix(),'output':target.relative_to(ROOT).as_posix(),'sha256':sha(filebytes),'pixelSha256':sha(im.tobytes()),'alphaBounds':list(box)})
  all_source_paths.append(file)
  return {'name':name,'record':rec,'image':im,'crop':im.crop(box),'box':box,'file':file}

 def emit(entries,key,kind):
  summaries=[]
  for page_index,page in enumerate(pack(entries)):
   texture=f'barrier-mage-{key}-{page_index}'
   width=p2(max(x+e['crop'].width+PAD for e,x,y in page['entries']));height=p2(max(y+e['crop'].height+PAD for e,x,y in page['entries']))
   assert width<=SIZE and height<=SIZE
   sheet=Image.new('RGBA',(width,height));atlas={'frames':{},'meta':{'app':'IdleSavior lossless alpha trim; source pivots retained','image':texture+'.png','size':{'w':width,'h':height},'scale':'1'}}
   for e,x,y in page['entries']:
    w,h=e['crop'].size;assert x+w+PAD<=width and y+h+PAD<=height
    sheet.paste(e['crop'],(x,y));cut=sheet.crop((x,y,x+w,y+h));assert cut.tobytes()==e['crop'].tobytes()
    rec=e['record'];rec['texture']=texture;rec['rect']=[x,y,w,h];bx,by,_,_=e['box']
    atlas['frames'][e['name']]={'frame':{'x':x,'y':y,'w':w,'h':h},'rotated':False,'trimmed':True,'spriteSourceSize':{'x':bx,'y':by,'w':w,'h':h},'sourceSize':{'w':rec['width'],'h':rec['height']},'pivot':{'x':rec['origin'][0],'y':rec['origin'][1]}}
    rebuilt=Image.new('RGBA',e['image'].size);rebuilt.paste(cut,(bx,by))
    sourcepixels=e['image'].load();targetpixels=rebuilt.load()
    for yy in range(e['image'].height):
     for xx in range(e['image'].width):
      if sourcepixels[xx,yy][3]:assert sourcepixels[xx,yy]==targetpixels[xx,yy]
   img=DEST/'atlases'/(texture+'.png');img.parent.mkdir(parents=True,exist_ok=True);sheet.save(img);dump(img.with_suffix('.json'),atlas)
   with Image.open(img) as check:
    check.load()
    for e,x,y in page['entries']:
     w,h=e['crop'].size;assert check.crop((x,y,x+w,y+h)).tobytes()==e['crop'].tobytes()
   manifest={'texture':texture,'png':f'{PREFIX}/atlases/{texture}.png','atlas':f'{PREFIX}/atlases/{texture}.json','resourceType':kind,'frames':atlas['frames']}
   if kind=='body':manifest['variant']=key
   else:manifest['effects']=sorted(set(e['effect'] for e,x,y in page['entries']))
   data['atlases'].append(manifest)
   summary={'texture':texture,'resourceType':kind,'size':[width,height],'frames':len(page['entries']),'decodedBytes':width*height*4,'pngBytes':img.stat().st_size,'sha256':sha(img.read_bytes())}
   qa['atlases'].append(summary);summaries.append(summary)
  return summaries

 for column,v in enumerate(spec['variants']):
  key=v['id'];entries=[];actions={};clips={}
  for state in spec['states']:
   name=state['id'];anim=load(SRC/'data/body'/key/(name+'.animation.json'))
   files=[SRC/p for p in anim['source_master_frames']];times=anim['frame_durations_ms']
   assert len(files)==state['n']==anim['frame_count'];assert times==state['frame_durations_ms'];assert len(times)==len(files)
   assert set(files)==set((SRC/'frames'/key/name).glob('*.png'))
   actions[name]=[];clips[name]={'loop':bool(anim['loop']),'holdLast':bool(anim['hold_last_frame']),'duration':sum(times),'frameCount':len(files),'impactFrame':None}
   for index,(file,ms) in enumerate(zip(files,times)):
    e=entry(file,f'{key}/{name}/{index:02d}',ms,[384,384],PIVOT,Path('body')/key/name/f'{index:02d}.png',1)
    actions[name].append(e['record']);entries.append(e)
  summaries=emit(entries,key,'body')
  idle=next(e for e in entries if e['name']==key+'/idle/00');b=bounds(idle['image'],32)
  registered=next(x for x in registration if x['frame']==f'frames/{key}/idle/idle_00.png');cal=calibration[registered['calibration_key']]
  assert abs(cal['body_height']*registered['fixed_scale']-190)<1e-7
  native_hair_y=cal['hair_top_y'];hair_y=registered['placed_xy'][1]+(native_hair_y-registered['native_bbox'][1])*registered['fixed_scale']
  source_body_height=190;scale=WORLD_HEIGHT/source_body_height
  idle_bounds={'left':(b[0]-192)*scale,'top':(b[1]-360)*scale,'right':(b[2]-192)*scale,'bottom':(b[3]-360)*scale,'width':(b[2]-b[0])*scale,'height':(b[3]-b[1])*scale}
  data['variants'][key]={'key':key,'job':'barrier_mage','tiers':v['tiers'],'label':v['ko'],'texture':actions['idle'][0]['texture'],'actions':actions,'clips':clips,'effects':{},'displayScale':scale,'baseSize':130,'sourceVisibleHeight':source_body_height,'actualIdleAlphaHeight':b[3]-b[1],'sourceIdleAlphaBounds':list(b),'sourceHairTopY':hair_y,'scaleBasis':'supplier source/calibration.json body_height * fixed_scale = 190; excludes crown','nameplateHeight':-idle_bounds['top']+14,'idleBounds':idle_bounds,'portrait':f'{PREFIX}/body/{key}/idle/00.png','sourceFrameSize':[384,384],'footPivot':PIVOT}
  qa['variants'].append({'key':key,'tiers':v['tiers'],'motions':len(actions),'frameCount':len(entries),'sourceBodyHeightExcludingCrown':source_body_height,'actualIdleAlphaHeight':b[3]-b[1],'sourceHairTopY':hair_y,'sourceCalibration':cal,'sourceIdleRegistration':registered,'displayScale':scale,'targetBodyHeightExcludingCrown':WORLD_HEIGHT,'actualAlphaWorldHeight':idle_bounds['height'],'atlases':summaries})
  qa['bodyFrames']+=len(entries);contact.alpha_composite(idle['image'],(column*384,0));draw.text((column*384+14,392),key,fill='white')

 fxentries=[]
 for index,fx in enumerate(spec['effects']):
  key=fx['id'];anim=load(SRC/'data/effects'/key/(key+'.animation.json'));files=[SRC/p for p in anim['source_master_frames']];times=anim['frame_durations_ms']
  assert len(files)==16==anim['frame_count'];assert times==[40]*16
  assert set(files)==set((SRC/'effects'/key).glob('*.png'))
  frames=[];own=[]
  for i,(file,ms) in enumerate(zip(files,times)):
   e=entry(file,f'effects/{key}/{i:02d}',ms,[256,256],FX_PIVOT,Path('effects')/key/f'{i:02d}.png',1.5);e['effect']=key
   frames.append(e['record']);own.append(e);fxentries.append(e)
  clip={'id':key,'label':fx['ko'],'motion':fx['motion'],'frames':frames,'duration':sum(times),'loop':bool(anim['loop']),'holdLast':bool(anim['hold_last_frame']),'sourceCanvas':[256,256],'pivot':FX_PIVOT,'hitCenter':spec['effect_hit_center'],'scale':1.5,'frameCount':len(frames),'registeredSkillName':None}
  data['effectClips'][key]=clip
  data['effects'][key]={**clip,'actions':{'play':frames},'clips':{'play':{'loop':False,'holdLast':False,'duration':sum(times),'frameCount':len(frames)}}}
  qa['effects'].append({'id':key,'motion':fx['motion'],'frames':len(frames),'frameDurations':times,'duration':sum(times),'sourcePivot':FX_PIVOT,'effectScaleToNative384Body':1.5});qa['effectFrames']+=len(frames)
  fxcontact.alpha_composite(own[7]['image'],((index%4)*256,(index//4)*290));fxdraw.text(((index%4)*256+6,(index//4)*290+262),key,fill='white')
 emit(fxentries,'effects','effect')
 qa['duplicateRGBAFrames']=[v for v in rgba_hashes.values() if len(v)>1];qa['duplicateAlphaFrames']=[v for v in alpha_hashes.values() if len(v)>1]
 assert qa['bodyFrames']==348 and qa['effectFrames']==128
 assert not qa['duplicateRGBAFrames'] and not qa['duplicateAlphaFrames']
 qa['uniqueMasterRGBA']=len(rgba_hashes);qa['uniqueMasterAlpha']=len(alpha_hashes);qa['nativeSizeBody']=[384,384];qa['nativeSizeEffects']=[256,256]
 qa['atlasCount']=len(data['atlases']);qa['allDecodedBytes']=sum(a['decodedBytes'] for a in qa['atlases']);qa['maxTextureSize']=max(max(a['size']) for a in qa['atlases']);qa['effectDecodedBytes']=sum(a['decodedBytes'] for a in qa['atlases'] if a['resourceType']=='effect')
 qa['perVariantDecodedBytesWithAllEffects']={v['key']:sum(a['decodedBytes'] for a in v['atlases'])+qa['effectDecodedBytes'] for v in qa['variants']}
 qa['lazyPerVariant']=True;qa['overallPass']=True
 dump(DEST/'runtime-data.json',data)
 js='/* Supplied native PNG pixels retained. Visual data only; no combat authority. */\n(function(root){root.BarrierMageData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';if(typeof module!=="undefined"&&module.exports)module.exports=root.BarrierMageData;})(globalThis);\n'
 (ROOT/'barrier-mage-data.js').write_text(js,encoding='utf-8')
 dump(REPORT/'packaging-qa.json',qa);contact.convert('RGB').save(REPORT/'three-appearances.png');fxcontact.convert('RGB').save(REPORT/'eight-effects.png')
 shutil.copyfile(SRC/'source/spec.json',DEST/'supplier-spec.json');shutil.copyfile(SRC/'data/coordinates.json',DEST/'supplier-coordinates.json')
 print(json.dumps({k:qa[k] for k in ['bodyFrames','effectFrames','iconCount','atlasCount','allDecodedBytes','perVariantDecodedBytesWithAllEffects','maxTextureSize','overallPass']},ensure_ascii=False))
if __name__=='__main__':main()
