package io.github.lporiaen.dailytasks;

import android.app.*;
import android.content.*;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import org.json.*;

/** Optional Xiaomi protocol extras. Standard notification remains the fallback.
 * Spec: https://dev.mi.com/xiaomihyperos/documentation/detail?pId=2131
 * Native notification registration does not prove Focus/Island was rendered.
 */
final class XiaomiFocus {
 static final String STOP="miui.focus.action_stop";
 static final String PICTURE="miui.focus.pic_alarm";
 static int protocol(Context context){
  try{return Settings.System.getInt(context.getContentResolver(),"notification_focus_protocol",0);}catch(Exception ignored){return 0;}
 }
 static JSONObject payload(int protocol,String title,long when) throws JSONException {
  JSONObject action=new JSONObject().put("type",0).put("action",STOP);
  JSONObject base=new JSONObject().put("type",1).put("title",title).put("subTitle","提醒响铃中")
   .put("content","点按卡片或停止提醒，关闭铃声和振动").put("picFunction",PICTURE);
  JSONObject param=new JSONObject().put("protocol",1).put("business","reminder")
   .put("enableFloat",true).put("islandFirstFloat",true).put("updatable",true)
   .put("reopen","reopen").put("filterWhenNoPermission",false).put("sequence",when)
   .put("ticker","提醒响铃中").put("tickerPic",PICTURE).put("aodTitle","事项提醒 · 响铃中")
   .put("aodPic",PICTURE).put("baseInfo",base)
   .put("picInfo",new JSONObject().put("type",1).put("pic",PICTURE))
   .put("actions",new JSONArray().put(action));
  if(protocol>=3){
   JSONObject text=new JSONObject().put("frontTitle","事项提醒").put("title",title).put("content","响铃中 · 点按停止");
   JSONObject pic=new JSONObject().put("type",1).put("pic",PICTURE);
   JSONObject big=new JSONObject().put("imageTextInfoLeft",new JSONObject().put("type",1).put("picInfo",pic).put("textInfo",text));
   param.put("param_island",new JSONObject().put("islandProperty",2)
    .put("bigIslandArea",big).put("smallIslandArea",new JSONObject().put("picInfo",pic)));
  }
  return new JSONObject().put("param_v2",param);
 }
 static void attach(Context context,Notification.Builder builder,String title,long when,PendingIntent stop){
  int version=protocol(context);if(version<2)return;
  try{
   int icon=context.getResources().getIdentifier("ic_reminder","drawable",context.getPackageName());
   int stopIcon=context.getResources().getIdentifier("ic_stop","drawable",context.getPackageName());
   Bundle extras=new Bundle(),pictures=new Bundle(),actions=new Bundle();
   pictures.putParcelable(PICTURE,Icon.createWithResource(context,icon));
   actions.putParcelable(STOP,new Notification.Action.Builder(stopIcon,"停止提醒",stop).build());
   extras.putString("miui.focus.param",payload(version,title,when).toString());
   extras.putBundle("miui.focus.pics",pictures);extras.putBundle("miui.focus.actions",actions);
   builder.addExtras(extras);
  }catch(Exception ignored){/* Missing/unsupported extension must not break the standard card. */}
 }
 static void refreshAsync(Context context){
  Context app=context.getApplicationContext();
  new Thread(()->{
   int version=protocol(app);String permission="unknown";
   if(version>0)try{
    Bundle request=new Bundle();request.putString("package",app.getPackageName());
    Bundle result=app.getContentResolver().call(Uri.parse("content://miui.statusbar.notification.public"),"canShowFocus",null,request);
    if(result!=null&&result.containsKey("canShowFocus"))permission=result.getBoolean("canShowFocus",false)?"allowed":"denied";
   }catch(Exception ignored){}
   app.getSharedPreferences("native",Context.MODE_PRIVATE).edit().putInt("focusProtocol",version).putString("focusPermission",permission).apply();
   if(context instanceof MainActivity)((MainActivity)context).runOnUiThread(()->{
    MainActivity activity=(MainActivity)context;
    if(!activity.isFinishing()&&!activity.isDestroyed()&&activity.web!=null)
     activity.web.evaluateJavascript("window.dailyTasksRefreshReminderStatus && window.dailyTasksRefreshReminderStatus()",null);
   });
  },"DailyTasks-focus-status").start();
 }
 static JSONObject status(Context context) throws JSONException {
  android.content.SharedPreferences prefs=context.getSharedPreferences("native",Context.MODE_PRIVATE);
  return new JSONObject().put("protocol",protocol(context)).put("permission",prefs.getString("focusPermission","unknown"));
 }
}
