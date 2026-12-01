package io.github.lporiaen.dailytasks;

import android.app.NotificationManager;
import android.content.*;

/** Notification actions stop the running alarm directly, without opening the app. */
public class StopReminderReceiver extends BroadcastReceiver {
 public static void stop(Context context){
  context.stopService(new Intent(context,ReminderService.class));
  VibrationHelper.stop(context);
  context.getSharedPreferences("native",Context.MODE_PRIVATE).edit().remove("activeReminder").commit();
  ((NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(200);
 }
 @Override public void onReceive(Context context,Intent intent){stop(context);}
}
