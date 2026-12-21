package app.saldora.mobile;

import android.app.Notification;
import android.content.*;
import android.service.notification.*;
import org.json.*;
import java.util.Locale;
import java.security.MessageDigest;

public class KaspiListener extends NotificationListenerService {
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("kaspiLocal",0);}
 static synchronized void toggle(Context c,boolean on){
  SharedPreferences.Editor e=prefs(c).edit();
  if(!on)e.remove("pending");
  e.putBoolean("on",on).commit();
 }
 static synchronized void ack(Context c,String keys)throws JSONException{
  JSONArray old=new JSONArray(prefs(c).getString("pending","[]")),next=new JSONArray();
  JSONObject done=new JSONObject(keys);
  for(int i=0;i<old.length();i++)if(!done.has(old.getJSONObject(i).getString("key")))next.put(old.get(i));
  prefs(c).edit().putString("pending",next.toString()).commit();
 }
 public void onNotificationPosted(StatusBarNotification s){
  if(!"kz.kaspi.mobile".equals(s.getPackageName())||!prefs(this).getBoolean("on",false))return;
  Notification n=s.getNotification();
  if((n.flags&Notification.FLAG_GROUP_SUMMARY)!=0||n.extras==null)return;
  CharSequence body=n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
  if(body==null)body=n.extras.getCharSequence(Notification.EXTRA_TEXT,"");
  String text=(n.extras.getCharSequence(Notification.EXTRA_TITLE,"")+"\n"+body).trim();
  String low=text.toLowerCase(Locale.ROOT);
  if(low.matches("(?s).*(код|парол|подтверд|otp|pin|cvv|cvc|отказ|не прош|отмен|недостаточно|реклам|рассроч|kaspi red|депозит).*")
   ||!low.matches("(?s).*(покупка|оплата|пополнение|зачисление|возврат).*")||text.length()>650)return;
  text=text.split("(?iu)(доступно|остаток|баланс)")[0].trim();
  if(!text.matches("(?isu).*\\d\\s*(₸|тг|kzt).*"))return;
  synchronized(KaspiListener.class){
   if(!prefs(this).getBoolean("on",false))return;
   try{
    JSONArray a=new JSONArray(prefs(this).getString("pending","[]"));
    if(a.length()>=300)return;
    String key=android.util.Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest((s.getKey()+"|"+s.getPostTime()+"|"+text).getBytes("UTF-8")),2);
    a.put(new JSONObject().put("key",key).put("time",s.getPostTime()).put("text",text));
    prefs(this).edit().putString("pending",a.toString()).apply();
   }catch(Exception ignored){}
  }
 }
}