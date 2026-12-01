import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchUpdate,APP_VERSION,APP_BUILD} from '../preferences.js';
const release={tag_name:'v9.0.0',html_url:'https://github.com/L-Poriaen/Daily-Tasks/releases/tag/v9.0.0',assets:[{name:'Daily-Tasks-v9.0.0.apk',size:200,browser_download_url:'https://github.com/L-Poriaen/Daily-Tasks/releases/download/v9.0.0/Daily-Tasks-v9.0.0.apk'}]};
test('rate-limited primary uses the official static fallback',async()=>{
 const calls=[];
 const result=await fetchUpdate('L-Poriaen/Daily-Tasks',async url=>{calls.push(url);return calls.length===1?{ok:false,status:403}:{ok:true,json:async()=>release};});
 assert.equal(calls.length,2);assert.match(calls[1],/^https:\/\/raw.githubusercontent.com\//);assert.equal(result.available,true);assert.match(result.source,/备用/);assert.ok(result.checkedAt);
});
test('network errors use release manifest after both earlier sources fail',async()=>{
 let calls=0;
 const result=await fetchUpdate('L-Poriaen/Daily-Tasks',async()=>{if(++calls<3)throw new TypeError('network');return {ok:true,json:async()=>release};});
 assert.equal(calls,3);assert.equal(result.assets.length,1);
});
test('fallback does not accept another repository or prerelease',async()=>{
 await assert.rejects(fetchUpdate('L-Poriaen/Daily-Tasks',async()=>({ok:true,json:async()=>({...release,html_url:'https://github.com/other/repo/releases/tag/v9.0.0'})})),/地址/);
 await assert.rejects(fetchUpdate('L-Poriaen/Daily-Tasks',async()=>({ok:true,json:async()=>({...release,prerelease:true})})),/正式版本/);
});

test('preserves valid GitHub SHA-256 for native download verification',async()=>{
 const sha='ab'.repeat(32);const result=await fetchUpdate('L-Poriaen/Daily-Tasks',async()=>({ok:true,json:async()=>({...release,assets:[{...release.assets[0],digest:'sha256:'+sha}]})}));
 assert.equal(result.assets[0].sha256,sha);
});

test('same version with a newer build is offered as an update',async()=>{
 const result=await fetchUpdate('L-Poriaen/Daily-Tasks',async()=>({ok:true,json:async()=>({...release,tag_name:'v'+APP_VERSION,versionCode:APP_BUILD+1})}));
 assert.equal(result.available,true);assert.equal(result.versionCode,APP_BUILD+1);
 const same=await fetchUpdate('L-Poriaen/Daily-Tasks',async()=>({ok:true,json:async()=>({...release,tag_name:'v'+APP_VERSION,body:'Release notes\n<!-- daily-tasks-build:'+APP_BUILD+' -->'})}));
 assert.equal(same.available,false);assert.equal(same.notes.includes('daily-tasks-build'),false);
});
