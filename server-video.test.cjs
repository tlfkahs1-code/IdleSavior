/* HTTP video delivery against disposable files and a stub economy; no database or saves. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {createGameServer}=require('./server-v2.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'idle-video-http-')),bytes=Buffer.from('0123456789abcdef');
let closed=false,apiCalls=0,checks=0;const game={owner:()=>{apiCalls++;return undefined;},close(){closed=true;}};
for(const name of ['clip.webm','clip.mp4'])fs.writeFileSync(path.join(root,name),bytes);
fs.writeFileSync(path.join(root,'empty.mp4'),Buffer.alloc(0));fs.writeFileSync(path.join(root,'game-v2.html'),'<main>existing</main>');
fs.mkdirSync(path.join(root,'data'));fs.writeFileSync(path.join(root,'data','private.mp4'),bytes);
const server=createGameServer({root,game});
const request=(pathname,method='GET',range)=>new Promise((resolve,reject)=>{
 const req=http.request({hostname:'127.0.0.1',port:server.address().port,path:pathname,method,headers:range===undefined?{}:{Range:range}},res=>{
  const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));res.on('error',reject);
 });req.on('error',reject);req.end();
});
function check(value,expected){assert.deepEqual(value,expected);checks++;}
(async()=>{
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  for(const [name,type]of [['clip.webm','video/webm'],['clip.mp4','video/mp4']]){
   const full=await request('/'+name);check(full.status,200);check(full.headers['content-type'],type);check(full.headers['accept-ranges'],'bytes');check(full.headers['content-length'],'16');check(full.body,bytes);
   const part=await request('/'+name,'GET','bytes=2-5');check(part.status,206);check(part.headers['content-range'],'bytes 2-5/16');check(part.headers['content-length'],'4');check(part.body,bytes.subarray(2,6));
   const head=await request('/'+name,'HEAD');check(head.status,200);check(head.headers['content-type'],type);check(head.headers['content-length'],'16');check(head.body.length,0);
  }
  for(const [range,start,end]of [['bytes=12-',12,15],['bytes=-4',12,15],['bytes=-99',0,15],['bytes=12-99',12,15],['bytes=0-0',0,0]]){
   const res=await request('/clip.webm','GET',range);check(res.status,206);check(res.headers['content-range'],`bytes ${start}-${end}/16`);check(res.body,bytes.subarray(start,end+1));
  }
  for(const range of ['bytes=16-','bytes=9-2','bytes=-0','bytes=-','nibbles=0-1','bytes=0-1,4-5','bytes=9007199254740992-','invalid']){
   const res=await request('/clip.mp4','GET',range);check(res.status,416);check(res.headers['content-range'],'bytes */16');check(res.headers['accept-ranges'],'bytes');check(res.body.length,0);
  }
  const rangedHead=await request('/clip.webm','HEAD','bytes=2-5');check(rangedHead.status,200);check(rangedHead.headers['content-length'],'16');check(rangedHead.body.length,0);
  const empty=await request('/empty.mp4');check(empty.status,200);check(empty.headers['content-length'],'0');check(empty.body.length,0);
  const emptyRange=await request('/empty.mp4','GET','bytes=0-');check(emptyRange.status,416);check(emptyRange.headers['content-range'],'bytes */0');
  for(const pathname of ['/missing.webm','/missing.mp4','/data/private.mp4','/../private.mp4'])check((await request(pathname)).status,404);
  const html=await request('/','GET','bytes=0-2');check(html.status,200);check(html.body.toString(),'<main>existing</main>');check(html.headers['accept-ranges'],undefined);
  check((await request('/clip.webm','POST')).status,405);check(apiCalls,0);
 }finally{
  await new Promise(resolve=>server.close(resolve));
  // Only delete the verified, process-owned disposable fixture directory.
  assert(root.startsWith(path.join(os.tmpdir(),'idle-video-http-')));fs.rmSync(root,{recursive:true,force:true});
 }
 check(closed,true);console.log('server-video: '+checks+' HTTP MIME, range, HEAD, empty/missing file and legacy response checks passed; no database used');
})().catch(error=>{console.error(error);process.exitCode=1;});
