package io.github.lporiaen.dailytasks;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;

final class ReminderNotifications {
 static final String CHANNEL="reminders-v4";
 static NotificationManager manager(Context c){return (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);}
 static void ensureChannel(Context c){
  NotificationChannel channel=new NotificationChannel(CHANNEL,"事项闹钟提醒",NotificationManager.IMPORTANCE_HIGH);
  channel.setSound(null,null);channel.enableVibration(false);channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
  manager(c).createNotificationChannel(channel);
 }
 static boolean allowed(Context c){
  if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED)return false;
  if(!manager(c).areNotificationsEnabled())return false;
  NotificationChannel channel=manager(c).getNotificationChannel(CHANNEL);
  if(channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE)return false;
  if(Build.VERSION.SDK_INT>=28&&channel!=null&&channel.getGroup()!=null){NotificationChannelGroup group=manager(c).getNotificationChannelGroup(channel.getGroup());if(group!=null&&group.isBlocked())return false;}
  return true;
 }
 static void error(Context c,String text){c.getSharedPreferences("native",Context.MODE_PRIVATE).edit().putString("reminderError",text).commit();}
}
