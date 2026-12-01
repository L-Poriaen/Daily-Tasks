package io.github.lporiaen.dailytasks;
import android.app.*;
import android.content.*;
import android.os.PowerManager;
public class AlarmReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent intent){
  ReminderNotifications.ensureChannel(c);
  if(!ReminderNotifications.allowed(c)){ReminderNotifications.error(c,"提醒未响铃：应用通知或提醒通道未允许，请先开启应用通知和锁屏通知。");return;}
  PowerManager.WakeLock handoff=null;
  try{
   handoff=((PowerManager)c.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"DailyTasks:alarm-dispatch");handoff.acquire(15000);
   Intent service=new Intent(c,ReminderService.class);service.putExtras(intent);c.startForegroundService(service);
  }catch(Exception error){
   c.getSharedPreferences("native",Context.MODE_PRIVATE).edit().putString("reminderError","后台提醒启动失败，请检查通知、自启动和省电设置。").apply();
   try{
    NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
    NotificationChannel channel=new NotificationChannel("reminder-fallback-v2","后台事项提醒",NotificationManager.IMPORTANCE_HIGH);
    channel.setSound(null,new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM).build());
    channel.enableVibration(intent.getBooleanExtra("vibrate",false));nm.createNotificationChannel(channel);
    PendingIntent open=PendingIntent.getActivity(c,6,new Intent(c,StopReminderActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_NO_HISTORY),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    nm.notify(200,new Notification.Builder(c,"reminder-fallback-v2").setSmallIcon(c.getApplicationInfo().icon).setContentTitle("Daily Tasks").setContentText(intent.getStringExtra("title")).setContentIntent(open).addAction(new Notification.Action.Builder(null,"停止提醒",PendingIntent.getBroadcast(c,5,new Intent(c,StopReminderReceiver.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT)).build()).setAutoCancel(true).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).build());
   }catch(Exception ignored){}
   if(handoff!=null&&handoff.isHeld())handoff.release();
  }
  // Successful dispatch keeps the CPU awake briefly until the service takes over.
 }
}
