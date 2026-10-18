const {createGameServer}=require('./server-v2.cjs');
createGameServer().listen(4177,'127.0.0.1',()=>console.log('IdleSavior · http://127.0.0.1:4177/'));
