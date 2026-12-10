import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import handler from '../api/index.js';
import {database,execute,one,normalizeCloudSql} from '../src/cloud-db.js';
import {SCAN_LEASE_MS,recoverInterruptedScans,setScanProgress,finishScan,clearAuditsWhenIdle} from '../src/cloud-scan-lifecycle.js';
import {runCloudScan} from '../src/cloud-scan-runner.js';
import {DEFAULT_BRAND} from '../src/branding.js';
const dir=mkdtempSync(join(tmpdir(),'mm-vercel-test-'));
process.env.LIBSQL_URL='file:'+join(dir,'test.sqlite');
process.env.ADMIN_SETUP_TOKEN='a'.repeat(64);
const request=async(path,{method='GET',json,headers={}}={})=>{
 const req=Readable.from(json===undefined?[]:[Buffer.from(JSON.stringify(json))]);req.url=path;req.method=method;req.headers={host:'test.example',...headers};req.socket={remoteAddress:'127.0.0.1'};
 const res={status:200,headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v},writeHead(status,headers={}){this.status=status;for(const [k,v] of Object.entries(headers))this.setHeader(k,v)},end(body){this.body=String(body||'')}};
 await handler(req,res);return {status:res.status,headers:res.headers,body:res.body,json:()=>JSON.parse(res.body)};
};
try{
 test('homepage survives unconfigured storage and API returns explicit 503 without API_TOKEN',async()=>{
  const saved=process.env.LIBSQL_URL;delete process.env.LIBSQL_URL;
  try{
   const homepage=await request('/?__path=');assert.equal(homepage.status,200);assert.match(homepage.body,/Audit, understand, and improve/);
   const feedback=await request('/scan-feedback.js?__path=scan-feedback.js');assert.equal(feedback.status,200);assert.match(feedback.body,/observeScanOutcomes/);
   const health=await request('/healthz?__path=healthz');assert.equal(health.status,503);assert.equal(health.json().status,'database-unconfigured');
   const status=await request('/api/auth/status?__path=api/auth/status');assert.equal(status.status,503);assert.match(status.json().error,/Database not configured/);
  }finally{process.env.LIBSQL_URL=saved;}
  const status=await request('/api/auth/status?__path=api/auth/status');assert.deepEqual(status.json(),{needsSetup:true,setupAvailable:true});
 });
 test('administrator bootstrap requires separate one-time secret but website login does not require API_TOKEN',async()=>{
  const base={username:'owner',password:'a very long password 123',name:'Owner'};
  const wrong=await request('/api/auth/setup?__path=api/auth/setup',{method:'POST',json:{...base,bootstrapToken:'wrong'}});assert.equal(wrong.status,401);
  const setup=await request('/api/auth/setup?__path=api/auth/setup',{method:'POST',json:{...base,bootstrapToken:process.env.ADMIN_SETUP_TOKEN}});
  assert.equal(setup.status,200,setup.body);assert.equal(setup.json().user.role,'admin');
  assert.ok(setup.headers['set-cookie'].includes('HttpOnly'));assert.ok(setup.headers['set-cookie'].includes('Secure'));
  const cookie=setup.headers['set-cookie'].split(';')[0],csrf=setup.json().csrf;
  assert.equal((await request('/api/me?__path=api/me',{headers:{cookie}})).json().user.username,'owner');
  assert.equal((await request('/api/audits?__path=api/audits',{headers:{cookie}})).json().audits.length,0);
  const withoutCsrf=await request('/api/profile?__path=api/profile',{method:'PATCH',json:{name:'Changed'},headers:{cookie}});assert.equal(withoutCsrf.status,403);
  const update=await request('/api/profile?__path=api/profile',{method:'PATCH',json:{name:'Changed'},headers:{cookie,'x-csrf-token':csrf}});assert.equal(update.status,200);
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',json:{username:base.username,password:base.password}});assert.equal(login.status,200,login.body);assert.equal(login.json().user.hasToken,false);
  const noSecondSetup=await request('/api/auth/setup?__path=api/auth/setup',{method:'POST',json:{...base,username:'attacker',bootstrapToken:process.env.ADMIN_SETUP_TOKEN}});assert.equal(noSecondSetup.status,409);
 });
 test('white-label profile persists in Turso-compatible storage and restricts edits to admin',async()=>{
  const initial=await request('/api/branding?__path=api/branding');
  assert.equal(initial.status,200);assert.equal(initial.json().branding.productName,DEFAULT_BRAND.productName);
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',headers:{'x-forwarded-for':'198.51.100.210'},json:{username:'owner',password:'a very long password 123'}});
  assert.equal(login.status,200,login.body);
  const headers={cookie:login.headers['set-cookie'].split(';')[0],'x-csrf-token':login.json().csrf};
  const brand={...DEFAULT_BRAND,businessName:'Acme Web Studio',productName:'Acme Audit Portal',primaryColor:'#124d39',accentColor:'#65400a',supportEmail:'help@acme.test'};
  assert.equal((await request('/api/branding?__path=api/branding',{method:'PUT',json:brand})).status,401);
  assert.equal((await request('/api/branding?__path=api/branding',{method:'PUT',headers:{cookie:headers.cookie},json:brand})).status,403);
  assert.equal((await request('/api/branding?__path=api/branding',{method:'PUT',headers,json:{...brand,logoDataUrl:'data:image/svg+xml;base64,PHN2Zz4='}})).status,400);
  const update=await request('/api/branding?__path=api/branding',{method:'PUT',headers,json:brand});
  assert.equal(update.status,200,update.body);
  assert.deepEqual((await request('/api/branding?__path=api/branding')).json().branding,brand);
  assert.match(normalizeCloudSql('SELECT body FROM brand_settings WHERE id=1'),/mm_audit\.brand_settings/);
  const db=await database();
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const id='abcd1234-0000-4000-8000-123456789abc';
  await execute(db,'INSERT INTO audits(id,body) VALUES (?,?)',[id,JSON.stringify({id,url:'https://example.org/',ownerId:owner.id,state:'complete',createdAt:new Date().toISOString(),findings:[],incomplete:[],manual:{}})]);
  const report=await request('/api/audits/'+id+'/report.html?__path=api/audits/'+id+'/report.html',{headers});
  assert.equal(report.status,200);assert.match(report.body,/Acme Audit Portal report/);assert.match(report.body,/Acme Web Studio/);
  const user=await request('/api/customers?__path=api/customers',{method:'POST',headers,json:{username:'branding_customer',name:'Branding Customer',password:'sample test password 12345'}});
  assert.equal(user.status,201,user.body);
  const customerLogin=await request('/api/auth/login?__path=api/auth/login',{method:'POST',headers:{'x-forwarded-for':'198.51.100.211'},json:{username:'branding_customer',password:'sample test password 12345'}});
  assert.equal(customerLogin.status,200);
  const customerHeaders={cookie:customerLogin.headers['set-cookie'].split(';')[0],'x-csrf-token':customerLogin.json().csrf};
  assert.equal((await request('/api/branding?__path=api/branding',{method:'PUT',headers:customerHeaders,json:DEFAULT_BRAND})).status,403);
  assert.equal((await request('/api/branding?__path=api/branding')).json().branding.businessName,'Acme Web Studio');
  assert.equal((await request('/brand-client.js?__path=brand-client.js')).status,200);
 });
 test('administrator saves allowed origins to persistent hosted settings and customers cannot edit them',async()=>{
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',headers:{'x-forwarded-for':'198.51.100.240'},json:{username:'owner',password:'a very long password 123'}});
  assert.equal(login.status,200);const headers={cookie:login.headers['set-cookie'].split(';')[0],'x-csrf-token':login.json().csrf};
  assert.equal((await request('/api/scan-settings?__path=api/scan-settings')).status,401);
  assert.equal((await request('/api/scan-settings?__path=api/scan-settings',{method:'PUT',headers:{cookie:headers.cookie},json:{allowedOrigins:['https://example.org']}})).status,403);
  assert.equal((await request('/api/scan-settings?__path=api/scan-settings',{method:'PUT',headers,json:{allowedOrigins:['https://example.org/']}})).status,400);
  const save=await request('/api/scan-settings?__path=api/scan-settings',{method:'PUT',headers,json:{allowedOrigins:['https://example.org']}});
  assert.equal(save.status,200,save.body);
  assert.deepEqual((await request('/api/scan-settings?__path=api/scan-settings',{headers})).json().settings.allowedOrigins,['https://example.org']);
  assert.deepEqual((await request('/api/audits?__path=api/audits',{headers})).json().allowedOrigins,['https://example.org']);
  const db=await database();assert.equal(JSON.parse((await one(db,'SELECT body FROM scan_settings WHERE id=1')).body).allowedOrigins[0],'https://example.org');
  const outside=await request('/api/audits?__path=api/audits',{method:'POST',headers,json:{url:'https://other.example/',permissionConfirmed:true,includeLighthouse:false}});
  assert.equal(outside.status,400);
  const customerLogin=await request('/api/auth/login?__path=api/auth/login',{method:'POST',headers:{'x-forwarded-for':'198.51.100.241'},json:{username:'branding_customer',password:'sample test password 12345'}});
  assert.equal(customerLogin.status,200);
  const customer={cookie:customerLogin.headers['set-cookie'].split(';')[0],'x-csrf-token':customerLogin.json().csrf};
  assert.equal((await request('/api/scan-settings?__path=api/scan-settings',{headers:customer})).status,403);
  assert.equal((await request('/api/scan-settings?__path=api/scan-settings',{method:'PUT',headers:customer,json:{allowedOrigins:[]}})).status,403);
  assert.deepEqual((await request('/api/audits?__path=api/audits',{headers:customer})).json().allowedOrigins,[]);
 });
 test('cloud backend requires permission and blocks local URL targets',async()=>{
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',json:{username:'owner',password:'a very long password 123'}});const cookie=login.headers['set-cookie'].split(';')[0],csrf=login.json().csrf;
  const body={url:'http://127.0.0.1/',permissionConfirmed:true,includeLighthouse:false};
  const invalid=await request('/api/audits?__path=api/audits',{method:'POST',json:body,headers:{cookie,'x-csrf-token':csrf}});assert.ok([400,403].includes(invalid.status),invalid.body);
  const noPermission=await request('/api/audits?__path=api/audits',{method:'POST',json:{...body,permissionConfirmed:false},headers:{cookie,'x-csrf-token':csrf}});assert.equal(noPermission.status,400);
 });
 test('durable scan lease recovers interruptions without touching completed or active audits',async()=>{
  const db=await database(),now=Date.now();
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const seed=(id,state,stage='Accessibility and on-page SEO')=>({id,url:'https://example.org/',ownerId:owner.id,createdAt:new Date(now-10000).toISOString(),state,stage,findings:[]});
  for(const audit of [seed('stale-01','running'),seed('active-02','running'),seed('done-003','complete')]){
   await execute(db,'INSERT INTO audits(id,body) VALUES (?,?)',[audit.id,JSON.stringify(audit)]);
  }
  await execute(db,'INSERT INTO scan_lease(id,audit_id,expires) VALUES (1,?,?)',['active-02',now+SCAN_LEASE_MS]);
  assert.equal(await recoverInterruptedScans(db,now),1);
  const stale=JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',['stale-01'])).body);
  assert.equal(stale.state,'failed');assert.match(stale.error,/interrupted/);
  assert.equal(await setScanProgress(db,'stale-01','Scanning'),false);
  assert.equal(await setScanProgress(db,'done-003','Scanning'),false);
  assert.equal(await setScanProgress(db,'active-02','Checking SEO'),true);
  assert.equal(await recoverInterruptedScans(db,now+SCAN_LEASE_MS+1),1);
  const active=JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',['active-02'])).body);
  assert.equal(active.state,'failed');assert.equal(active.stage,'Interrupted');
  assert.equal(await one(db,'SELECT audit_id FROM scan_lease WHERE id=1'),null);
  const done=JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',['done-003'])).body);
  assert.equal(done.state,'complete');assert.equal(done.stage,'Accessibility and on-page SEO');
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',json:{username:'owner',password:'a very long password 123'}});
  const list=await request('/api/audits?__path=api/audits',{headers:{cookie:login.headers['set-cookie'].split(';')[0]}});
  assert.equal(list.status,200);
  assert.equal(list.json().audits.find(a=>a.id==='stale-01').state,'failed');
  assert.equal(list.json().audits.find(a=>a.id==='done-003').state,'complete');
 });
 test('cloud HTML report persists across requests and rejects anonymous access',async()=>{
  const db=await database();
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const audit={id:'aabbccdd-0011-4a22-aa33-445566778899',url:'https://example.org/',ownerId:owner.id,createdAt:new Date().toISOString(),state:'complete',findings:[],incomplete:[],manual:{keyboard:'not-tested'},lighthouse:{state:'not-requested'}};
  await execute(db,'INSERT INTO audits(id,body) VALUES(?,?)',[audit.id,JSON.stringify(audit)]);
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',json:{username:'owner',password:'a very long password 123'}});
  assert.equal(login.status,200);
  const reportPath='/api/audits/aabbccdd-0011-4a22-aa33-445566778899/report.html?__path=api/audits/aabbccdd-0011-4a22-aa33-445566778899/report.html';
  const denied=await request(reportPath);assert.equal(denied.status,401);
  const cookie=login.headers['set-cookie'].split(';')[0];
  for(let n=0;n<2;n++){
   const report=await request(reportPath,{headers:{cookie}});
   assert.equal(report.status,200);
   assert.match(report.body,/<h1>[^<]+ report<\/h1>/);
   assert.match(report.headers['content-disposition'],/attachment/);
   const detail=await request('/api/audits/aabbccdd-0011-4a22-aa33-445566778899?__path=api/audits/aabbccdd-0011-4a22-aa33-445566778899',{headers:{cookie}});
   assert.equal(detail.status,200);
   assert.equal(detail.json().state,'complete');
  }
 });
 test('customer portal isolates reports and comparison and prevents writes',async()=>{
  const db=await database();
  const adminLogin=await request('/api/auth/login?__path=api/auth/login',{method:'POST',json:{username:'owner',password:'a very long password 123'}});
  assert.equal(adminLogin.status,200);
  const adminCookie=adminLogin.headers['set-cookie'].split(';')[0];
  const csrf=adminLogin.json().csrf;
  const createCustomer=async username=>request('/api/customers?__path=api/customers',{method:'POST',headers:{cookie:adminCookie,'x-csrf-token':csrf},json:{name:username,username,password:'safe sample password 1234'}});
  const alice=await createCustomer('agency_alice');const bob=await createCustomer('agency_bob');
  assert.equal(alice.status,201,alice.body);assert.equal(bob.status,201,bob.body);
  const sample=(id,ownerId)=>({id,url:'https://example.org/',ownerId,createdAt:new Date().toISOString(),state:'complete',findings:[],incomplete:[],manual:{keyboard:'not-tested'},lighthouse:{state:'not-requested'}});
  const a=sample('aaaa0000-1111-4111-8111-111111111111',alice.json().user.id);
  const b=sample('bbbb0000-2222-4222-8222-222222222222',bob.json().user.id);
  for(const item of [a,b])await execute(db,'INSERT INTO audits(id,body) VALUES (?,?)',[item.id,JSON.stringify(item)]);
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',json:{username:'agency_alice',password:'safe sample password 1234'}});
  assert.equal(login.status,200,login.body);
  const cookie=login.headers['set-cookie'].split(';')[0];
  const headers={cookie,'x-csrf-token':login.json().csrf};
  const list=await request('/api/audits?__path=api/audits',{headers});
  assert.equal(list.status,200);
  assert.ok(list.json().audits.some(x=>x.id===a.id));
  assert.ok(!list.json().audits.some(x=>x.id===b.id));
  const path=id=>'/api/audits/'+id+'?__path=api/audits/'+id;
  assert.equal((await request(path(a.id),{headers})).status,200);
  assert.equal((await request(path(b.id),{headers})).status,404);
  for(const id of [a.id,b.id]){
   const report=await request('/api/audits/'+id+'/report.html?__path=api/audits/'+id+'/report.html',{headers});
   assert.equal(report.status,id===a.id?200:404);
  }
  for(const id of [b.id]){
   const raw=await request('/api/audits/'+id+'/export?__path=api/audits/'+id+'/export',{headers});
   assert.equal(raw.status,404);
  }
  const compare=await request('/api/compare?__path=api/compare&before='+a.id+'&after='+b.id,{headers});
  assert.notEqual(compare.status,200);
  const onlyOwned=await request('/api/compare?__path=api/compare&before='+a.id+'&after='+a.id,{headers});
  assert.equal(onlyOwned.status,200,onlyOwned.body);
  const deniedDelete=await request(path(a.id),{method:'DELETE',headers});
  assert.equal(deniedDelete.status,403);
  const deniedPatch=await request(path(a.id),{method:'PATCH',headers,json:{ownerId:b.ownerId}});
  assert.equal(deniedPatch.status,403);
  const deniedScan=await request('/api/audits?__path=api/audits',{method:'POST',headers,json:{url:'https://example.org/',permissionConfirmed:true}});
  assert.equal(deniedScan.status,403);
  const deniedCustomers=await request('/api/customers?__path=api/customers',{headers});
  assert.equal(deniedCustomers.status,403);
  assert.equal((await one(db,'SELECT body FROM audits WHERE id=?',[a.id])).body.includes(b.ownerId),false);
 });
 test('late browser completions cannot overwrite recovered or newly leased scans',async()=>{
  const db=await database(),now=Date.now();
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const seed=(id)=>({id,url:'https://example.org/',ownerId:owner.id,createdAt:new Date(now).toISOString(),state:'running',stage:'Starting'});
  const first=seed('aaaa5555-1111-4111-8111-111111111111');
  const next=seed('bbbb5555-2222-4222-8222-222222222222');
  for(const a of [first,next])await execute(db,'INSERT INTO audits(id,body) VALUES (?,?)',[a.id,JSON.stringify(a)]);
  await execute(db,'INSERT INTO scan_lease(id,audit_id,expires) VALUES (1,?,?)',[first.id,now+100]);
  assert.equal(await finishScan(db,{...first,state:'complete',stage:'Complete'},{now}),true);
  assert.equal(await finishScan(db,{...first,state:'failed',stage:'Failed'},{now}),false);
  assert.equal((JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',[first.id])).body)).state,'complete');
  // The old job's lease expires and is replaced by another scan.
  await execute(db,'UPDATE scan_lease SET audit_id=?,expires=? WHERE id=1',[next.id,now+1000]);
  assert.equal(await finishScan(db,{...first,state:'failed'},{now:now+150}),false);
  assert.equal(await finishScan(db,{...next,state:'complete'},{now:now+1100}),false);
  assert.equal(await finishScan(db,{...next,state:'complete'},{now:now+500}),true);
  assert.equal((JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',[next.id])).body)).state,'complete');
  assert.equal(await finishScan(db,{...next,state:'failed'},{now:now+500}),false);
  assert.match(normalizeCloudSql("UPDATE audits SET body=? WHERE json_extract(body,'$.state')='running' AND EXISTS (SELECT 1 FROM scan_lease WHERE audit_id=?)"),/mm_audit\.audits.*body::jsonb->>'state'.*mm_audit\.scan_lease/);
  assert.match(normalizeCloudSql("SELECT body FROM audits WHERE json_extract(body,'$.ownerId')=?"),/body::jsonb->>'ownerId'/);
 });
 test('interrupted recovery cannot fail a scan claimed during the recovery write',async()=>{
  const db=await database(),now=Date.now();
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const id='99991111-2222-4333-8444-555566667777';
  await execute(db,'DELETE FROM scan_lease');
  await execute(db,'INSERT INTO audits(id,body) VALUES (?,?)',[id,JSON.stringify({id,url:'https://example.org/',ownerId:owner.id,state:'running',stage:'Starting',createdAt:new Date(now).toISOString()})]);
  let claimed=false;
  const raceDb={execute:async statement=>{
   if(!claimed&&statement.sql.startsWith('UPDATE audits SET body=')&&statement.args[1]===id){
    claimed=true;
    await execute(db,'INSERT INTO scan_lease(id,audit_id,expires) VALUES (1,?,?)',[id,now+SCAN_LEASE_MS]);
   }
   return db.execute(statement);
  }};
  assert.equal(await recoverInterruptedScans(raceDb,now),0);
  assert.equal(claimed,true,'A second invocation claimed the lease before the recovery update');
  assert.equal(JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',[id])).body).state,'running');
  assert.equal(await recoverInterruptedScans(db,now),0,'Live leased job remains active');
  await execute(db,'DELETE FROM scan_lease WHERE audit_id=?',[id]);
  assert.equal(await recoverInterruptedScans(db,now),1,'Abandoned job is recoverable once lease is gone');
  assert.equal(JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',[id])).body).state,'failed');
 });
 test('scan progress refuses missing, expired, or unrelated database leases',async()=>{
  const db=await database();
  await execute(db,'DELETE FROM scan_lease');
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const id='aaaa9999-2222-4333-8444-555566667777';
  const original={id,url:'https://example.org/',ownerId:owner.id,state:'running',stage:'Starting',createdAt:new Date().toISOString()};
  await execute(db,'INSERT INTO audits(id,body) VALUES (?,?)',[id,JSON.stringify(original)]);
  const stage=async()=>JSON.parse((await one(db,'SELECT body FROM audits WHERE id=?',[id])).body).stage;
  assert.equal(await setScanProgress(db,id,'No lease'),false);
  assert.equal(await stage(),'Starting');
  await execute(db,'INSERT INTO scan_lease(id,audit_id,expires) VALUES (1,?,?)',['different-audit',Date.now()+SCAN_LEASE_MS]);
  assert.equal(await setScanProgress(db,id,'Other owner'),false);
  await execute(db,'UPDATE scan_lease SET audit_id=?,expires=? WHERE id=1',[id,Date.now()-1000]);
  assert.equal(await setScanProgress(db,id,'Expired'),false);
  assert.equal(await stage(),'Starting');
  await execute(db,'UPDATE scan_lease SET expires=? WHERE id=1',[Date.now()+SCAN_LEASE_MS]);
  assert.equal(await setScanProgress(db,id,'Active stage'),true);
  assert.equal(await stage(),'Active stage');
  await execute(db,'DELETE FROM scan_lease WHERE id=1');
  assert.equal(await setScanProgress(db,id,'Late callback'),false);
  assert.equal(await stage(),'Active stage');
 });
 test('accepted scan job saves an accessible report and failed job persists retry details',async()=>{
  const db=await database();
  await execute(db,'DELETE FROM scan_lease');
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',json:{username:'owner',password:'a very long password 123'}});
  assert.equal(login.status,200);
  const headers={cookie:login.headers['set-cookie'].split(';')[0]};
  const seed=async(id)=>{
   const a={id,url:'https://example.org/',ownerId:owner.id,createdAt:new Date().toISOString(),state:'running',stage:'Starting'};
   await execute(db,'INSERT INTO audits(id,body) VALUES(?,?)',[id,JSON.stringify(a)]);
   await execute(db,'INSERT INTO scan_lease(id,audit_id,expires) VALUES (1,?,?)',[id,Date.now()+SCAN_LEASE_MS]);
   return a;
  };
  const report=await seed('feed1111-2222-4333-8444-555566667777');
  const stages=[];
  await runCloudScan(db,report,[],async(url,origins,options)=>{
   assert.equal(url,report.url);assert.deepEqual(origins,[]);
   assert.equal(options.localTesting,false);assert.equal(options.includeLighthouse,false);
   options.onProgress('Checking accessibility');stages.push('Checking accessibility');
   return {url,createdAt:report.createdAt,findings:[],incomplete:[],manual:{keyboard:'not-tested'},seo:{checks:[],htmlValidation:{state:'complete',count:0,issues:[]}},lighthouse:{state:'not-requested'}};
  },{logger:{warn:()=>{},error:()=>{}}});
  assert.deepEqual(stages,['Checking accessibility']);
  assert.equal(await one(db,'SELECT audit_id FROM scan_lease WHERE id=1'),null);
  const detail=await request('/api/audits/'+report.id+'?__path=api/audits/'+report.id,{headers});
  assert.equal(detail.status,200);assert.equal(detail.json().state,'complete');
  const html=await request('/api/audits/'+report.id+'/report.html?__path=api/audits/'+report.id+'/report.html',{headers});
  assert.equal(html.status,200);assert.match(html.body,/<h1>[^<]+ report<\/h1>/);
  const fail=await seed('feed2222-2222-4333-8444-555566667777');
  const logged=[];
  await runCloudScan(db,fail,[],async()=>{throw new Error('Browser launch fixture failed');},{logger:{warn:()=>{},error:(...args)=>logged.push(args.join(' '))}});
  assert.ok(logged.some(x=>x.includes('Browser launch fixture failed')));
  const failure=await request('/api/audits/'+fail.id+'?__path=api/audits/'+fail.id,{headers});
  assert.equal(failure.status,200);assert.equal(failure.json().state,'failed');assert.match(failure.json().error,/Browser launch fixture failed/);
  assert.equal(await one(db,'SELECT audit_id FROM scan_lease WHERE id=1'),null);
  const listed=await request('/api/audits?__path=api/audits',{headers});
  assert.ok(listed.json().audits.some(a=>a.id===report.id&&a.state==='complete'));
  assert.ok(listed.json().audits.some(a=>a.id===fail.id&&a.state==='failed'));
 });
 test('hosted clear-history operation cannot delete reports when a new scan claims the lease',async()=>{
  const db=await database(),now=Date.now();
  await execute(db,'DELETE FROM scan_lease');
  const owner=await one(db,'SELECT id FROM users WHERE username=?',['owner']);
  const audit={id:'clear1111-2222-4333-8444-555566667777',url:'https://example.org/',ownerId:owner.id,state:'complete',createdAt:new Date(now).toISOString(),findings:[]};
  await execute(db,'INSERT INTO audits(id,body) VALUES (?,?)',[audit.id,JSON.stringify(audit)]);
  let claimed=false;
  const raceDb={execute:async(statement)=>{
   if(!claimed&&statement.sql.startsWith('DELETE FROM audits WHERE NOT EXISTS')){
    claimed=true;
    await execute(db,'INSERT INTO scan_lease(id,audit_id,expires) VALUES (1,?,?)',['new-scan',now+SCAN_LEASE_MS]);
   }
   return db.execute(statement);
  }};
  assert.equal(await clearAuditsWhenIdle(raceDb,now),null);
  assert.equal(claimed,true);
  assert.ok(await one(db,'SELECT body FROM audits WHERE id=?',[audit.id]),'Original report must survive concurrent job claim');
  // A distinct synthetic client avoids exhausting login throttling shared by
  // unrelated API tests; production rate limiting remains unchanged.
  const login=await request('/api/auth/login?__path=api/auth/login',{method:'POST',headers:{'x-forwarded-for':'198.51.100.233'},json:{username:'owner',password:'a very long password 123'}});
  assert.equal(login.status,200);
  const headers={cookie:login.headers['set-cookie'].split(';')[0],'x-csrf-token':login.json().csrf};
  const blocked=await request('/api/audits?__path=api/audits',{method:'DELETE',headers});
  assert.equal(blocked.status,409);
  assert.ok(await one(db,'SELECT body FROM audits WHERE id=?',[audit.id]));
  await execute(db,'DELETE FROM scan_lease WHERE id=1');
  const cleared=await request('/api/audits?__path=api/audits',{method:'DELETE',headers});
  assert.equal(cleared.status,200,cleared.body);
  assert.ok(cleared.json().deleted>0);
  assert.equal(await one(db,'SELECT body FROM audits WHERE id=?',[audit.id]),null);
  assert.equal(await clearAuditsWhenIdle(db,now),0,'Empty history should be a valid no-op');
 });
}finally{process.on('exit',()=>rmSync(dir,{recursive:true,force:true}));}
