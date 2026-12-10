import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Store} from '../src/store.js';
import {DEFAULT_BRAND,validateBrand} from '../src/branding.js';

test('agency branding survives independent server restarts with the same SQLite file',{timeout:30000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'agency-brand-'));const dbPath=join(dir,'test.sqlite');
 const brand=validateBrand({...DEFAULT_BRAND,businessName:'Pilot Agency',productName:'Pilot Reports',supportEmail:'pilot@example.org'});
 const store=new Store(dbPath);
 store.db.prepare('INSERT INTO brand_settings(id,body) VALUES (1,?)').run(JSON.stringify(brand));
 store.close();
 const port=32000+Math.floor(Math.random()*20000);const url=`http://127.0.0.1:${port}/api/branding`;
 async function runOnce(){
  const child=spawn(process.execPath,['src/server.js'],{env:{...process.env,DB_PATH:dbPath,HOST:'127.0.0.1',PORT:String(port),COOKIE_SECURE:'false'},stdio:'ignore'});
  try{
   for(let i=0;i<80;i++){
    if(child.exitCode!==null)throw new Error('Server exited unexpectedly');
    try{const response=await fetch(url,{signal:AbortSignal.timeout(1000)});if(response.ok)return (await response.json()).branding;}catch{}
    await new Promise(done=>setTimeout(done,60));
   }
   throw new Error('Server did not start');
  }finally{if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}}
 }
 try{assert.deepEqual(await runOnce(),brand);assert.deepEqual(await runOnce(),brand);}
 finally{rmSync(dir,{recursive:true,force:true});}
});
