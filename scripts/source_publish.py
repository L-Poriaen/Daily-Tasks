"""Explicit source allowlist and non-forcing GitHub Git database commits."""
from pathlib import Path
import base64
import hashlib
import json
import re
import zipfile

ROOT_FILES = ['.gitignore', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md',
              'index.html', 'app.js', 'core.js', 'stats.js', 'stats-view.js',
              'preferences.js', 'ringtone.js', 'task-gestures.js', 'style.css',
              'server.mjs', 'package.json']
SOURCE_DIRS = ['android', 'assets', 'scripts', 'tests', 'docs']
BLOCKED_PARTS = {'signing', '.credentials', '.git', '__pycache__', 'node_modules', 'work', 'outputs'}
BLOCKED_SUFFIXES = {'.apk', '.idsig', '.p12', '.jks', '.keystore', '.dpapi', '.pyc', '.pem'}
# Only these retired notification files may be deleted remotely. All other
# files absent from the local snapshot (including update.json) are preserved.
RETIRED_FILES = {
    'android/src/io/github/lporiaen/dailytasks/AlarmNotification.java',
    'android/src/io/github/lporiaen/dailytasks/XiaomiFocus.java',
    'android/res/layout/reminder_notification.xml',
    'tests/XiaomiFocusPayloadTest.java',
    'docs/XIAOMI_FOCUS.md',
}

def source_files(root):
    root=Path(root).resolve()
    files=[root/name for name in ROOT_FILES if (root/name).is_file()]
    for folder in SOURCE_DIRS:
        base=root/folder
        if base.is_symlink(): raise RuntimeError('Symlink source directory is not allowed: '+folder)
        if base.is_dir(): files.extend(p for p in base.rglob('*') if p.is_file())
    result=[]
    for path in files:
        relative=path.relative_to(root)
        if any(part in BLOCKED_PARTS for part in relative.parts) or path.suffix.lower() in BLOCKED_SUFFIXES: continue
        if path.name in {'password.txt', 'local-signing.json', 'github-token.txt'} or path.name.startswith('.env'): continue
        if path.is_symlink() or not path.resolve().is_relative_to(root): raise RuntimeError('Source symlink is not allowed: '+str(relative))
        data=path.read_bytes()
        if re.search(rb'(?:github_pat_[A-Za-z0-9_]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)',data):
            raise RuntimeError('Potential credential in source file: '+relative.as_posix())
        result.append((relative.as_posix(),data))
    return sorted(result)

def blob_sha(data): return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()

def package_source(root,version,files=None):
    files=source_files(root) if files is None else files
    output=Path(root)/'outputs'/f'Daily-Tasks-v{version}-source.zip'
    output.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as archive:
        for name,data in files: archive.writestr('Daily-Tasks/'+name,data)
    return output

def publish_source(root,repo,request,version,build):
    files=source_files(root)
    if not files: raise RuntimeError('No source files selected')
    repository=request('GET',f'/repos/{repo}')
    branch=repository['default_branch']
    from urllib.parse import quote
    ref=f'/repos/{repo}/git/ref/heads/{quote(branch,safe="/")}'
    head=request('GET',ref)['object']['sha']
    parent=request('GET',f'/repos/{repo}/git/commits/{head}')
    remote=request('GET',f'/repos/{repo}/git/trees/{parent["tree"]["sha"]}?recursive=1')
    if remote.get('truncated'): raise RuntimeError('Remote tree too large to verify safely')
    entries={item['path']:item for item in remote['tree']}
    changes=[]
    for name,data in files:
        sha=blob_sha(data)
        if entries.get(name,{}).get('sha')==sha: continue
        blob=request('POST',f'/repos/{repo}/git/blobs',{'content':base64.b64encode(data).decode(),'encoding':'base64'})
        if blob['sha']!=sha: raise RuntimeError('Source upload mismatch: '+name)
        changes.append({'path':name,'mode':'100644','type':'blob','sha':sha})
    local_names={name for name,_ in files}
    retired={name for name in RETIRED_FILES if name in entries and name not in local_names}
    for name in sorted(retired):
        if entries[name]['type']!='blob': raise RuntimeError('Retired path is not a file: '+name)
        changes.append({'path':name,'mode':'100644','type':'blob','sha':None})
    # Preserve every unrelated remote file, including the update channel manifest.
    if changes:
        tree=request('POST',f'/repos/{repo}/git/trees',{'base_tree':parent['tree']['sha'],'tree':changes})
        commit=request('POST',f'/repos/{repo}/git/commits',{'message':f'Publish Daily Tasks v{version} source (build {build})','tree':tree['sha'],'parents':[head]})
        request('PATCH',f'/repos/{repo}/git/refs/heads/{quote(branch,safe="/")}',{'sha':commit['sha'],'force':False})
        head=commit['sha']
    verified=request('GET',f'/repos/{repo}/git/trees/{head}?recursive=1')
    tree_map={item['path']:item['sha'] for item in verified['tree'] if item['type']=='blob'}
    if verified.get('truncated') or any(tree_map.get(name)!=blob_sha(data) for name,data in files) or retired.intersection(tree_map):
        raise RuntimeError('Committed source verification failed')
    report={'repository':repo,'version':version,'versionCode':build,'branch':branch,'commit':head,
            'url':f'https://github.com/{repo}/commit/{head}','fileCount':len(files),'changedFiles':len(changes)}
    output=Path(root)/'outputs';output.mkdir(exist_ok=True)
    (output/'source-commit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('Source committed and verified:',report['url'],flush=True)
    return report,files
