"""Lossless Fighter frame atlas assembly. Never executes supplier code."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, shutil, hashlib, math
ROOT=Path(__file__).resolve().parent.parent
SRC=ROOT/'work/fighter-evolution-v1/IdleSavior_Fighter_Evolution_18Motions_SkillVFX_v1'
DEST=ROOT/'assets/fighter-evolution-v1'
REPORT=ROOT/'outputs/fighter-apply-20261018'
PREFIX='assets/fighter-evolution-v1'
SIZE=2048
PAD=2
PIVOT=[192,360]
def dump(p,x):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def sha(b):return hashlib.sha256(b).hexdigest()
def alpha_bounds(im,threshold=0):return im.getchannel('A').point(lambda a:255 if a>threshold else 0).getbbox()
def pack(entries):
 pages=[]
 for e in sorted(entries,key=lambda q:(-q['crop'].height,-q['crop'].width,q['name'])):
  w,h=e['crop'].size; placed=False
  for page in pages:
   for shelf in page['shelves']:
    if h+PAD*2<=shelf['height'] and shelf['x']+w+PAD<=SIZE:
     e['place']=(len(pages)-1,0,0) # replaced with actual page index below
     x,y=shelf['x'],shelf['y'];shelf['x']+=w+PAD*2
     page['entries'].append((e,x,y));placed=True;break
   if placed:break
   y=page['next_y']
   if y+h+PAD<=SIZE:
    shelf={'x':w+PAD*3,'y':y,'height':h+PAD*2}
    page['shelves'].append(shelf);page['entries'].append((e,PAD,y));page['next_y']+=h+PAD*2;placed=True;break
  if not placed:
   pages.append({'shelves':[{'x':w+PAD*3,'y':PAD,'height':h+PAD*2}],'entries':[(e,PAD,PAD)],'next_y':h+PAD*3})
 return pages
def main():
 spec=json.loads((SRC/'source/spec.json').read_text(encoding='utf-8-sig'))
 DEST.mkdir(parents=True,exist_ok=True);REPORT.mkdir(parents=True,exist_ok=True)
 data={'version':'fighter-evolution-v1-20261018','job':'monk','sourceCanvas':[384,384],'pivot':PIVOT,'effects':{},'hasAuthoredEffects':False,'atlases':[],'variants':{}}
 qa={'supplierScriptsExecuted':False,'frameCount':0,'nativeFrameSize':[384,384],'pivot':PIVOT,'pixelResampling':False,'sourceCopiesByteIdentical':True,'atlasCropsRGBAIdentical':True,'vfxImageCount':0,'variants':[],'sourceFiles':[]}
 contact=Image.new('RGBA',(384*5,420),'#172333');draw=ImageDraw.Draw(contact)
 for column,v in enumerate(spec['variants']):
  key=v['id'];entries=[];actions={};clips={}
  for state in spec['states']:
   name=state['id'];files=sorted((SRC/'frames'/key/name).glob('*.png'))
   assert len(files)==state['n'],(key,name,len(files),state['n'])
   times=state['frame_durations_ms'];assert len(times)==len(files)
   actions[name]=[]
   clips[name]={'loop':bool(state['loop']),'holdLast':bool(state['hold_last']),'duration':sum(times),'frameCount':len(files)}
   for index,(file,ms) in enumerate(zip(files,times)):
    im=Image.open(file).convert('RGBA');assert im.size==(384,384)
    box=alpha_bounds(im);assert box
    crop=im.crop(box);target=DEST/'body'/key/name/f'{index:02d}.png';target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(file,target)
    assert file.read_bytes()==target.read_bytes()
    rec={'texture':None,'frame':f'{key}/{name}/{index:02d}','duration':ms,'origin':[.5,.9375],'scale':1,'sourceSize':[384,384],'sourceRect':[box[0],box[1],box[2]-box[0],box[3]-box[1]],'sourceFacing':'right','authoredFlip':False,'width':384,'height':384}
    actions[name].append(rec);entries.append({'name':rec['frame'],'record':rec,'image':im,'crop':crop,'box':box,'file':file})
    qa['sourceFiles'].append({'path':str(file.relative_to(ROOT)),'output':str(target.relative_to(ROOT)),'sha256':sha(file.read_bytes())})
  pages=pack(entries);variant_atlases=[]
  for page_index,page in enumerate(pages):
   texture=f'fighter-evolution-{key}-{page_index}'
   height=min(SIZE,max(4,2**math.ceil(math.log2(page['next_y']+PAD))))
   sheet=Image.new('RGBA',(SIZE,height))
   atlas={'frames':{},'meta':{'app':'IdleSavior lossless alpha trim','image':texture+'.png','size':{'w':SIZE,'h':height},'scale':'1'}}
   for e,x,y in page['entries']:
    w,h=e['crop'].size;assert x+w+PAD<=SIZE and y+h+PAD<=height
    sheet.paste(e['crop'],(x,y))
    assert sheet.crop((x,y,x+w,y+h)).tobytes()==e['crop'].tobytes()
    record=e['record'];record['texture']=texture;record['rect']=[x,y,w,h]
    bx,by,_,_=e['box']
    atlas['frames'][e['name']]={'frame':{'x':x,'y':y,'w':w,'h':h},'rotated':False,'trimmed':True,'spriteSourceSize':{'x':bx,'y':by,'w':w,'h':h},'sourceSize':{'w':384,'h':384},'pivot':{'x':.5,'y':.9375}}
   img=DEST/'atlases'/(texture+'.png');img.parent.mkdir(parents=True,exist_ok=True);sheet.save(img);dump(img.with_suffix('.json'),atlas)
   manifest={'texture':texture,'png':f'{PREFIX}/atlases/{texture}.png','atlas':f'{PREFIX}/atlases/{texture}.json','variant':key,'frames':atlas['frames']}
   data['atlases'].append(manifest);variant_atlases.append({'texture':texture,'size':[SIZE,height],'frames':len(page['entries']),'decodedBytes':SIZE*height*4})
  idle=next(e for e in entries if e['name']==key+'/idle/00')
  b=alpha_bounds(idle['image'],32);visible=b[3]-b[1];scale=141.474/visible
  bounds={'left':(b[0]-192)*scale,'top':(b[1]-360)*scale,'right':(b[2]-192)*scale,'bottom':(b[3]-360)*scale,'width':(b[2]-b[0])*scale,'height':visible*scale}
  data['variants'][key]={'key':key,'job':'monk','tiers':v['tiers'],'label':v['ko'],'texture':actions['idle'][0]['texture'],'actions':actions,'clips':clips,'effects':{},'displayScale':scale,'baseSize':130,'sourceVisibleHeight':visible,'nameplateHeight':155.474,'idleBounds':bounds,'portrait':f'{PREFIX}/body/{key}/idle/00.png','sourceFrameSize':[384,384],'footPivot':PIVOT}
  contact.alpha_composite(idle['image'],(column*384,0));draw.text((column*384+18,390),key,fill='white')
  qa['variants'].append({'key':key,'tiers':v['tiers'],'motions':len(actions),'frameCount':len(entries),'actualIdleHeight':visible,'displayScale':scale,'atlases':variant_atlases})
  qa['frameCount']+=len(entries)
 assert qa['frameCount']==580
 dump(DEST/'runtime-data.json',data)
 js='/* Generated from supplied original 384px PNGs. No combat authority. */\n(function(root){root.FighterEvolutionData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';if(typeof module!=="undefined"&&module.exports)module.exports=root.FighterEvolutionData;})(globalThis);\n'
 (ROOT/'fighter-evolution-data.js').write_text(js,encoding='utf-8')
 qa['atlasCount']=len(data['atlases']);qa['allBandsDecodedBytes']=sum(a['decodedBytes'] for v in qa['variants'] for a in v['atlases']);qa['lazyPerVariant']=True;qa['overallPass']=True
 dump(REPORT/'packaging-qa.json',qa);contact.convert('RGB').save(REPORT/'five-appearances.png')
 print(json.dumps({k:qa[k] for k in ['frameCount','atlasCount','allBandsDecodedBytes','overallPass']}))
if __name__=='__main__':main()
