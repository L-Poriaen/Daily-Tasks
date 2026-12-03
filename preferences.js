export const APP_VERSION='1.0.1';
export const APP_BUILD=23;
export const DEFAULT_UPDATE_REPOSITORY='L-Poriaen/Daily-Tasks';
export const SOUND_DEFAULTS={remindersEnabled:true,soundEnabled:true,volume:70,vibration:false,ringtoneName:'默认铃声',updateRepository:DEFAULT_UPDATE_REPOSITORY};
export function normalizeRepository(input){
  let value=String(input||'').trim().replace(/\/$/,'');
  if(value.startsWith('https://github.com/'))value=new URL(value).pathname.slice(1).replace(/\/$/,'');
  const parts=value.split('/');
  if(parts.length!==2||!parts.every(x=>/^[a-zA-Z0-9_.-]+$/.test(x))||parts.some(x=>x==='.'||x==='..'))throw Error('请填写 GitHub 仓库地址或“用户名/仓库名”。');
  return parts.join('/');
}
function versionParts(value){
  const match=String(value).trim().match(/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  if(!match)throw Error('版本号需采用 0.1.0 或 v0.1.0 格式。');
  return {numbers:match.slice(1,4).map(Number),pre:match[4]?.split('.')};
}
export function compareVersions(a,b){
  const left=versionParts(a),right=versionParts(b);
  for(let i=0;i<3;i++)if(left.numbers[i]!==right.numbers[i])return Math.sign(left.numbers[i]-right.numbers[i]);
  if(!left.pre&&!right.pre)return 0;if(!left.pre)return 1;if(!right.pre)return -1;
  for(let i=0;i<Math.max(left.pre.length,right.pre.length);i++){
    const x=left.pre[i],y=right.pre[i];if(x===y)continue;if(x===undefined)return -1;if(y===undefined)return 1;
    const xn=/^\d+$/.test(x),yn=/^\d+$/.test(y);
    if(xn&&yn){if(+x===+y)continue;return Math.sign(+x-+y);}if(xn!==yn)return xn?-1:1;return x<y?-1:1;
  }return 0;
}
export function githubLink(url,repository){
  try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='github.com'&&u.pathname.startsWith('/'+repository+'/releases/')&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
function releaseResult(release,repo,source){
  if(!release||release.draft||release.prerelease)throw Error('仓库暂时没有可用的正式版本。');
  const comparison=compareVersions(release.tag_name,APP_VERSION),page=githubLink(release.html_url,repo);
  const build=Number(release.versionCode)||Number(String(release.body||'').match(/<!-- daily-tasks-build:(\d+) -->/)?.[1])||0;
  const currentBuild=typeof globalThis.DailyTasksAndroid?.versionCode==='function'?Number(globalThis.DailyTasksAndroid.versionCode()):APP_BUILD;
  if(!page)throw Error('发布页面地址不正确。');
  const assets=(Array.isArray(release.assets)?release.assets:[]).filter(a=>/\.apk$/i.test(String(a.name))&&githubLink(a.browser_download_url,repo)&&/\.apk$/i.test(new URL(a.browser_download_url).pathname)).map(a=>({name:String(a.name),size:Number(a.size)||0,url:githubLink(a.browser_download_url,repo),sha256:/^sha256:[a-f0-9]{64}$/i.test(a.digest||'')?a.digest.slice(7):''}));
  const preferred=assets.find(a=>a.name===`Daily-Tasks-${release.tag_name.startsWith('v')?release.tag_name:'v'+release.tag_name}.apk`)||assets[0];
  return {version:release.tag_name,versionCode:build,available:comparison>0||comparison===0&&build>currentBuild,page,notes:String(release.body||'').replace(/<!-- daily-tasks-build:\d+ -->/g,'').slice(0,12000),assets:preferred?[preferred]:[],source,checkedAt:new Date().toISOString()};
}
export async function fetchHistoricalApks(repository,fetcher=fetch,currentVersion=APP_VERSION){
  const repo=normalizeRepository(repository),results=[];
  for(let page=1;;page++){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    let releases;
    try{
      const response=await fetcher(`https://api.github.com/repos/${repo.split('/').map(encodeURIComponent).join('/')}/releases?per_page=100&page=${page}`,{headers:{Accept:'application/vnd.github+json'},signal:controller.signal,cache:'no-store'});
      if(!response.ok)throw Error(response.status===403||response.status===429?'GitHub 请求受限，请稍后重试。':'暂时无法获取历史版本，请检查网络后重试。');
      releases=await response.json();if(!Array.isArray(releases))throw Error('历史版本数据格式不正确。');
    }finally{clearTimeout(timer);}
    for(const release of releases){
      if(release.draft||release.prerelease||!githubLink(release.html_url,repo))continue;
      try{if(compareVersions(release.tag_name,'1.0.0')<0||compareVersions(release.tag_name,currentVersion)>=0)continue;}catch{continue;}
      const assets=(Array.isArray(release.assets)?release.assets:[]).filter(a=>/\.apk$/i.test(String(a.name))&&githubLink(a.browser_download_url,repo)&&/\.apk$/i.test(new URL(a.browser_download_url).pathname)).map(a=>({name:String(a.name),url:githubLink(a.browser_download_url,repo),size:Number(a.size)||0}));
      if(assets.length)results.push({version:release.tag_name,assets});
    }
    if(releases.length<100)break;
  }
  return results.sort((a,b)=>compareVersions(b.version,a.version));
}
export async function fetchUpdate(repository,fetcher=fetch){
  const repo=normalizeRepository(repository),encoded=repo.split('/').map(encodeURIComponent).join('/');
  const sources=[
    {url:`https://api.github.com/repos/${encoded}/releases/latest`,accept:'application/vnd.github+json',label:'GitHub Releases'},
    {url:`https://raw.githubusercontent.com/${encoded}/HEAD/update.json`,accept:'application/json',label:'GitHub 备用检查地址'},
    {url:`https://github.com/${encoded}/releases/latest/download/update.json`,accept:'application/json',label:'GitHub 发布清单'}
  ];
  let firstError;
  for(const source of sources){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetcher(source.url,{headers:{Accept:source.accept},signal:controller.signal,cache:'no-store'});
      if(response.status===404)throw Error('未找到仓库的正式发布版本，请检查仓库地址和 Releases。');
      if(response.status===403||response.status===429)throw Error('GitHub 暂时限制请求，请稍后重试。');
      if(!response.ok)throw Error(`检查失败（${response.status}），请稍后重试。`);
      const release=await response.json();
      return releaseResult(release,repo,source.label);
    }catch(error){if(!firstError)firstError=error.name==='AbortError'?Error('连接 GitHub 超时，请稍后重试。'):error;}
    finally{clearTimeout(timer);}
  }
  throw firstError||Error('暂时无法连接 GitHub 更新渠道，请稍后重试。');
}
export async function fetchAvailableUpdates(repository,fetcher=fetch){
  const repo=normalizeRepository(repository),results=[];
  const sorted=items=>[...new Map(items.map(r=>[r.version+':'+r.versionCode,r])).values()].sort((a,b)=>compareVersions(b.version,a.version)||b.versionCode-a.versionCode);
  try{
    for(let page=1;;page++){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
      let releases;
      try{
        const response=await fetcher(`https://api.github.com/repos/${repo.split('/').map(encodeURIComponent).join('/')}/releases?per_page=100&page=${page}`,{headers:{Accept:'application/vnd.github+json'},signal:controller.signal,cache:'no-store'});
        if(!response.ok)throw Error('暂时无法获取完整版本列表。');
        releases=await response.json();if(!Array.isArray(releases))throw Error('版本列表格式不正确。');
      }finally{clearTimeout(timer);}
      for(const release of releases){
        try{const result=releaseResult(release,repo,'GitHub Releases');if(result.available&&result.assets.length)results.push(result);}catch{}
      }
      if(releases.length<100)break;
    }
    return {releases:sorted(results),partial:false,checkedAt:new Date().toISOString()};
  }catch{
    const latest=await fetchUpdate(repo,fetcher);
    return {releases:sorted([...results,...(latest.available&&latest.assets.length?[latest]:[])]),partial:true,checkedAt:new Date().toISOString()};
  }
}
let audioDB;
async function openAudioDB(){
  if(!audioDB)audioDB=new Promise((resolve,reject)=>{const request=indexedDB.open('personal-planner-media',1);request.onupgradeneeded=()=>request.result.createObjectStore('audio');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  return audioDB;
}
export async function loadRingtone(){const db=await openAudioDB();return new Promise((resolve,reject)=>{const r=db.transaction('audio').objectStore('audio').get('ringtone');r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});}
export async function storeRingtone(file){const db=await openAudioDB();return new Promise((resolve,reject)=>{const tx=db.transaction('audio','readwrite');if(file)tx.objectStore('audio').put(file,'ringtone');else tx.objectStore('audio').delete('ringtone');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
