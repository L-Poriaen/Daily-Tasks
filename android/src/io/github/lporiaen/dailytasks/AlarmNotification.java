package io.github.lporiaen.dailytasks;

import android.app.*;
import android.content.Context;
import android.os.Build;

/** System-rendered alarm notification; no custom views or media controls. */
final class AlarmNotification {
 private static int resource(Context context,String name,String type){
  return context.getResources().getIdentifier(name,type,context.getPackageName());
 }
 private static Notification.Builder builder(Context context,String title,long when,PendingIntent tapStop,PendingIntent stop,boolean focus){
  Notification.Builder builder=new Notification.Builder(context,ReminderNotifications.CHANNEL)
   .setSmallIcon(resource(context,"ic_reminder","drawable")).setContentTitle(title)
   .setContentText("响铃中 · 点按此卡片停止提醒").setSubText("事项闹钟")
   .setWhen(when).setShowWhen(true).setColor(0xffb8584c)
   .setContentIntent(tapStop).setDeleteIntent(stop).setOngoing(true).setAutoCancel(false)
   .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC)
   .setStyle(new Notification.BigTextStyle().bigText("提醒响铃中。点按此卡片或下方「停止提醒」，同时关闭铃声和振动。"))
   .addAction(new Notification.Action.Builder(resource(context,"ic_stop","drawable"),"停止提醒",stop).build());
  if(Build.VERSION.SDK_INT>=31)builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
  if(focus)XiaomiFocus.attach(context,builder,title,when,stop);
  return builder;
 }
 static Notification create(Context context,String title,PendingIntent fullScreen,PendingIntent tapStop,PendingIntent stop){
  return create(context,title,fullScreen,tapStop,stop,true);
 }
 static Notification create(Context context,String title,PendingIntent fullScreen,PendingIntent tapStop,PendingIntent stop,boolean focus){
  long when=System.currentTimeMillis();
  // Both the body and action stop the alarm, including the private lockscreen view.
  Notification publicCard=builder(context,"事项提醒",when,tapStop,stop,focus).build();
  return builder(context,title,when,tapStop,stop,focus).setFullScreenIntent(fullScreen,true).setPublicVersion(publicCard).build();
 }
}
