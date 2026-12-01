from pathlib import Path
import subprocess,shutil,zipfile,secrets,json,hashlib,re,os,sys
ROOT=Path(__file__).resolve().parent.parent
TOOLS=ROOT/'work/toolchain'
java_home=os.environ.get('JAVA_HOME')
JAVA=Path(java_home)/'bin/java.exe' if java_home else next((TOOLS/'microsoft-jdk').glob('*/bin/java.exe'),None)
if JAVA is None or not JAVA.is_file():raise SystemExit('Install JDK 17 and set JAVA_HOME, or place it under work/toolchain/microsoft-jdk/')
JAVAC=JAVA.with_name('javac.exe');KEYTOOL=JAVA.with_name('keytool.exe')
sdk=os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
if os.environ.get('ANDROID_BUILD_TOOLS'):BUILD=Path(os.environ['ANDROID_BUILD_TOOLS'])
elif sdk:
 versions=[p for p in (Path(sdk)/'build-tools').glob('*') if p.is_dir() and p.name.split('.')[0].isdigit()]
 if not versions:raise SystemExit('Install Android SDK Build Tools 35.x')
 BUILD=max(versions,key=lambda p:tuple(int(n) for n in re.findall(r'\d+',p.name)))
else:BUILD=TOOLS/'build-tools/android-15'
PLATFORM=Path(sdk)/'platforms/android-35/android.jar' if sdk else TOOLS/'platform/android-35/android.jar'
if not PLATFORM.is_file() or not (BUILD/'aapt2.exe').is_file():raise SystemExit('Install Android SDK Platform 35 and Build Tools; set ANDROID_HOME')
OUT=ROOT/'outputs';OUT.mkdir(exist_ok=True)
WORK=ROOT/'work/android-build';WORK.mkdir(exist_ok=True)
# Rebuild generated resources and classes from the current source only. In
# particular, removed anonymous callbacks must not survive in classes.jar.
for folder in ('compiled','classes','dex'):
 generated=WORK/folder
 if generated.exists():shutil.rmtree(generated)
ASSETS=WORK/'assets/www';ASSETS.mkdir(parents=True,exist_ok=True)
def run(*args):
 print('Running',Path(str(args[0])).name,flush=True)
 subprocess.run([str(a) for a in args],cwd=ROOT,check=True)
for f in ['index.html','app.js','core.js','stats.js','stats-view.js','preferences.js','ringtone.js','task-gestures.js','style.css']:
 shutil.copy2(ROOT/f,ASSETS/f)
shutil.copytree(ROOT/'assets',ASSETS/'assets',dirs_exist_ok=True,ignore=shutil.ignore_patterns('cycling.webp','lunar.js'))
# Windows aapt2 cannot open Chinese file paths. Restore the public filename
# inside the ZIP after packaging through an ASCII staging name.
ringtone=ASSETS/'assets/冰冰冰.mp3'
if ringtone.exists():ringtone.replace(ASSETS/'assets/bingbingbing.mp3')
compiled=WORK/'compiled';compiled.mkdir(exist_ok=True)
run(BUILD/'aapt2.exe','compile','--dir',ROOT/'android/res','-o',compiled)
base=WORK/'resources.apk'
run(BUILD/'aapt2.exe','link','-o',base,'-I',PLATFORM,'--manifest',ROOT/'android/AndroidManifest.xml','-A',WORK/'assets','-0','mp3','--min-sdk-version','26','--target-sdk-version','35',*compiled.glob('*.flat'))
renamed=WORK/'renamed-resources.apk'
with zipfile.ZipFile(base) as source,zipfile.ZipFile(renamed,'w') as target:
 for entry in source.infolist():
  data=source.read(entry.filename)
  if entry.filename=='assets/www/assets/bingbingbing.mp3':entry.filename='assets/www/assets/冰冰冰.mp3'
  target.writestr(entry,data)
renamed.replace(base)
classes=WORK/'classes';classes.mkdir(exist_ok=True)
sources=list((ROOT/'android/src').rglob('*.java'))
run(JAVAC,'-encoding','UTF-8','-source','8','-target','8','-classpath',PLATFORM,'-d',classes,*sources)
jar=WORK/'classes.jar'
with zipfile.ZipFile(jar,'w') as z:
 for f in classes.rglob('*.class'):z.write(f,f.relative_to(classes).as_posix())
dex=WORK/'dex';dex.mkdir(exist_ok=True)
run(JAVA,'-cp',BUILD/'lib/d8.jar','com.android.tools.r8.D8','--release','--min-api','26','--lib',PLATFORM,'--output',dex,jar)
unsigned=WORK/'unsigned.apk';shutil.copy2(base,unsigned)
with zipfile.ZipFile(unsigned,'a') as z:
 for f in dex.glob('*.dex'):z.write(f,f.name)
aligned=WORK/'aligned.apk'
run(BUILD/'zipalign.exe','-f','-p','4',unsigned,aligned)
signing=ROOT/'android/signing';signing.mkdir(exist_ok=True)
config=signing/'local-signing.json';key=signing/'daily-tasks-release.p12'
if not config.exists():
 password=secrets.token_urlsafe(36)
 config.write_text(json.dumps({'storePassword':password,'alias':'daily-tasks'}),encoding='utf-8')
else:password=json.loads(config.read_text())['storePassword']
store=signing/'password.txt';store.write_text(password,encoding='utf-8')
if not key.exists():run(KEYTOOL,'-genkeypair','-keystore',key,'-storetype','PKCS12','-storepass:file',store,'-keypass:file',store,'-alias','daily-tasks','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Daily Tasks, OU=Personal, O=Daily Tasks, C=CN')
version=re.search(r"APP_VERSION='([^']+)'",(ROOT/'preferences.js').read_text(encoding='utf-8'))[1]
apk=OUT/f'Daily-Tasks-v{version}.apk'
run(JAVA,'-jar',BUILD/'lib/apksigner.jar','sign','--ks',key,'--ks-pass','file:'+str(store),'--ks-key-alias','daily-tasks','--out',apk,aligned)
run(JAVA,'-jar',BUILD/'lib/apksigner.jar','verify','--verbose',apk)
run(BUILD/'aapt2.exe','dump','badging',apk)
digest=hashlib.sha256(apk.read_bytes()).hexdigest()
(OUT/'SHA256SUMS.txt').write_text(digest+'  '+apk.name+'\n',encoding='utf-8')
print('APK:',apk,'SHA256:',digest,flush=True)
sys.path.insert(0,str(ROOT/'scripts'))
from build_provenance import write_build
write_build(ROOT,apk)
