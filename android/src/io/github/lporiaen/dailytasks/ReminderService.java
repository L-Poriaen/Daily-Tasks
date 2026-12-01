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
  stopMedia();NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);String channelId="reminders-v4";
  NotificationChannel channel=new NotificationChannel(channelId,"事项闹钟提醒",NotificationManager.IMPORTANCE_HIGH);channel.setSound(null,null);channel.enableVibration(false);channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);nm.createNotificationChannel(channel);
  Intent alarm=new Intent(this,AlarmActivity.class).putExtra("title",intent.getStringExtra("title")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(this,4,alarm,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  PendingIntent stop=PendingIntent.getBroadcast(this,5,new Intent(this,StopReminderReceiver.class).setAction("STOP"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  int layout=getResources().getIdentifier("reminder_notification","layout",getPackageName());
  android.widget.RemoteViews card=new android.widget.RemoteViews(getPackageName(),layout);
  card.setTextViewText(getResources().getIdentifier("reminder_title","id",getPackageName()),intent.getStringExtra("title"));
  card.setOnClickPendingIntent(getResources().getIdentifier("reminder_stop","id",getPackageName()),stop);
  Notification.Builder builder=new Notification.Builder(this,channelId).setSmallIcon(getApplicationInfo().icon).setContentTitle("Daily Tasks · 事项提醒").setContentText(intent.getStringExtra("title")).setContentIntent(open).setDeleteIntent(stop).setAutoCancel(false).setOngoing(true).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setFullScreenIntent(open,true).setCustomContentView(card).setCustomBigContentView(card).setCustomHeadsUpContentView(card).setStyle(new Notification.DecoratedCustomViewStyle()).addAction(new Notification.Action.Builder(null,"停止提醒",stop).build());
  // Redacted lockscreen notifications must retain a usable stop control as well.
  Notification publicCard=new Notification.Builder(this,channelId).setSmallIcon(getApplicationInfo().icon).setContentTitle("Daily Tasks · 事项提醒").setContentText("点按停止提醒关闭铃声和振动").setContentIntent(open).setCustomContentView(card).setStyle(new Notification.DecoratedCustomViewStyle()).setVisibility(Notification.VISIBILITY_PUBLIC).addAction(new Notification.Action.Builder(null,"停止提醒",stop).build()).build();
  Notification notification=builder.setPublicVersion(publicCard).build();
  startForeground(200,notification);long duration=30000;
  try{
   wakeLock=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"DailyTasks:active-reminder");wakeLock.acquire(30000);
   // Duration is read even for vibration-only alarms.
   player=RingtoneStore.player(this);duration=ReminderTiming.duration(player.getDuration());
   if(wakeLock.isHeld())wakeLock.release();wakeLock.acquire(duration+15000);
   if(intent.getBooleanExtra("sound",true)){float gain=Math.max(0,Math.min(100,intent.getIntExtra("volume",70)))/100f;player.setVolume(gain,gain);player.setOnCompletionListener(p->finishReminder());player.start();}
   else{player.release();player=null;}
   getSharedPreferences("native",MODE_PRIVATE).edit().remove("reminderError").apply();
  }catch(Exception error){if(player!=null){player.release();player=null;}getSharedPreferences("native",MODE_PRIVATE).edit().putString("reminderError","铃声播放失败，请重新选择本地音频。").apply();}
  try{org.json.JSONObject active=new org.json.JSONObject();active.put("title",intent.getStringExtra("title"));active.put("until",System.currentTimeMillis()+duration);getSharedPreferences("native",MODE_PRIVATE).edit().putString("activeReminder",active.toString()).apply();}catch(Exception ignored){}
  if(intent.getBooleanExtra("vibrate",false))try{VibrationHelper.start(this,true);}catch(Exception ignored){}
  handler.postDelayed(()->finishReminder(),duration);return START_NOT_STICKY;
 }
 @Override public void onDestroy(){stopMedia();stopForeground(true);getSharedPreferences("native",MODE_PRIVATE).edit().remove("activeReminder").apply();super.onDestroy();}
 @Override public IBinder onBind(Intent intent){return null;}
}
