package io.github.lporiaen.dailytasks;
import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
public class ReminderService extends Service {
 MediaPlayer player;PowerManager.WakeLock wakeLock;Handler handler=new Handler(Looper.getMainLooper());
 void stopMedia(){handler.removeCallbacksAndMessages(null);if(player!=null){player.release();player=null;}VibrationHelper.stop(this);if(wakeLock!=null&&wakeLock.isHeld())wakeLock.release();wakeLock=null;}
 void finishReminder(){stopMedia();getSharedPreferences("native",MODE_PRIVATE).edit().remove("activeReminder").apply();stopForeground(true);stopSelf();}
 @Override public int onStartCommand(Intent intent,int flags,int startId){
  if(intent==null){stopSelf();return START_NOT_STICKY;}
  if("STOP".equals(intent.getAction())){finishReminder();return START_NOT_STICKY;}
  stopMedia();ReminderNotifications.ensureChannel(this);
  // Android 13 permits a foreground service to run without showing its notification.
  // Never start an alarm with no accessible notification-based stop route.
  if(!ReminderNotifications.allowed(this)){
   ReminderNotifications.error(this,"提醒未响铃：应用通知或提醒通道未允许。请在提醒设置中开启通知、锁屏通知与悬浮通知后重试。");
   finishReminder();return START_NOT_STICKY;
  }
  Intent alarm=new Intent(this,AlarmActivity.class).putExtra("title",intent.getStringExtra("title")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(this,4,alarm,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  PendingIntent stop=PendingIntent.getBroadcast(this,5,new Intent(this,StopReminderReceiver.class).setAction("STOP").addFlags(Intent.FLAG_RECEIVER_FOREGROUND),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  PendingIntent tapStop=PendingIntent.getActivity(this,6,new Intent(this,StopReminderActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_NO_HISTORY),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  try{
   Notification notification=AlarmNotification.create(this,intent.getStringExtra("title"),open,tapStop,stop);
   try{startForeground(200,notification);}
   catch(Exception extensionError){startForeground(200,AlarmNotification.create(this,intent.getStringExtra("title"),open,tapStop,stop,false));}
  }
  catch(Exception error){ReminderNotifications.error(this,"系统未能发布提醒通知，已取消响铃。请检查应用通知权限和后台限制。");finishReminder();return START_NOT_STICKY;}
  // Posting is asynchronous in SystemUI. Wait briefly for registration before
  // playing, allowing the stop actions to work even during this short wait.
  awaitNotification(intent,0);return START_NOT_STICKY;
 }
 void awaitNotification(Intent intent,int attempt){
  if(!ReminderNotifications.allowed(this)){ReminderNotifications.error(this,"提醒通知已被关闭，已取消响铃。");finishReminder();return;}
  boolean posted=false;
  try{for(android.service.notification.StatusBarNotification item:ReminderNotifications.manager(this).getActiveNotifications())if(item.getId()==200&&ReminderNotifications.CHANNEL.equals(item.getNotification().getChannelId()))posted=true;}catch(Exception ignored){}
  if(posted){beginPlayback(intent);return;}
  if(attempt>=10){ReminderNotifications.error(this,"系统未登记提醒通知，已取消响铃。请检查应用通知权限。");finishReminder();return;}
  handler.postDelayed(()->awaitNotification(intent,attempt+1),200);
 }
 void beginPlayback(Intent intent){
  long duration=30000;
  try{
   wakeLock=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"DailyTasks:active-reminder");wakeLock.acquire(30000);
   // Duration is read even for vibration-only alarms.
   player=intent.getBooleanExtra("testReminder",false)?RingtoneStore.prepare(this,null):RingtoneStore.player(this);duration=ReminderTiming.duration(player.getDuration());
   if(wakeLock.isHeld())wakeLock.release();wakeLock.acquire(duration+15000);
   if(intent.getBooleanExtra("sound",true)){float gain=Math.max(0,Math.min(100,intent.getIntExtra("volume",70)))/100f;player.setVolume(gain,gain);player.setOnCompletionListener(p->finishReminder());player.start();}
   else{player.release();player=null;}
   getSharedPreferences("native",MODE_PRIVATE).edit().remove("reminderError").apply();
  }catch(Exception error){if(player!=null){player.release();player=null;}getSharedPreferences("native",MODE_PRIVATE).edit().putString("reminderError","铃声播放失败，请重新选择本地音频。").apply();}
  try{org.json.JSONObject active=new org.json.JSONObject();active.put("title",intent.getStringExtra("title"));active.put("until",System.currentTimeMillis()+duration);getSharedPreferences("native",MODE_PRIVATE).edit().putString("activeReminder",active.toString()).apply();}catch(Exception ignored){}
  if(intent.getBooleanExtra("vibrate",false))try{VibrationHelper.start(this,true);}catch(Exception ignored){}
  handler.postDelayed(()->finishReminder(),duration);
 }
 @Override public void onDestroy(){stopMedia();stopForeground(true);getSharedPreferences("native",MODE_PRIVATE).edit().remove("activeReminder").apply();super.onDestroy();}
 @Override public IBinder onBind(Intent intent){return null;}
}
