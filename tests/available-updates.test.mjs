import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchAvailableUpdates,APP_VERSION,APP_BUILD} from '../preferences.js';
const repo='L-Poriaen/Daily-Tasks';
const release=(version,extra={})=>({tag_name:version,html_url:`https://github.com/${repo}/releases/tag/${version}`,assets:[{name:`Daily-Tasks-${version}.apk`,size:123,digest:'sha256:'+'ab'.repeat(32),browser_download_url:`https://github.com/${repo}/releases/download/${version}/Daily-Tasks-${version}.apk`},{name:'guide.md',browser_download_url:`https://github.com/${repo}/releases/download/${version}/guide.md`}],...extra});
test('all newer versions sorted numerically with only APK and same-version newer builds',async()=>{
 const result=await fetchAvailableUpdates(repo,async()=>({ok:true,json:async()=>[
  release('v9.2.0'),release('v9.10.0'),release('v0.1.0'),release('v'+APP_VERSION,{versionCode:APP_BUILD}),release('v'+APP_VERSION,{versionCode:APP_BUILD+1}),release('v10.0.0',{draft:true}),release('v11.0.0',{prerelease:true}),release('broken'),release('v12.0.0',{assets:[]}),release('v13.0.0',{assets:[{name:'bad.apk',browser_download_url:'https://evil.com/bad.apk'}]})
 ]}));
 assert.deepEqual(result.releases.map(r=>r.version),['v9.10.0','v9.2.0','v'+APP_VERSION]);
 assert.equal(result.partial,false);assert.ok(result.releases.every(r=>r.assets.length===1));assert.equal(result.releases[0].assets[0].sha256,'ab'.repeat(32));
});
test('all pages are read, deduplicated, and fallback explicitly reports incomplete list',async()=>{
 let calls=0;const result=await fetchAvailableUpdates(repo,async()=>({ok:true,json:async()=>++calls===1?Array.from({length:100},()=>release('v9.0.0')):[release('v8.0.0')]}));
 assert.equal(calls,2);assert.equal(result.releases.length,2);
 let fallbackCalls=0;const fallback=await fetchAvailableUpdates(repo,async()=>++fallbackCalls<=2?{ok:false,status:403}:{ok:true,json:async()=>release('v9.0.0')});
 assert.equal(fallback.partial,true);assert.equal(fallback.releases.length,1);
});
