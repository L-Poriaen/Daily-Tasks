"""Publish a verified APK through GitHub's API; resume a partially uploaded draft.

Credentials are provided in the process environment by publish-github.ps1.
Never print or include credentials in arguments, files, or release assets.
"""
from pathlib import Path
import argparse, hashlib, json, os, re, subprocess, time, ssl
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from source_publish import publish_source, package_source
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
REPO = 'L-Poriaen/Daily-Tasks'
API = 'https://api.github.com'
TOKEN = os.environ.get('DAILY_TASKS_GITHUB_TOKEN', '')
REPLACE = False
TLS = ssl.create_default_context()
# Use roots already trusted by the workspace's Windows account when the
# credential process runs with a different Windows certificate store.
EXTRA_ROOTS = ROOT/'work/github-trusted-roots.pem'
if EXTRA_ROOTS.exists(): TLS.load_verify_locations(cafile=str(EXTRA_ROOTS))

def request(method, route, data=None, content_type='application/json', authenticated=True):
    url = route if route.startswith('https://') else API + route
    if not url.startswith((API+'/', 'https://uploads.github.com/')):
        raise RuntimeError('Unsupported publishing host')
    print(method, url.split('?')[0], flush=True)
    if isinstance(data, dict): data = json.dumps(data, ensure_ascii=False).encode('utf-8')
    headers = {'Accept':'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28', 'User-Agent':'Daily-Tasks-Publisher'}
    if authenticated: headers['Authorization'] = 'Bearer ' + TOKEN
    if data is not None: headers['Content-Type'] = content_type
    for attempt in range(3):
        try:
            with urlopen(Request(url, data=data, headers=headers, method=method), timeout=90, context=TLS) as response:
                body = response.read()
                return json.loads(body) if body else None
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2: raise
        except (URLError, TimeoutError):
            # Mutations can succeed despite a lost response. Reconcile on rerun.
            if method not in ('GET', 'DELETE') or attempt == 2: raise
        time.sleep(2 * (attempt+1))

def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def validate_apk(path):
    tools=ROOT/'work/toolchain'
    java=next((tools/'microsoft-jdk').glob('*/bin/java.exe'))
    signer=tools/'build-tools/android-15/lib/apksigner.jar'
    def certificate(apk):
        result=subprocess.run([str(java),'-jar',str(signer),'verify','--print-certs',str(apk)],check=True,capture_output=True,text=True)
        return next(line for line in result.stdout.splitlines() if 'certificate SHA-256 digest:' in line)
    reference=ROOT/'outputs/Daily-Tasks-v0.1.1.apk'
    if not reference.exists() or certificate(path)!=certificate(reference): raise RuntimeError('Signing certificate does not match the installed release')
    result=subprocess.run([str(tools/'build-tools/android-15/aapt2.exe'),'dump','badging',str(path)],check=True,capture_output=True,text=True)
    match=re.search(r"package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'",result.stdout)
    if not match or match[1]!='io.github.lporiaen.dailytasks': raise RuntimeError('Incorrect Android package')
    return match[3],int(match[2])

def ensure_repository():
    user=request('GET','/user')
    if user['login'].lower()!='l-poriaen': raise RuntimeError('Expected GitHub account L-Poriaen')
    repo=request('GET','/repos/'+REPO)
    if not repo.get('permissions',{}).get('push'): raise RuntimeError('Contents write permission required')
    try: request('GET','/repos/'+REPO+'/contents/README.md')
    except HTTPError as error:
        if error.code!=404: raise
        import base64
        readme=('# Daily Tasks\n\nAndroid personal schedule and task planner.\n\n'
                '[Download the latest APK](https://github.com/'+REPO+'/releases/latest)\n\n'
                'Android 8.0+. Install new versions over the existing app to keep local data.\n'
                'Xiaomi / HyperOS: allow notifications, exact alarms, autostart and unrestricted battery usage.\n\n'
                'Official updates use signed APKs in GitHub Releases. No GitHub token is needed in the app.\n')
        request('PUT','/repos/'+REPO+'/contents/README.md',{'message':'Initialize Daily Tasks update channel','content':base64.b64encode(readme.encode()).decode()})

def asset_list(release_id): return request('GET',f'/repos/{REPO}/releases/{release_id}/assets?per_page=100')

def upload(release, path):
    checksum='sha256:'+digest(path)
    remote_assets=asset_list(release['id'])
    existing=next((a for a in remote_assets if a['name']==path.name),None)
    # GitHub may normalize non-ASCII filenames, e.g. a Chinese .md name to
    # default.md. Match the verified contents when resuming such an upload.
    if existing is None and not path.name.isascii():
        existing=next((a for a in remote_assets if a.get('digest')==checksum),None)
        if existing is None and REPLACE: existing=next((a for a in remote_assets if a['name']=='default'+path.suffix),None)
    if existing:
        if existing.get('digest')==checksum and existing.get('state')=='uploaded':
            print('Already uploaded:',path.name,flush=True);return existing
        if not release['draft'] and path.name!='update.json' and not REPLACE: raise RuntimeError('Published asset differs; create a new version rather than replacing it: '+path.name)
        request('DELETE',f"/repos/{REPO}/releases/assets/{existing['id']}")
    print('Uploading:',path.name,flush=True)
    return request('POST',release['upload_url'].split('{')[0]+'?name='+quote(path.name),path.read_bytes(),'application/octet-stream')

