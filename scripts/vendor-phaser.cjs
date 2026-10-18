'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),pkg=require('phaser/package.json');
if(pkg.version!=='3.90.0')throw Error('Expected locked Phaser 3.90.0');
const source=path.dirname(require.resolve('phaser/package.json')),target=path.join(root,'vendor','phaser');
fs.mkdirSync(target,{recursive:true});
for(const [from,to] of [['dist/phaser.min.js','phaser.min.js'],['LICENSE.md','LICENSE.md']])fs.copyFileSync(path.join(source,from),path.join(target,to));
console.log('Vendored Phaser '+pkg.version+' for offline browser loading.');
