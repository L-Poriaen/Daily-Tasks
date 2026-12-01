package io.github.lporiaen.dailytasks;
import android.app.*;
import android.content.*;
import android.os.PowerManager;
public class AlarmReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent intent){
  PowerManager.WakeLock handoff=null;
  try{
   handoff=((PowerManager)c.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"DailyTasks:alarm-dispatch");handoff.acquire(15000);
   Intent service=new Intent(c,ReminderService.class);service.putExtras(intent);c.startForegroundService(service);
  }catch(Exception error){
   c.getSharedPreferences("native",Context.MODE_PRIVATE).edit().putString("reminderError","后台提醒启动失败，请检查通知、自启动和省电设置。").apply();
   try{
    NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
    NotificationChannel channel=new NotificationChannel("reminder-fallback-v1","后台事项提醒",NotificationManager.IMPORTANCE_HIGH);
    channel.setSound(intent.getBooleanExtra("sound",true)?android.provider.Settings.System.DEFAULT_ALARM_ALERT_URI:null,new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM).build());
    channel.enableVibration(intent.getBooleanExtra("vibrate",false));nm.createNotificationChannel(channel);
    PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    nm.notify(intent.getIntExtra("id",201),new Notification.Builder(c,"reminder-fallback-v1").setSmallIcon(c.getApplicationInfo().icon).setContentTitle("Daily Tasks").setContentText(intent.getStringExtra("title")).setContentIntent(open).setAutoCancel(true).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).build());
   }catch(Exception ignored){}
   if(handoff!=null&&handoff.isHeld())handoff.release();
  }
  // Successful dispatch keeps the CPU awake briefly until the service takes over.
 }
}
