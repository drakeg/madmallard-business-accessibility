import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_BRAND,readBrandRow,validateBrand} from '../src/branding.js';
import {printableReport} from '../src/report.js';

test('default branded settings are safe and validate server-side',()=>{
 assert.equal(readBrandRow(null).productName,DEFAULT_BRAND.productName);
 assert.deepEqual(validateBrand(DEFAULT_BRAND),DEFAULT_BRAND);
 assert.deepEqual(readBrandRow({body:JSON.stringify(DEFAULT_BRAND)}),DEFAULT_BRAND);
 assert.equal(readBrandRow({body:'not json'}).productName,DEFAULT_BRAND.productName);
});
test('rejects dangerous branding payloads, unsupported logos, and unreadable colors',()=>{
 const bad=[
  {businessName:'x'}, {productName:' '}, {primaryColor:'#ffffff'}, {accentColor:'#fafafa'},
  {supportEmail:'not-an-email'}, {logoDataUrl:'https://tracker.invalid/logo.png'},
  {logoDataUrl:'data:image/svg+xml;base64,PHN2Zz4='},
  {logoDataUrl:'data:image/png;base64,PHN2Zz4='},
  {logoDataUrl:'data:image/png;base64,'+'A'.repeat(22001)}
 ];
 for(const override of bad)assert.throws(()=>validateBrand({...DEFAULT_BRAND,...override}),{status:400});
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WyO+gAAAABJRU5ErkJggg==';
 assert.equal(validateBrand({...DEFAULT_BRAND,logoDataUrl:png}).logoDataUrl,png);
});
test('white label report uses escaped customer brand, not application header branding',()=>{
 const brand=validateBrand({...DEFAULT_BRAND,businessName:'Acme <script>',productName:'Acme Audit Portal',supportEmail:'care@acme.test'});
 const report=printableReport({id:'demo',url:'https://example.org/',state:'complete',findings:[],incomplete:[],manual:{},createdAt:'2026-01-01'},brand);
 assert.match(report,/Acme Audit Portal report/);
 assert.match(report,/Acme &lt;script&gt;/);
 assert.doesNotMatch(report,/<script>/);
 assert.doesNotMatch(report,/MAD MALLARD SOLUTIONS/);
 assert.match(report,/care@acme.test/);
 assert.match(report,/Developed by Mad Mallard Solutions/);
});
