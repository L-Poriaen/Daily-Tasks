"""Tie a locally built APK to the source inputs before distribution."""
from pathlib import Path
import hashlib
import json
import zipfile
from source_publish import source_files

WEB_FILES={'index.html','app.js','core.js','stats.js','stats-view.js','preferences.js',
           'ringtone.js','task-gestures.js','style.css'}
def build_inputs(root):
    return {name:hashlib.sha256(data).hexdigest() for name,data in source_files(root)
            if name in WEB_FILES or name.startswith(('android/','assets/'))}

def write_build(root,apk):
    apk=Path(apk)
    report={'apkSha256':hashlib.sha256(apk.read_bytes()).hexdigest(),'inputs':build_inputs(root)}
    apk.with_suffix('.build.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')

def verify_build(root,apk):
    root=Path(root);apk=Path(apk)
    report_path=apk.with_suffix('.build.json')
    if not report_path.is_file(): raise RuntimeError('Build source receipt missing; rebuild with python android/build.py')
    report=json.loads(report_path.read_text(encoding='utf-8'))
    if report.get('apkSha256')!=hashlib.sha256(apk.read_bytes()).hexdigest() or report.get('inputs')!=build_inputs(root):
        raise RuntimeError('Source or APK changed since build; rebuild before publishing')
    with zipfile.ZipFile(apk) as archive:
        for name in WEB_FILES:
            if archive.read('assets/www/'+name)!=(root/name).read_bytes():
                raise RuntimeError('APK contains different web source: '+name)
    return True
