"""Run the real notification permission gate against small Android API fakes.

This checks denied permissions and API boundaries; it cannot validate vendor UI.
"""
from pathlib import Path
import os
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class NotificationGateTests(unittest.TestCase):
    def test_permissions_channel_groups_and_android_8_compatibility(self):
        javac = shutil.which('javac')
        if not javac and os.environ.get('JAVA_HOME'):
            javac = str(Path(os.environ['JAVA_HOME'])/'bin/javac.exe')
        if not javac:
            javac = next((str(p) for p in (ROOT/'work/toolchain/microsoft-jdk').glob('*/bin/javac.exe')), None)
        if not javac:
            self.skipTest('JDK 17 required for native notification policy test')
        java = str(Path(javac).with_name('java.exe' if os.name == 'nt' else 'java'))
        sources = {
            'android/os/Build.java': 'package android.os; public class Build {public static class VERSION {public static int SDK_INT=26;}}',
            'android/content/pm/PackageManager.java': 'package android.content.pm; public class PackageManager {public static final int PERMISSION_GRANTED=0;}',
            'android/content/SharedPreferences.java': 'package android.content; public class SharedPreferences {public SharedPreferences edit(){return this;}public SharedPreferences putString(String k,String v){return this;}public boolean commit(){return true;}}',
            'android/content/Context.java': '''package android.content; public class Context {
                public static final String NOTIFICATION_SERVICE="notification";public static final int MODE_PRIVATE=0;
                public int permission=0;public android.app.NotificationManager nm=new android.app.NotificationManager();
                public Object getSystemService(String s){return nm;}public int checkSelfPermission(String s){return permission;}
                public SharedPreferences getSharedPreferences(String s,int m){return new SharedPreferences();}}''',
            'android/app/Notification.java': 'package android.app; public class Notification {public static final int VISIBILITY_PUBLIC=1;}',
            'android/app/NotificationChannel.java': '''package android.app; public class NotificationChannel {
                public int importance=4;public String group=null;public NotificationChannel(String id,String name,int value){importance=value;}
                public void setSound(Object a,Object b){}public void enableVibration(boolean b){}public void setLockscreenVisibility(int v){}
                public int getImportance(){return importance;}public String getGroup(){return group;}}''',
            'android/app/NotificationChannelGroup.java': 'package android.app;public class NotificationChannelGroup {public boolean blocked=false;public boolean isBlocked(){return blocked;}}',
            'android/app/NotificationManager.java': '''package android.app;public class NotificationManager {
                public static final int IMPORTANCE_HIGH=4,IMPORTANCE_NONE=0;public boolean enabled=true;
                public NotificationChannel channel=new NotificationChannel("id","name",4);public NotificationChannelGroup group=new NotificationChannelGroup();
                public boolean areNotificationsEnabled(){return enabled;}public NotificationChannel getNotificationChannel(String s){return channel;}
                public void createNotificationChannel(NotificationChannel c){}public NotificationChannelGroup getNotificationChannelGroup(String s){
                if(android.os.Build.VERSION.SDK_INT<28)throw new AssertionError("API 28 called on Android 8");return group;}}''',
            'io/github/lporiaen/dailytasks/NotificationGateTest.java': '''package io.github.lporiaen.dailytasks;
                import android.content.Context;import android.os.Build;
                public class NotificationGateTest {
                 static void expect(boolean value,Context c){if(ReminderNotifications.allowed(c)!=value)throw new AssertionError("Incorrect gate SDK "+Build.VERSION.SDK_INT);}
                 public static void main(String[] args){
                  for(int sdk:new int[]{26,27,28,32,33,35}){
                   Build.VERSION.SDK_INT=sdk;Context c=new Context();expect(true,c);
                   c.nm.enabled=false;expect(false,c);c.nm.enabled=true;
                   c.permission=-1;expect(sdk<33,c);c.permission=0;
                   c.nm.channel.importance=0;expect(false,c);c.nm.channel.importance=4;
                   c.nm.channel.group="test";c.nm.group.blocked=true;expect(sdk<28,c);
                   c.nm.group.blocked=false;expect(true,c);
                  }
                  System.out.println("PASS notification gate on API 26/27/28/32/33/35");
                 }}''',
        }
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for name, text in sources.items():
                path=root/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(text,encoding='utf-8')
            real = ROOT/'android/src/io/github/lporiaen/dailytasks/ReminderNotifications.java'
            classes=root/'classes';classes.mkdir()
            subprocess.run([javac,'-encoding','UTF-8','-d',str(classes),str(real),*[str(root/n) for n in sources]],check=True,capture_output=True)
            result=subprocess.run([java,'-cp',str(classes),'io.github.lporiaen.dailytasks.NotificationGateTest'],check=True,capture_output=True,text=True)
            self.assertIn('PASS notification gate',result.stdout)


if __name__ == '__main__':
    unittest.main()