def main():
    global REPLACE
    if not TOKEN: raise RuntimeError('Connect the GitHub publisher first')
    parser=argparse.ArgumentParser();parser.add_argument('--apk');parser.add_argument('--notes');parser.add_argument('--replace',action='store_true');parser.add_argument('--source-only',action='store_true');args=parser.parse_args()
    REPLACE=args.replace
    local_version=re.search(r"APP_VERSION='([^']+)'",(ROOT/'preferences.js').read_text(encoding='utf-8'))[1]
    if args.source_only:
        ensure_repository()
        build=int(re.search(r'APP_BUILD=(\d+)',(ROOT/'preferences.js').read_text(encoding='utf-8'))[1])
        publish_source(ROOT,REPO,request,local_version,build)
        return
    apk=Path(args.apk) if args.apk else ROOT/f'outputs/Daily-Tasks-v{local_version}.apk'
    version,code=validate_apk(apk);tag='v'+version
    stage=ROOT/'work/release-stage'/tag;stage.mkdir(parents=True,exist_ok=True)
    checksum=stage/'SHA256SUMS.txt';checksum.write_text(digest(apk)+'  '+apk.name+'\n',encoding='utf-8')
    notes_path=Path(args.notes) if args.notes else ROOT/'work/release_notes.md'
    notes=notes_path.read_text(encoding='utf-8')
    notes=re.sub(r'<!-- daily-tasks-build:\d+ -->','',notes).rstrip()+f'\n\n<!-- daily-tasks-build:{code} -->\n'
    from build_provenance import verify_build
    verify_build(ROOT,apk)
    ensure_repository()
    source_report,source_files=publish_source(ROOT,REPO,request,version,code)
    source=package_source(ROOT,version,source_files)
    notes+=f'\nSource: {source_report["url"]}\n'
    assets=[apk,checksum,ROOT/'outputs/安装与使用说明.md',source]
    try: release=request('GET',f'/repos/{REPO}/releases/tags/{tag}')
    except HTTPError as error:
        if error.code!=404: raise
        release=request('POST',f'/repos/{REPO}/releases',{'tag_name':tag,'target_commitish':source_report['commit'],'name':'Daily Tasks '+tag,'body':notes,'draft':True,'prerelease':False})
    if release['prerelease']: raise RuntimeError('Cannot publish a prerelease as the official update channel')
    urls=[]
    for asset in assets:
        item=upload(release,asset)
        if item['size']!=asset.stat().st_size: raise RuntimeError('Uploaded size mismatch')
        if item.get('digest')!='sha256:'+digest(asset): raise RuntimeError('GitHub asset checksum mismatch')
        # Draft asset URLs can contain an untagged-* placeholder that changes
        # on publication; construct the final URL from the explicit tag.
        urls.append({'name':item['name'],'size':item['size'],'digest':'sha256:'+digest(asset),'browser_download_url':f'https://github.com/{REPO}/releases/download/{quote(tag,safe="")}/{quote(item["name"],safe="")}'})
    manifest=stage/'update.json'
    manifest.write_text(json.dumps({'schemaVersion':1,'tag_name':tag,'versionCode':code,'sourceCommit':source_report['commit'],'sourceUrl':source_report['url'],'html_url':f'https://github.com/{REPO}/releases/tag/{tag}','body':notes,'draft':False,'prerelease':False,'assets':urls},ensure_ascii=False,indent=2),encoding='utf-8')
    upload(release,manifest)
    if REPLACE or release['draft']:
        request('PATCH',f"/repos/{REPO}/releases/{release['id']}",{'body':notes})
    if release['draft']:
        request('PATCH',f"/repos/{REPO}/releases/{release['id']}",{'tag_name':tag,'target_commitish':source_report['commit'],'draft':False,'make_latest':'true'})
    latest=request('GET',f'/repos/{REPO}/releases/latest?verify={time.time_ns()}',authenticated=False)
    if latest['tag_name']!=tag: raise RuntimeError('Latest release does not match the published version')
    public_assets={a['name']:a for a in latest['assets']}
    for asset in [*assets,manifest]:
        matched=public_assets.get(asset.name,{})
        if not matched and not asset.name.isascii(): matched=next((a for a in latest['assets'] if a.get('digest')=='sha256:'+digest(asset)),{})
        if matched.get('digest')!='sha256:'+digest(asset): raise RuntimeError('Public asset verification failed: '+asset.name)
    import base64
    channel_route=f'/repos/{REPO}/contents/update.json'
    payload={'message':'Update stable channel to '+tag,'content':base64.b64encode(manifest.read_bytes()).decode(),'branch':request('GET',f'/repos/{REPO}')['default_branch']}
    try:
        existing=request('GET',channel_route)
        payload['sha']=existing['sha']
        channel_changed=base64.b64decode(existing['content'])!=manifest.read_bytes()
    except HTTPError as error:
        if error.code!=404: raise
        channel_changed=True
    if channel_changed: request('PUT',channel_route,payload)
    report={'repository':REPO,'version':tag,'release':latest['html_url'],'apk':public_assets[apk.name]['browser_download_url'],'sha256':digest(apk),'assets':[{'name':a['name'],'size':a['size'],'url':a['browser_download_url']} for a in latest['assets']]}
    (ROOT/'outputs/published-release.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('Published and verified:',latest['html_url'],flush=True)

if __name__=='__main__':
    try: main()
    except HTTPError as error:
        print(f'GitHub API HTTP {error.code}. Check Contents write permission, token expiry and repository access. No credential was printed.')
        raise SystemExit(1)
    except Exception as error:
        print(type(error).__name__+': '+str(error));raise SystemExit(1)
