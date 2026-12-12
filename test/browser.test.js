import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {collectSeo} from '../src/seo.js';
import {existsSync} from 'node:fs';
const executablePath=process.env.CHROMIUM_PATH;
test('real browser detects an unlabeled input and confirms its repair', {skip:!executablePath&&!existsSync(chromium.executablePath())?'No installed Chromium; set CHROMIUM_PATH':false},async()=>{
 const browser=await chromium.launch({executablePath,headless:true});
 try{
 const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(20000);
 await page.route('https://fixture.example/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><head><title>Audit fixture</title><meta name="description" content="A test page for on-page SEO"><link rel="canonical" href="https://fixture.example/"></head><body><main><h1>Contact</h1><input id="email" type="email"></main></body></html>'}));
 await page.goto('https://fixture.example/');const seo=await collectSeo(page,null);assert.equal(seo.title,'Audit fixture');assert.equal(seo.checks.find(c=>c.id==='description').status,'pass');const before=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze();assert.ok(before.violations.some(x=>x.id==='label'));
 await page.locator('#email').evaluate(el=>el.setAttribute('aria-label','Email address'));
 const after=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze();assert.ok(!after.violations.some(x=>x.id==='label'));
 }finally{await browser.close();}
});


test('account sign-in, profile, customer assignment and read-only review work on mobile', {skip:!executablePath&&!existsSync(chromium.executablePath())?'No installed Chromium; set CHROMIUM_PATH':false},async()=>{
 const {spawn}=await import('node:child_process');const {once}=await import('node:events');const {mkdtempSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {Store}=await import('../src/store.js');
 const dir=mkdtempSync(tmpdir()+'/account-ui-');const store=new Store(dir+'/db');store.save({url:'https://fixture.example/customer',createdAt:new Date().toISOString(),state:'complete',findings:[{id:'label',impact:'critical',help:'Input needs a label',summary:'Missing accessible name',target:['#email'],status:'open',note:''}],incomplete:[],manual:{keyboard:'not-tested'}});store.close();
 const port=30000+Math.floor(Math.random()*10000),base=`http://127.0.0.1:${port}`,bootstrap='ui-bootstrap-'.repeat(4),password='Browser-account-password-123';
 const child=spawn(process.execPath,['src/server.js'],{env:{...process.env,COOKIE_SECURE:'false',PORT:String(port),HOST:'127.0.0.1',DB_PATH:dir+'/db'},stdio:'pipe'});let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(base+'/healthz')).ok)break;}catch{}await new Promise(r=>setTimeout(r,50));}
 browser=await chromium.launch({executablePath,headless:true});const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 assert.equal((await(await fetch(base+'/api/auth/status')).json()).needsSetup,true);await page.goto(base+'/login',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'Create administrator account',exact:true}).waitFor();assert.equal(await page.locator('html').getAttribute('data-theme'),'mallard');assert.equal((await page.locator('link[href="/daisyui.css"]').count()),1);assert.equal(await page.locator('#username').evaluate(el=>getComputedStyle(el).display),'inline-flex');await page.getByLabel('Username',{exact:true}).fill('admin');await page.getByLabel('Password',{exact:true}).fill(password);await page.locator('#setup-fields').getByLabel('Display name',{exact:true}).fill('Admin');assert.equal(await page.getByText('One-time setup token').count(),0);await page.getByRole('button',{name:'Create administrator',exact:true}).click();await page.getByText('Signed in as Admin (admin)').waitFor();await page.getByRole('button',{name:'Assign owner',exact:true}).click();await page.getByText('No other accounts exist yet.',{exact:false}).waitFor();assert.equal(await page.getByRole('link',{name:'Create a customer account in Profile & settings',exact:true}).isVisible(),true);await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'Review',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Review audit',exact:true});await dialog.waitFor({state:'visible'});assert.equal(await dialog.evaluate(el=>getComputedStyle(el).opacity),'1');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.evaluate(()=>document.activeElement.id),'review-title');const bounds=await dialog.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=390);await page.getByLabel('Review status').selectOption('fixed');await page.getByLabel('Evidence or reason').fill('Verified label repair');await page.getByRole('button',{name:'Save review'}).click();await page.getByText('Review saved',{exact:false}).waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await page.route('**/api/scan-settings',async route=>{
  if(route.request().method()==='GET')await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Temporary settings outage'})});
  else await route.continue();
 });
 await page.getByRole('link',{name:'Profile & settings'}).click();
 await page.getByText('Profile loaded, but Allowed scan websites could not be loaded.',{exact:false}).waitFor();
 assert.equal(await page.locator('#profile-panel').isVisible(),true);
 assert.equal(await page.locator('#branding-panel').isVisible(),true);
 await page.unroute('**/api/scan-settings');await page.reload();
 await page.getByText('Profile loaded.',{exact:true}).waitFor();
 await page.locator('#profile-panel').getByLabel('Display name',{exact:true}).fill('Greg');await page.getByRole('button',{name:'Save profile',exact:true}).click();await page.getByText('Profile saved.',{exact:true}).waitFor();
 await page.getByLabel('Business name',{exact:true}).fill('Coastal Web Studio');
 await page.getByLabel('Product name',{exact:true}).fill('Coastal Audit Portal');
 await page.getByLabel('Primary color',{exact:true}).fill('#12543a');
 await page.getByLabel('Accent color',{exact:true}).fill('#69410c');
 await page.getByLabel('Support email',{exact:true}).fill('hello@coastal.example');
 const logo=await page.locator('#branding-panel h2').screenshot({type:'png'});
 await page.locator('#brand-logo-upload').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:logo});
 await page.getByText('Logo prepared.',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Save branding',exact:true}).click();
 await page.getByText('Branding saved for the dashboard',{exact:false}).waitFor();
 await page.getByLabel('Approved website origins',{exact:true}).fill('https://fixture.example');
 await page.getByRole('button',{name:'Save scan settings',exact:true}).click();
 await page.getByText('Scan origin policy saved.',{exact:false}).waitFor();
 assert.equal(await page.locator('[data-brand-business]').textContent(),'Coastal Web Studio');
 assert.equal(await page.title(),'Account · Coastal Audit Portal');
 assert.equal(await page.locator('[data-brand-support]').getAttribute('href'),'mailto:hello@coastal.example');
 assert.equal(await page.locator('[data-brand-support-container]').isVisible(),true);
 const savedLogo=(await(await page.request.get(base+'/api/branding')).json()).branding.logoDataUrl;
 assert.match(savedLogo,/^data:image\/webp;base64,/);
 const brandedHistory=await(await page.request.get(base+'/api/audits')).json();
 const printable=await(await page.request.get(base+'/api/audits/'+brandedHistory.audits[0].id+'/report.html')).text();
 assert.match(printable,/Coastal Web Studio/);assert.match(printable,/Coastal Audit Portal report/);assert.match(printable,/data:image\/webp;base64,/);
 await page.getByLabel('Confirm password',{exact:true}).fill(password);page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Generate new token',exact:true}).click();await page.getByText('Token saved to your account.',{exact:false}).waitFor();assert.equal((await page.getByLabel('Your token',{exact:true}).inputValue()).length,64);
 await page.getByLabel('Customer name',{exact:true}).fill('Customer One');await page.getByLabel('Customer username',{exact:true}).fill('customer1');await page.getByLabel('Initial password',{exact:true}).fill(password);await page.getByRole('button',{name:'Create customer',exact:true}).click({noWaitAfter:true});await page.getByText('Customer created.',{exact:false}).waitFor();await page.getByRole('link',{name:'Dashboard',exact:true}).click();await page.getByText('Signed in as Greg (admin)').waitFor();await page.getByText('Coastal Web Studio',{exact:true}).waitFor();assert.equal(await page.title(),'Dashboard · Coastal Audit Portal');assert.equal(await page.locator('a.brand').evaluate(el=>getComputedStyle(el).color),'rgb(18, 84, 58)');assert.equal(await page.locator('#stat-total').textContent(),'1');assert.equal(await page.locator('.activity-day').count(),7);await page.getByLabel('Find a page',{exact:true}).fill('no-match-here');await page.getByText('No audits match these filters.',{exact:true}).waitFor();await page.getByLabel('Find a page',{exact:true}).fill('');await page.getByRole('button',{name:'Assign owner',exact:true}).click();const assign=page.getByRole('dialog',{name:'Assign scan owner',exact:true});await assign.waitFor({state:'visible'});assert.equal(await page.getByRole('button',{name:'Save owner',exact:true}).isDisabled(),true);await page.getByLabel('New owner',{exact:true}).selectOption({label:'Customer One (customer1)'});await page.getByRole('button',{name:'Save owner',exact:true}).click();await assign.getByText('Assigned to Customer One.',{exact:false}).waitFor();await page.getByRole('button',{name:'Close',exact:true}).click();await assign.waitFor({state:'hidden'});await page.locator('.audit-meta').filter({hasText:'Owner: Customer One'}).waitFor();await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByLabel('Username',{exact:true}).fill('customer1');await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByText('Signed in as Customer One (customer)').waitFor();assert.equal(await page.locator('[data-brand-business]').textContent(),'Coastal Web Studio');assert.equal(await page.locator('[data-brand-support]').getAttribute('href'),'mailto:hello@coastal.example');assert.equal(await page.locator('#scan-section').isVisible(),false);assert.equal(await page.getByRole('link',{name:'+ New audit',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Delete audit',exact:true}).count(),0);await page.getByRole('button',{name:'Review',exact:true}).click();await dialog.waitFor({state:'visible'});assert.equal(await page.getByLabel('Review status').isDisabled(),true);assert.equal(await page.getByRole('button',{name:'Save review',exact:true}).count(),0);await page.keyboard.press('Escape');await page.reload();await page.getByText('Signed in as Customer One (customer)').waitFor();assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();child.kill('SIGTERM');await once(child,'exit');rmSync(dir,{recursive:true});}
});
