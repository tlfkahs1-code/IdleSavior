'use strict';
// A disposable local account for checking the new-account-only tutorial.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('../economy.cjs'),{createGameServer}=require('../server-v2.cjs');
const port=Number(process.env.IDLESAVIOR_DEMO_PORT??4187);
if(!Number.isSafeInteger(port)||port<0||port>65535||port===4177)throw Error('별도 검증 포트를 사용하세요. 실제 4177 서버는 사용하지 않습니다.');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-professor-demo-')),game=new Economy(path.join(folder,'demo.sqlite')),server=createGameServer({game});
let closing=false;
function cleanup(){const resolved=path.resolve(folder),temp=path.resolve(os.tmpdir())+path.sep;if(!resolved.startsWith(temp)||!path.basename(resolved).startsWith('idlesavior-professor-demo-'))throw Error('검증 폴더 경로를 확인하세요.');fs.rmSync(resolved,{recursive:true,force:true});}
function stop(){if(closing)return;closing=true;server.close(()=>{cleanup();process.exit(0);});}
server.once('error',error=>{game.close();cleanup();console.error(error.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{console.log('정준권 교수 모의전 검증용 · http://127.0.0.1:'+server.address().port+'/');console.log('새 임시 계정입니다. 실제 계정과 4177 서버를 사용하지 않습니다. Ctrl+C로 종료하면 임시 계정이 삭제됩니다.');});
process.once('SIGINT',stop);process.once('SIGTERM',stop);
