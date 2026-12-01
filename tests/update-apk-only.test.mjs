import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchUpdate} from '../preferences.js';

test('latest update exposes one matching APK and excludes documentation, source and older APKs',async()=>{
 const repo='L-Poriaen/Daily-Tasks',tag='v9.0.0';
 const names=['instructions.md','Daily-Tasks-source.zip','Daily-Tasks-v8.0.0.apk','Daily-Tasks-v9.0.0.apk','SHA256SUMS.txt'];
 const release={tag_name:tag,html_url:`https://github.com/${repo}/releases/tag/${tag}`,assets:names.map(name=>({name,size:200,browser_download_url:`https://github.com/${repo}/releases/download/${tag}/${name}`}))};
 const result=await fetchUpdate(repo,async()=>({ok:true,json:async()=>release}));
 assert.deepEqual(result.assets.map(a=>a.name),['Daily-Tasks-v9.0.0.apk']);
 const empty=await fetchUpdate(repo,async()=>({ok:true,json:async()=>({...release,assets:release.assets.filter(a=>!a.name.endsWith('.apk'))})}));
 assert.deepEqual(empty.assets,[]);
});
