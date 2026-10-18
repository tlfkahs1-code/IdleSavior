'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{Economy}=require('./economy.cjs');
const BossTiming=require('./boss-attempt-config.cjs');
const mime={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.json':'application/json; charset=utf-8','.woff2':'font/woff2','.webm':'video/webm','.mp4':'video/mp4'};
// Video requests use a bounded file stream; other static responses keep their existing path.
function videoRange(header,size){
 if(typeof header!=='string'||size===0)return null;
 const match=/^bytes=(\d*)-(\d*)$/i.exec(header.trim());if(!match||(!match[1]&&!match[2]))return null;
 const first=match[1]?Number(match[1]):null,last=match[2]?Number(match[2]):null;
 if(first!==null&&!Number.isSafeInteger(first)||last!==null&&!Number.isSafeInteger(last))return null;
 if(first===null)return last>0?{start:Math.max(0,size-last),end:size-1}:null;
 if(first>=size||last!==null&&last<first)return null;
 return {start:first,end:last===null?size-1:Math.min(last,size-1)};
}
function sendVideo(req,res,file,type,send){
 fs.stat(file,(err,stat)=>{
  if(err||!stat.isFile())return send(res,404,{error:'찾을 수 없습니다'});
  const headers={'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
  // HTTP Range applies to GET. HEAD describes the complete representation without opening a stream.
  const requested=req.method==='GET'&&req.headers.range!==undefined,range=requested?videoRange(req.headers.range,stat.size):null;
  if(requested&&!range){res.writeHead(416,{...headers,'Content-Range':'bytes */'+stat.size,'Content-Length':0});return res.end();}
  const status=range?206:200;headers['Content-Length']=range?range.end-range.start+1:stat.size;
  if(range)headers['Content-Range']='bytes '+range.start+'-'+range.end+'/'+stat.size;
  if(req.method==='HEAD'||stat.size===0){res.writeHead(status,headers);return res.end();}
  const stream=fs.createReadStream(file,range||undefined);
  res.once('close',()=>stream.destroy());
  stream.once('error',error=>{if(res.destroyed)return;if(res.headersSent)res.destroy(error);else send(res,404,{error:'찾을 수 없습니다'});});
  stream.once('open',()=>{if(res.destroyed){stream.destroy();return;}res.writeHead(status,headers);stream.pipe(res);});
 });
}
function createGameServer({root=__dirname,dataFile=path.join(root,'data','farming-v2.sqlite'),game=new Economy(dataFile)}={}){
 const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
 const readJSON=async req=>{const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>65536)throw Object.assign(Error('요청이 너무 큽니다'),{status:413});chunks.push(chunk);}let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('올바른 JSON 요청을 보내주세요');}if(!data||typeof data!=='object'||Array.isArray(data))throw Error('잘못된 요청입니다');return data;};
 const server=http.createServer(async(req,res)=>{try{
  const port=server.address()?.port||4177,url=new URL(req.url,'http://127.0.0.1:'+port);
  if(url.pathname.startsWith('/api/')){
   let token=req.headers.cookie?.match(/(?:^|;\s*)ninth_session=([a-f0-9]{64})/)?.[1],owner=game.owner(token);
   if(req.method==='GET'&&url.pathname==='/api/state'){if(!owner){token=game.token();owner=game.owner(token);res.setHeader('Set-Cookie','ninth_session='+token+'; HttpOnly; SameSite=Strict; Path=/');}return send(res,200,game.get(owner,{sessionId:token,executionId:req.headers['x-game-execution']}));}
   if(!owner)return send(res,401,{error:'세션을 먼저 열어주세요'});
   if(req.method==='GET'&&url.pathname==='/api/skills')return send(res,200,game.skills(owner,url.searchParams.has('hero')?url.searchParams.get('hero'):undefined));
   if(req.method==='GET'&&url.pathname==='/api/items')return send(res,200,game.inventory(owner,Object.fromEntries(url.searchParams)));
   if(req.method==='GET'&&url.pathname==='/api/item-compare')return send(res,200,game.compare(owner,url.searchParams.get('item'),url.searchParams.get('hero')));
   if(req.method==='POST'&&['/api/action','/api/quote','/api/auto-dismantle-preview'].includes(url.pathname)){
    const origins=['http://127.0.0.1:'+port,'http://localhost:'+port];if(!origins.includes(req.headers.origin)||!req.headers['content-type']?.startsWith('application/json'))return send(res,403,{error:'요청 출처가 올바르지 않습니다'});
    const data=await readJSON(req);if(data.args!==undefined&&(!data.args||typeof data.args!=='object'||Array.isArray(data.args)))throw Error('작업 인자가 올바르지 않습니다');return send(res,200,url.pathname==='/api/auto-dismantle-preview'?game.autoDismantlePreview(owner,data):url.pathname==='/api/quote'?game.quote(owner,data):game.action(owner,data.key,data.type,data.args,{sessionId:token,executionId:req.headers['x-game-execution']}));
   }
   return send(res,404,{error:'요청을 찾을 수 없습니다'});
  }
  if(!['GET','HEAD'].includes(req.method))return send(res,405,{error:'허용되지 않은 요청입니다'});
  const name=decodeURIComponent(url.pathname),file=path.resolve(root,'.'+((name==='/'||name==='/index.html')?'/game-v2.html':name));
  if(!file.startsWith(root+path.sep)||/^\/(?:data|backups|work)(?:\/|$)/.test(name)||!mime[path.extname(file)])return send(res,404,{error:'찾을 수 없습니다'});
  const ext=path.extname(file);if(ext==='.webm'||ext==='.mp4')return sendVideo(req,res,file,mime[ext],send);
  fs.readFile(file,(err,data)=>{if(err)return send(res,404,{error:'찾을 수 없습니다'});res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);});
 }catch(error){if(!res.headersSent)send(res,error.status||400,{error:error.message});else res.end();}});
 let bossWatchdog;server.on('listening',()=>{if(typeof game.sweepBossAttempts==='function'){bossWatchdog=setInterval(()=>{try{game.sweepBossAttempts();}catch(error){server.emit('boss-watchdog-error',error);}},BossTiming.sweepIntervalMs);bossWatchdog.unref();}});
 server.on('close',()=>{clearInterval(bossWatchdog);game.close();});return server;
}
module.exports={createGameServer};
if(require.main===module)createGameServer().listen(4177,'127.0.0.1',()=>console.log('IdleSavior · http://127.0.0.1:4177/'));
