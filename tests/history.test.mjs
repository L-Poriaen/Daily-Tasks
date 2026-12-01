import test from 'node:test';
import assert from 'node:assert/strict';
import {APP_VERSION,fetchHistoricalApks} from '../preferences.js';
const repo='L-Poriaen/Daily-Tasks';
const release=(version,extra={})=>({tag_name:version,html_url:`https://github.com/${repo}/releases/tag/${version}`,assets:[{name:`Daily-Tasks-${version}.apk`,browser_download_url:`https://github.com/${repo}/releases/download/${version}/Daily-Tasks-${version}.apk`,size:123},{name:'guide.md',browser_download_url:`https://github.com/${repo}/releases/download/${version}/guide.md`}],...extra});
test('history lists older official APKs newest first, excludes current, future, draft and unsafe assets',async()=>{
 const result=await fetchHistoricalApks(repo,async()=>({ok:true,json:async()=>[
  release('v0.1.1'),release('v0.2.3'),release('v'+APP_VERSION),release('v9.0.0'),release('v0.2.2',{draft:true}),release('v0.2.1-beta.1',{prerelease:true}),release('v0.2.0',{assets:[{name:'bad.apk',browser_download_url:'https://evil.com/bad.apk'}]})
 ]}));
 assert.deepEqual(result.map(r=>r.version),['v0.2.3','v0.1.1']);assert.equal(result[0].assets.length,1);assert.equal(result[0].assets[0].size,123);
});
test('history follows release pagination and reports API failures',async()=>{
 const calls=[];const result=await fetchHistoricalApks(repo,async url=>{calls.push(url);return {ok:true,json:async()=>calls.length===1?Array.from({length:100},()=>release('v0.2.3',{draft:true})):[release('v0.1.1')]};});
 assert.equal(calls.length,2);assert.match(calls[1],/page=2$/);assert.equal(result.length,1);
 await assert.rejects(fetchHistoricalApks(repo,async()=>({ok:false,status:403})),/受限/);
 await assert.rejects(fetchHistoricalApks(repo,async()=>({ok:true,json:async()=>({})})),/格式/);
});
