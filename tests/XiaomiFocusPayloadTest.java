package io.github.lporiaen.dailytasks;

import org.json.JSONObject;

/** Run on a JVM with org.json ahead of android.jar; no Android runtime required. */
public class XiaomiFocusPayloadTest {
 public static void main(String[] args) throws Exception {
  String title="复习 \"重点\"\n章节 🗓";
  for(int version:new int[]{2,3}){
   JSONObject root=new JSONObject(XiaomiFocus.payload(version,title,12345L).toString());
   JSONObject p=root.getJSONObject("param_v2");
   if(!p.getJSONObject("baseInfo").getString("title").equals(title))throw new AssertionError("Title escaping");
   if(p.getBoolean("filterWhenNoPermission"))throw new AssertionError("Must preserve ordinary notification");
   if(!p.getBoolean("enableFloat")||!p.getString("reopen").equals("reopen"))throw new AssertionError("Repeat reminder visibility");
   if(!p.getJSONArray("actions").getJSONObject(0).getString("action").equals(XiaomiFocus.STOP))throw new AssertionError("Stop action key");
   if(p.has("param_island")!=(version==3))throw new AssertionError("OS2/3 selection");
   if(version==3){
    JSONObject island=p.getJSONObject("param_island");
    if(!island.getJSONObject("bigIslandArea").getJSONObject("imageTextInfoLeft").getJSONObject("textInfo").getString("title").equals(title))throw new AssertionError("Island text");
    if(!island.getJSONObject("smallIslandArea").getJSONObject("picInfo").getString("pic").equals(XiaomiFocus.PICTURE))throw new AssertionError("Island icon");
   }
   JSONObject publicCard=XiaomiFocus.payload(version,"事项提醒",12345L);
   if(publicCard.toString().contains(title)||publicCard.getJSONObject("param_v2").getString("aodTitle").contains(title))throw new AssertionError("Lockscreen public title");
  }
  System.out.println("PASS Focus payload: OS2/OS3, stop binding, denied-permission fallback, repeated reminder, title escaping, public version.");
 }
}
