package io.github.lporiaen.dailytasks;
import android.content.*;
public class BootReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent i){AlarmScheduler.schedule(c);}
}
