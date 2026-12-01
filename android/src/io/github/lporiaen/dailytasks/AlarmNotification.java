package io.github.lporiaen.dailytasks;

import android.app.*;
import android.content.Context;
import android.os.Build;
import android.widget.RemoteViews;

/** Alarm card with a stop control in the collapsed, expanded and lockscreen views. */
final class AlarmNotification {
 private static int resource(Context context,String name,String type){
  return context.getResources().getIdentifier(name,type,context.getPackageName());
 }
 private static RemoteViews card(Context context,String title,long when,PendingIntent stop){
  RemoteViews view=new RemoteViews(context.getPackageName(),resource(context,"reminder_notification","layout"));
  view.setTextViewText(resource(context,"reminder_title","id"),title);
  view.setTextViewText(resource(context,"reminder_time","id"),new java.text.SimpleDateFormat("HH:mm",java.util.Locale.getDefault()).format(new java.util.Date(when))+" · 提醒响铃中");
  view.setOnClickPendingIntent(resource(context,"reminder_stop","id"),stop);
  return view;
 }
 private static Notification.Builder builder(Context context,String title,long when,PendingIntent tapStop,PendingIntent stop){
  Notification.Builder builder=new Notification.Builder(context,ReminderNotifications.CHANNEL)
   .setSmallIcon(resource(context,"ic_reminder","drawable")).setContentTitle(title)
   .setContentText("提醒响铃中 · 点按停止提醒关闭铃声和振动").setSubText("事项闹钟")
   .setWhen(when).setShowWhen(true).setColor(0xffb8584c)
   .setContentIntent(tapStop).setDeleteIntent(stop).setOngoing(true).setAutoCancel(false)
   .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC)
   .setStyle(new Notification.DecoratedCustomViewStyle())
   .setCustomContentView(card(context,title,when,stop))
   .setCustomBigContentView(card(context,title,when,stop))
   .setCustomHeadsUpContentView(card(context,title,when,stop))
   .addAction(new Notification.Action.Builder(resource(context,"ic_stop","drawable"),"停止提醒",stop).build());
  if(Build.VERSION.SDK_INT>=31)builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
  return builder;
 }
 static Notification create(Context context,String title,PendingIntent fullScreen,PendingIntent tapStop,PendingIntent stop){
  long when=System.currentTimeMillis();
  // The public lockscreen version has the same stop control, without task details.
  Notification publicCard=builder(context,"事项提醒",when,tapStop,stop).build();
  return builder(context,title,when,tapStop,stop).setFullScreenIntent(fullScreen,true).setPublicVersion(publicCard).build();
 }
}
