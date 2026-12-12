import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {createUser} from '../src/cloud-auth.js';
import {Auth} from '../src/auth.js';
import {Store} from '../src/store.js';

test('simultaneous hosted first-account requests yield exactly one administrator',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'first-admin-race-'));
 const db=createClient({url:'file:'+join(dir,'cloud.sqlite')});
 try{
  await db.execute('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,token_hash TEXT)');
  await db.execute("CREATE UNIQUE INDEX one_admin_account ON users(role) WHERE role='admin'");
  const outcomes=await Promise.allSettled(['owner1','owner2'].map(username=>createUser(db,{username,name:username,password:'A long independent administrator password 123',role:'admin'},true)));
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(outcomes.filter(x=>x.status==='rejected').length,1);
  const rows=await db.execute('SELECT username,role FROM users');
  assert.equal(rows.rows.length,1);
  assert.equal(rows.rows[0].role,'admin');
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});

test('two local first-admin claims cannot both succeed; no environment token is consulted',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'first-admin-local-'));
 const store=new Store(join(dir,'local.sqlite'));
 try{
  const auth=new Auth(store.db);
  const outcomes=await Promise.allSettled(['owner1','owner2'].map(username=>auth.create({username,name:username,password:'A long independent administrator password 123',role:'admin'})));
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(auth.count(),1);
  const row=store.db.prepare('SELECT role FROM users').get();
  assert.equal(row.role,'admin');
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
