package io.github.lporiaen.dailytasks;

import android.app.*;
import android.os.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.webkit.*;
import android.view.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import android.util.Base64;
import org.json.*;

public class MainActivity extends Activity {
    static final String ORIGIN="https://appassets.androidplatform.net";
    WebView web;
    android.widget.FrameLayout content;
    ApkUpdater updater;
    ValueCallback<Uri[]> fileCallback;
    byte[] exportBytes;
    static final int PICK=41, EXPORT=42, ALARM_RINGTONE=43, ALARM_FILE=44;
    MediaPlayer ringtonePreview;
    RingtoneVolume previewVolume;
    Handler previewHandler=new Handler(Looper.getMainLooper());
    void stopPreview(){previewHandler.removeCallbacksAndMessages(null);if(previewVolume!=null){previewVolume.release();previewVolume=null;}if(ringtonePreview!=null){ringtonePreview.release();ringtonePreview=null;}}
    void chooseAlarmRingtone(){
        stopPreview();
        String previous=getSharedPreferences("native",MODE_PRIVATE).getString("ringtoneUri","");
        Intent intent=new Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE,RingtoneManager.TYPE_ALARM)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE,"选择闹钟铃声")
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT,false)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT,true)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI,Settings.System.DEFAULT_ALARM_ALERT_URI)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI,previous.isEmpty()?null:Uri.parse(previous));
        try{startActivityForResult(intent,ALARM_RINGTONE);}
        catch(ActivityNotFoundException unavailable){
            message("系统未提供闹钟铃声选择器，改用音频文件选择。");
            try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("audio/*").addCategory(Intent.CATEGORY_OPENABLE),ALARM_FILE);}
            catch(Exception error){message("无法打开铃声选择，请检查系统铃声应用。");}
        }catch(Exception error){message("无法打开系统闹钟铃声选择器。");}
    }
    void importAlarmRingtone(Uri uri){
        if(uri==null)return;
        new Thread(()->{
            try(InputStream input=getContentResolver().openInputStream(uri)){
                if(input==null)throw new IOException("No audio");
                android.media.Ringtone ringtone=RingtoneManager.getRingtone(this,uri);
                String title=ringtone!=null?ringtone.getTitle(this):"自选闹钟铃声";
                RingtoneStore.save(this,input,title,uri.toString());
                runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript("window.dailyTasksRingtoneSelected && window.dailyTasksRingtoneSelected()",null);});
            }catch(Exception error){message("未能读取所选铃声，请选择已下载到本机的音频（20 MB 以内）。原铃声已保留。");}
        },"ringtone-import").start();
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        updater=new ApkUpdater(this);
        getWindow().setStatusBarColor(0xfffffff0);
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xfffffff0));
        getWindow().getDecorView().setBackgroundColor(0xfffffff0);
        getWindow().setNavigationBarColor(0xfffff1ba);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web=new WebView(this);web.setBackgroundColor(0xfffffff0);
        content=new android.widget.FrameLayout(this);content.setBackgroundColor(0xfffffff0);
        content.addView(web,new android.widget.FrameLayout.LayoutParams(-1,-1));setContentView(content);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            content.setOnApplyWindowInsetsListener((view,insets)->{
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                android.graphics.Insets keyboard=insets.getInsets(WindowInsets.Type.ime());
                view.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,keyboard.bottom));
                return WindowInsets.CONSUMED;
            });content.requestApplyInsets();
        }
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setDatabaseEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setMediaPlaybackRequiresUserGesture(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSupportMultipleWindows(false);
        web.addJavascriptInterface(new Bridge(),"DailyTasksAndroid");
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                Uri uri=request.getUrl();
                if(!"appassets.androidplatform.net".equals(uri.getHost()))return null;
                String path=uri.getPath();
                if(path==null||!path.startsWith("/assets/")||path.contains(".."))return new WebResourceResponse("text/plain","utf-8",null);
                String name=path.substring(8);
                try{String mime=name.endsWith(".js")||name.endsWith(".mjs")?"text/javascript":name.endsWith(".css")?"text/css":name.endsWith(".html")?"text/html":name.endsWith(".mp3")?"audio/mpeg":name.endsWith(".otf")?"font/otf":name.endsWith(".webp")?"image/webp":name.endsWith(".png")?"image/png":"application/octet-stream";
                    java.util.Map<String,String> headers=new java.util.HashMap<>();headers.put("Access-Control-Allow-Origin",ORIGIN);headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self' https://api.github.com https://raw.githubusercontent.com https://github.com https://release-assets.githubusercontent.com; frame-src 'none'; object-src 'none'; base-uri 'none'");
                    return new WebResourceResponse(mime,"utf-8",200,"OK",headers,getAssets().open("www/"+name));
                }catch(IOException e){return new WebResourceResponse("text/plain","utf-8",404,"Not found",null,new ByteArrayInputStream(new byte[0]));}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri uri=request.getUrl();
                if("https".equals(uri.getScheme())&&"appassets.androidplatform.net".equals(uri.getHost()))return false;
                if(request.isForMainFrame()&&"https".equals(uri.getScheme()))openExternal(uri);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(fileCallback!=null)fileCallback.onReceiveValue(null);fileCallback=cb;
                try{Intent intent=params.createIntent();intent.addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(intent,PICK);return true;}
                catch(Exception e){fileCallback=null;return false;}
            }
        });
        applyTheme(getSharedPreferences("native",MODE_PRIVATE).getBoolean("darkTheme",false));
        web.loadUrl(ORIGIN+"/assets/index.html");
        ReminderNotifications.ensureChannel(this);AlarmScheduler.schedule(this);
    }
    void applyTheme(boolean dark){
        int paper=dark?0xff191d24:0xfffffff0;
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(dark?0xff242a34:0xfffff1ba);
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(paper));
        getWindow().getDecorView().setBackgroundColor(paper);
        int flags=getWindow().getDecorView().getSystemUiVisibility();
        int light=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(dark?flags&~light:flags|light);
        if(web!=null)web.setBackgroundColor(paper);
        if(content!=null)content.setBackgroundColor(paper);
    }
    int reminderVolume(){try{return RingtoneVolume.clamp(new JSONObject(getSharedPreferences("native",MODE_PRIVATE).getString("schedule","{}")).optInt("volume",70));}catch(Exception ignored){return 70;}}
    void openExternal(Uri uri){if(ApkUpdater.isApk(uri)){updater.start(uri.toString(),0,"");return;}try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception e){message("没有可用的浏览器，请安装浏览器后重试。");}}
    @Override protected void onResume(){super.onResume();if(updater!=null)updater.resume();AlarmScheduler.schedule(this);if(web!=null)web.evaluateJavascript("window.dailyTasksRefreshReminderStatus && window.dailyTasksRefreshReminderStatus()",null);}
    void message(String text){runOnUiThread(()->android.widget.Toast.makeText(this,text,android.widget.Toast.LENGTH_LONG).show());}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PICK&&fileCallback!=null){fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));fileCallback=null;}
        if(result==RESULT_OK&&data!=null){
            if(request==ALARM_RINGTONE)importAlarmRingtone(data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI));
            if(request==ALARM_FILE)importAlarmRingtone(data.getData());
        }
        if(request==EXPORT){if(result==RESULT_OK&&data!=null&&exportBytes!=null){try(OutputStream out=getContentResolver().openOutputStream(data.getData())){out.write(exportBytes);message("备份已保存。");}catch(Exception e){message("未能保存备份，请重试。");}}exportBytes=null;}
    }
    @Override public void onBackPressed(){web.evaluateJavascript("window.dailyTasksBack ? window.dailyTasksBack() : false",value->{if(!"true".equals(value))super.onBackPressed();});}
    @Override protected void onPause(){stopPreview();if(web!=null)web.evaluateJavascript("window.dailyTasksFlushReminders && window.dailyTasksFlushReminders()",null);super.onPause();}
    @Override protected void onDestroy(){stopPreview();updater.destroy();if(fileCallback!=null)fileCallback.onReceiveValue(null);web.removeJavascriptInterface("DailyTasksAndroid");web.destroy();super.onDestroy();}
    class Bridge {
        @JavascriptInterface public void openHistoricalApk(String address){try{Uri uri=Uri.parse(address);if(ApkUpdater.isApk(uri)&&"github.com".equals(uri.getHost())&&uri.getPath().startsWith("/L-Poriaen/Daily-Tasks/releases/download/"))runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception error){message("请安装浏览器后再下载旧版。");}});}catch(Exception ignored){}}
        @JavascriptInterface public void downloadUpdate(String url,long size,String digest){runOnUiThread(()->updater.start(url,size,digest));}
        @JavascriptInterface public int versionCode(){return 25;}
        @JavascriptInterface public void setTheme(boolean dark){runOnUiThread(()->{getSharedPreferences("native",MODE_PRIVATE).edit().putBoolean("darkTheme",dark).apply();applyTheme(dark);});}
        @JavascriptInterface public void chooseAlarmRingtone(){runOnUiThread(()->MainActivity.this.chooseAlarmRingtone());}
        @JavascriptInterface public String ringtoneInfo(){return RingtoneStore.info(MainActivity.this);}
        @JavascriptInterface public void previewRingtone(int volume){runOnUiThread(()->{
            stopPreview();try{ringtonePreview=RingtoneStore.player(MainActivity.this);previewVolume=new RingtoneVolume(ringtonePreview);previewVolume.set(volume);ringtonePreview.start();previewHandler.postDelayed(()->stopPreview(),ReminderTiming.duration(ringtonePreview.getDuration()));}catch(Exception error){stopPreview();message("铃声试听失败，请重新选择。");}
        });}
        @JavascriptInterface public void stopRingtonePreview(){runOnUiThread(()->stopPreview());}
        @JavascriptInterface public void setRingtoneVolume(int volume){runOnUiThread(()->{if(previewVolume!=null)previewVolume.set(volume);});}
        @JavascriptInterface public String testVibration(){try{return VibrationHelper.start(MainActivity.this,false)?"ok":"unsupported";}catch(Exception error){return "blocked";}}
        @JavascriptInterface public void hapticFeedback(){runOnUiThread(()->web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS));}
        @JavascriptInterface public void stopReminder(){StopReminderReceiver.stop(MainActivity.this);}
        @JavascriptInterface public String activeReminder(){return getSharedPreferences("native",MODE_PRIVATE).getString("activeReminder","null");}
        @JavascriptInterface public String platform(){return "android";}
        @JavascriptInterface public void openUrl(String url){try{Uri uri=Uri.parse(url);if("https".equals(uri.getScheme())&&"github.com".equals(uri.getHost()))runOnUiThread(()->openExternal(uri));}catch(Exception ignored){}}
        @JavascriptInterface public void prepareReminderNotifications(){runOnUiThread(()->{
            ReminderNotifications.ensureChannel(MainActivity.this);
            if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},51);return;}
            if(!ReminderNotifications.allowed(MainActivity.this)){message("请开启应用通知和事项闹钟提醒，否则后台无法显示停止按钮。");new Bridge().requestNotifications();}
        });}
        @JavascriptInterface public void testReminderNotification(){runOnUiThread(()->{
            ReminderNotifications.ensureChannel(MainActivity.this);
            if(!ReminderNotifications.allowed(MainActivity.this)){message("请先允许应用通知，再进行后台提醒测试。");new Bridge().requestNotifications();return;}
            AlarmManager manager=(AlarmManager)getSystemService(ALARM_SERVICE);
            if(Build.VERSION.SDK_INT>=31&&!manager.canScheduleExactAlarms()){message("请先允许精确提醒，再进行锁屏测试。");new Bridge().requestExactAlarms();return;}
            Intent test=new Intent(MainActivity.this,AlarmReceiver.class).putExtra("title","测试提醒 · 请在通知栏或锁屏停止").putExtra("testReminder",true).putExtra("sound",true).putExtra("vibrate",true).putExtra("volume",reminderVolume());
            PendingIntent pending=PendingIntent.getBroadcast(MainActivity.this,99001,test,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            PendingIntent show=PendingIntent.getActivity(MainActivity.this,0,new Intent(MainActivity.this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            manager.setAlarmClock(new AlarmManager.AlarmClockInfo(System.currentTimeMillis()+15000,show),pending);
            message("15 秒后测试提醒，请退到桌面或锁屏，再尝试停止按钮。测试最多持续 30 秒。");
        });}
        @JavascriptInterface public void requestNotifications(){runOnUiThread(()->{
            try{
                NotificationManager manager=ReminderNotifications.manager(MainActivity.this);
                NotificationChannel channel=manager.getNotificationChannel(ReminderNotifications.CHANNEL);
                if(manager.areNotificationsEnabled()&&channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE)
                    startActivity(new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID,ReminderNotifications.CHANNEL));
                else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
            }catch(Exception error){startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}
        });}
        @JavascriptInterface public String reminderStatus(){try{JSONObject result=new JSONObject();NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);android.os.PowerManager pm=(android.os.PowerManager)getSystemService(POWER_SERVICE);result.put("notifications",ReminderNotifications.allowed(MainActivity.this));result.put("fullScreen",Build.VERSION.SDK_INT<34||nm.canUseFullScreenIntent());NotificationChannel channel=nm.getNotificationChannel("reminders-v4");result.put("channel",channel==null||channel.getImportance()!=NotificationManager.IMPORTANCE_NONE);result.put("battery",pm.isIgnoringBatteryOptimizations(getPackageName()));result.put("count",getSharedPreferences("native",MODE_PRIVATE).getInt("count",0));result.put("error",getSharedPreferences("native",MODE_PRIVATE).getString("scheduleError","")+getSharedPreferences("native",MODE_PRIVATE).getString("reminderError",""));return result.toString();}catch(Exception error){return "{}";}}
        @JavascriptInterface public void requestAlarmDisplay(){runOnUiThread(()->{try{if(Build.VERSION.SDK_INT>=34)startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,Uri.parse("package:"+getPackageName())));else startActivity(new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID,"reminders-v4"));}catch(Exception error){startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}});}
        @JavascriptInterface public void requestBackgroundPower(){runOnUiThread(()->{try{startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,Uri.parse("package:"+getPackageName())));}catch(Exception error){startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));}});}
        @JavascriptInterface public String alarmStatus(){return Build.VERSION.SDK_INT<31||((AlarmManager)getSystemService(ALARM_SERVICE)).canScheduleExactAlarms()?"exact":"approximate";}
        @JavascriptInterface public void requestExactAlarms(){runOnUiThread(()->{try{if(Build.VERSION.SDK_INT>=31)startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}catch(Exception e){message("请在系统设置中允许闹钟和提醒。");}});}
        @JavascriptInterface public void batterySettings(){runOnUiThread(()->{try{Intent intent=new Intent();intent.setComponent(new ComponentName("com.miui.securitycenter","com.miui.permcenter.autostart.AutoStartManagementActivity"));startActivity(intent);}catch(Exception e){startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}});}
        @JavascriptInterface public void syncReminders(String json){if(json.length()>1500000)return;try{JSONObject doc=new JSONObject(json);if(doc.getJSONArray("alarms").length()>600)return;getSharedPreferences("native",MODE_PRIVATE).edit().putString("schedule",json).commit();AlarmScheduler.schedule(MainActivity.this);}catch(Exception ignored){}}
        @JavascriptInterface public boolean saveRingtone(String base64){try{if(base64.length()>28*1024*1024)return false;byte[] bytes=Base64.decode(base64,Base64.DEFAULT);RingtoneStore.save(MainActivity.this,new ByteArrayInputStream(bytes),"本地铃声","");return true;}catch(Exception e){return false;}}
        @JavascriptInterface public boolean resetRingtone(){try{RingtoneStore.reset(MainActivity.this);return true;}catch(Exception error){return false;}}
        @JavascriptInterface public void saveBackup(String name,String text){if(text.length()>15000000)return;runOnUiThread(()->{exportBytes=text.getBytes(StandardCharsets.UTF_8);Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,name.replaceAll("[\\\\/]","_"));try{startActivityForResult(i,EXPORT);}catch(Exception e){exportBytes=null;message("无法打开文件保存器。");}});}
    }
}
