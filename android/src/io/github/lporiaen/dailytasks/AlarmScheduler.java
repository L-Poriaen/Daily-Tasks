package io.github.lporiaen.dailytasks;
import android.app.*;
import android.content.*;
import android.os.Build;
import org.json.*;
public final class AlarmScheduler {
 static PendingIntent pending(Context c,int id,String title,boolean sound,boolean vibrate,int volume){Intent i=new Intent(c,AlarmReceiver.class).putExtra("id",id).putExtra("title",title).putExtra("sound",sound).putExtra("vibrate",vibrate).putExtra("volume",volume);return PendingIntent.getBroadcast(c,id,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 public static synchronized void schedule(Context c){
  android.content.SharedPreferences p=c.getSharedPreferences("native",Context.MODE_PRIVATE);AlarmManager manager=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
  int old=p.getInt("count",0);for(int i=0;i<old;i++){PendingIntent pi=pending(c,1000+i,"",false,false,0);manager.cancel(pi);pi.cancel();}
  int count=0;String error="";
  try{JSONObject doc=new JSONObject(p.getString("schedule","{\"alarms\":[]}"));JSONArray alarms=doc.getJSONArray("alarms");
   PendingIntent show=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
   for(int i=0;i<alarms.length()&&count<600;i++){
    JSONObject a=alarms.getJSONObject(i);long at=a.getLong("at");if(at<=System.currentTimeMillis())continue;
    PendingIntent pi=pending(c,1000+count,a.optString("title","事项提醒"),doc.optBoolean("sound",true),doc.optBoolean("vibration",false),doc.optInt("volume",70));
    if(Build.VERSION.SDK_INT<31||manager.canScheduleExactAlarms())manager.setAlarmClock(new AlarmManager.AlarmClockInfo(at,show),pi);
    else {manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);error="尚未允许精确提醒，锁屏提醒可能延迟。";}
    count++;
   }
  }catch(Exception failure){error="系统闹钟登记失败，请检查精确提醒权限后重新打开应用。";}
  p.edit().putInt("count",count).putString("scheduleError",error).commit();
 }
}
