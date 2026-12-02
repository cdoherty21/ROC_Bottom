'use strict';
// play3d.js is an ES module (imports the bundled three.js); `node --check` needs an .mjs name to parse it as one.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'roc3d-'));
try{
  for(const name of ['play3d.js','vendor/three.module.min.js']){const out=path.join(dir,path.basename(name).replace(/\.js$/,'.mjs'));fs.copyFileSync(name,out);execFileSync(process.execPath,['--check',out]);}
  const src=fs.readFileSync('play3d.js','utf8');
  if(!src.includes("from '/vendor/three.module.min.js'"))throw Error('play3d.js must import the locally bundled three.js');
  if(/https?:\/\//.test(src.replace(/\/\/.*$/gm,'')))throw Error('play3d.js must not reference external URLs (offline play)');
  console.log('3D module syntax and offline-import checks passed');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
