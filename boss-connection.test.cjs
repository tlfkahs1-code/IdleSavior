'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{randomUUID}=require('node:crypto');
const lines=fs.readFileSync(path.join(__dirname,'farming-app.js'),'utf8').split(/\r?\n/);
const production=prefix=>{const matches=lines.filter(line=>line.startsWith(prefix));assert.equal(matches.length,1,'actual production source: '+prefix);return matches[0];};
function fixture(responses=[]){
 const calls=[],accepted=[],listeners={},connection={textContent:''};
 const sandbox={crypto:{randomUUID},Headers,AbortController,setTimeout,clearTimeout,document:{hidden:false},accepted,connection,listeners,
  fetch:async(url,options={})=>{calls.push({url,...options,headers:Object.fromEntries(new Headers(options.headers))});const next=responses.shift()||{status:200,bossAttempt:null};return {ok:next.status===200,status:next.status,json:async()=>next};},
  addEventListener:(name,handler)=>{listeners[name]=handler;},
  $:()=>connection
 };
 vm.createContext(sandbox);
 vm.runInContext("let busy=false,polling=false,bossAttemptState=null,activeTab='battle';function accept(data){accepted.push(data);bossAttemptState=data.bossAttempt||null;}\n"+
  [production('const executionId='),production('async function request('),production('async function poll('),production("addEventListener('pagehide'")].join('\n'),sandbox);
 return {calls,accepted,listeners,connection,execute:source=>vm.runInContext(source,sandbox),get id(){return vm.runInContext('executionId',sandbox);},active(){vm.runInContext('bossAttemptState={status:"ACTIVE",attemptId:"test-attempt",executionId};',sandbox);}};
}
test('every new page gets a different in-memory execution ID and requests keep original headers',async()=>{
 const first=fixture(),second=fixture();assert.notEqual(first.id,second.id);
 await first.execute("request('/api/state',{headers:{'Content-Type':'application/json'}})");
 assert.equal(first.calls[0].headers['x-game-execution'],first.id);assert.equal(first.calls[0].headers['content-type'],'application/json');
});
test('ordinary state polling is GET and does not create a boss heartbeat',async()=>{
 const ctx=fixture();await ctx.execute('poll()');assert.equal(ctx.calls.length,1);assert.equal(ctx.calls[0].url,'/api/state');assert.equal(ctx.calls[0].method,undefined);
});
test('visible active battle polling sends an attempt-scoped heartbeat through the existing API',async()=>{
 const ctx=fixture();ctx.active();await ctx.execute('poll()');assert.equal(ctx.calls.length,1);assert.equal(ctx.calls[0].url,'/api/action');
 const body=JSON.parse(ctx.calls[0].body);assert.equal(body.type,'boss-attempt');assert.equal(body.args.verb,'heartbeat');assert.equal(body.args.attemptId,'test-attempt');assert(body.key);
 assert.equal(ctx.calls[0].headers['x-game-execution'],ctx.id);
});
test('hidden page, unrelated screen and another execution do not maintain the attempt',async()=>{
 for(const condition of ["document.hidden=true;","activeTab='school';","bossAttemptState.executionId='other-page';"]){
  const ctx=fixture();ctx.active();ctx.execute(condition);await ctx.execute('poll()');assert.equal(ctx.calls[0].url,'/api/state');
 }
 const drawer=fixture();drawer.active();drawer.execute("activeTab='inventory';globalThis.BattleSidePanel={isBattleVisible:()=>true};");await drawer.execute('poll()');assert.equal(drawer.calls[0].url,'/api/action','read-only battle drawer still belongs to the same visible battle');
});
test('a rejected late heartbeat fetches the immutable result instead of looping on failed heartbeats',async()=>{
 const ctx=fixture([{status:400,error:'expired'},{status:200,bossAttempt:{status:'DEFEAT',resultReason:'connection_timeout'}}]);ctx.active();await ctx.execute('poll()');
 assert.deepEqual(ctx.calls.map(call=>call.url),['/api/action','/api/state']);assert.equal(ctx.accepted.length,1);assert.equal(ctx.accepted[0].bossAttempt.status,'DEFEAT');
});
test('page exit sends a best-effort authenticated disconnect with keepalive; completed battles send none',()=>{
 const ctx=fixture();ctx.active();ctx.listeners.pagehide();assert.equal(ctx.calls.length,1);assert.equal(ctx.calls[0].keepalive,true);assert.equal(ctx.calls[0].headers['x-game-execution'],ctx.id);assert.equal(JSON.parse(ctx.calls[0].body).args.verb,'disconnect');
 const ended=fixture();ended.active();ended.execute("bossAttemptState.status='VICTORY';");ended.listeners.pagehide();assert.equal(ended.calls.length,0);
});
