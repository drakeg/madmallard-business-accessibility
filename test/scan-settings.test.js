import test from 'node:test';
import assert from 'node:assert/strict';
import {validateScanSettings,readScanSettings} from '../src/scan-settings.js';

test('validate exact origins and retain old deployments until the admin saves preferences',()=>{
 assert.deepEqual(readScanSettings(null,['https://legacy.example']),{allowedOrigins:['https://legacy.example']});
 assert.deepEqual(validateScanSettings({allowedOrigins:['https://example.org','http://example.org:8090']}),{allowedOrigins:['https://example.org','http://example.org:8090']});
 assert.deepEqual(readScanSettings({body:'{"allowedOrigins":[]}'},['https://legacy.example']),{allowedOrigins:[]});
});
test('reject invalid origins, duplicates, URL secrets, and unexpected input',()=>{
 const invalid=['https://example.org/','https://example.org/path','https://username:pass@example.org','https://example.org?secret=1','https://example.org/#fragment','file:///tmp/x','http://example.org\nEVADE=true','javascript:alert(1)','https://example.org:443'];
 for(const origin of invalid)assert.throws(()=>validateScanSettings({allowedOrigins:[origin]}),{status:400},origin);
 assert.throws(()=>validateScanSettings({allowedOrigins:['https://example.org','https://example.org']}),{status:400});
 assert.throws(()=>validateScanSettings({allowedOrigins:'https://example.org'}),{status:400});
 assert.throws(()=>validateScanSettings({allowedOrigins:Array(51).fill('https://example.org')}),{status:400});
});
