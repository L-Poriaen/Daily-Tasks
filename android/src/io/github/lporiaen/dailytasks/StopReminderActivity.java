package io.github.lporiaen.dailytasks;

import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowManager;

/** A notification body tap is also a direct stop route, without entering MainActivity. */
public class StopReminderActivity extends Activity {
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  if(Build.VERSION.SDK_INT>=27)setShowWhenLocked(true);
  else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
  StopReminderReceiver.stop(this);finish();
 }
}
