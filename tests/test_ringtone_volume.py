"""Exercise the native gain helper, including unsupported audio effects."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class RingtoneVolumeTests(unittest.TestCase):
    def test_gain_downgrade_release_and_unsupported_effect(self):
        javac = shutil.which('javac') or next((str(p) for p in (ROOT/'work/toolchain/microsoft-jdk').glob('*/bin/javac.exe')), None)
        if not javac:
            self.skipTest('JDK required')
        java = Path(javac).with_name('java.exe' if Path(javac).suffix == '.exe' else 'java')
        sources = {
            'android/media/MediaPlayer.java': '''package android.media;
                public class MediaPlayer {public float volume;public int getAudioSessionId(){return 42;}
                public void setVolume(float l,float r){if(l!=r)throw new AssertionError();volume=l;}}''',
            'android/media/audiofx/LoudnessEnhancer.java': '''package android.media.audiofx;
                public class LoudnessEnhancer {public static LoudnessEnhancer last;public static boolean fail;
                public int gain;public boolean enabled,released;
                public LoudnessEnhancer(int id){if(fail)throw new RuntimeException();if(id!=42)throw new AssertionError();last=this;}
                public void setTargetGain(int g){gain=g;}public void setEnabled(boolean e){enabled=e;}public void release(){released=true;}}''',
            'io/github/lporiaen/dailytasks/RingtoneVolumeTest.java': '''package io.github.lporiaen.dailytasks;
                import android.media.MediaPlayer;import android.media.audiofx.LoudnessEnhancer;
                public class RingtoneVolumeTest {
                static void check(boolean ok){if(!ok)throw new AssertionError();}
                public static void main(String[] args){
                MediaPlayer p=new MediaPlayer();RingtoneVolume v=new RingtoneVolume(p);
                v.set(70);check(Math.abs(p.volume-.7f)<.001&&LoudnessEnhancer.last==null);
                v.set(200);LoudnessEnhancer e=LoudnessEnhancer.last;check(p.volume==1&&e.enabled&&e.gain==602);
                v.set(150);check(LoudnessEnhancer.last==e&&e.gain==352);
                v.set(50);check(!e.enabled&&e.gain==0&&p.volume==.5f);
                v.set(-1);check(p.volume==0&&!e.enabled);v.set(999);check(p.volume==1&&e.gain==602);
                v.release();v.release();check(e.released);
                LoudnessEnhancer.fail=true;RingtoneVolume fallback=new RingtoneVolume(p);
                fallback.set(200);check(p.volume==1);fallback.set(0);check(p.volume==0);fallback.release();
                System.out.println("PASS native ringtone gain");}}''',
        }
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for name,source in sources.items():
                path=root/name
                path.parent.mkdir(parents=True,exist_ok=True)
                path.write_text(source,encoding='utf-8')
            classes=root/'classes'
            classes.mkdir()
            subprocess.run([javac,'-encoding','UTF-8','-d',str(classes),str(ROOT/'android/src/io/github/lporiaen/dailytasks/RingtoneVolume.java'),*[str(root/n) for n in sources]],check=True,capture_output=True)
            result=subprocess.run([str(java),'-cp',str(classes),'io.github.lporiaen.dailytasks.RingtoneVolumeTest'],check=True,capture_output=True,text=True)
            self.assertIn('PASS native ringtone gain',result.stdout)
