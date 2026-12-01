package io.github.lporiaen.dailytasks;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.widget.*;
import org.json.JSONObject;

/** Native alarm surface can be stopped while the secure keyguard remains locked. */
public class AlarmActivity extends Activity {
 final Handler handler=new Handler(Looper.getMainLooper());
 TextView title,time;long opened;
 final Runnable refresh=new Runnable(){public void run(){
  try{
   JSONObject active=new JSONObject(getSharedPreferences("native",MODE_PRIVATE).getString("activeReminder","{}"));
   if(active.optLong("until")>System.currentTimeMillis())title.setText(active.optString("title","事项提醒"));
   else if(SystemClock.elapsedRealtime()-opened>3000){finish();return;}
  }catch(Exception ignored){}
  time.setText(new java.text.SimpleDateFormat("HH:mm",java.util.Locale.getDefault()).format(new java.util.Date()));
  handler.postDelayed(this,400);
 }};
 int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  if(Build.VERSION.SDK_INT>=27){setShowWhenLocked(true);setTurnScreenOn(true);}
  else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED|WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  getWindow().setStatusBarColor(0xfffffff0);getWindow().setNavigationBarColor(0xfffffff0);
  getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
  LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);box.setPadding(dp(28),dp(32),dp(28),dp(32));box.setBackgroundColor(0xfffffff0);
  TextView app=new TextView(this);app.setText("Daily Tasks · 事项提醒");app.setTextSize(17);app.setTextColor(0xff79796e);box.addView(app);
  time=new TextView(this);time.setTextSize(56);time.setTextColor(0xff25271e);box.addView(time);
  title=new TextView(this);title.setText(getIntent().getStringExtra("title"));title.setTextSize(25);title.setTextColor(0xff25271e);title.setGravity(Gravity.CENTER);title.setPadding(0,dp(14),0,dp(30));box.addView(title,new LinearLayout.LayoutParams(-1,-2));
  Button stop=new Button(this);stop.setText("停止提醒");stop.setTextSize(22);stop.setTextColor(Color.WHITE);
  android.graphics.drawable.GradientDrawable background=new android.graphics.drawable.GradientDrawable();background.setColor(0xffdb7769);background.setCornerRadius(dp(32));stop.setBackground(background);
  box.addView(stop,new LinearLayout.LayoutParams(-1,dp(64)));stop.setOnClickListener(v->{StopReminderReceiver.stop(this);finish();});
  TextView hint=new TextView(this);hint.setText("关闭铃声和振动，无需解锁");hint.setTextSize(13);hint.setTextColor(0xff79796e);hint.setPadding(0,dp(18),0,0);box.addView(hint);
  ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.addView(box,new ScrollView.LayoutParams(-1,-1));setContentView(scroll);
 }
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);title.setText(intent.getStringExtra("title"));opened=SystemClock.elapsedRealtime();}
 @Override protected void onStart(){super.onStart();opened=SystemClock.elapsedRealtime();handler.post(refresh);}
 @Override protected void onStop(){handler.removeCallbacksAndMessages(null);super.onStop();}
 @Override protected void onDestroy(){handler.removeCallbacksAndMessages(null);super.onDestroy();}
}
