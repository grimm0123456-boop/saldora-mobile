package app.saldora.mobile;

import android.app.*;
import android.content.*;
import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.*;
import com.facebook.react.uimanager.ViewManager;
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader;
import com.tom_roush.pdfbox.pdmodel.PDDocument;
import com.tom_roush.pdfbox.text.PDFTextStripper;
import java.io.*;
import java.util.*;

public class BankPackage implements ReactPackage {
 public List<ViewManager> createViewManagers(ReactApplicationContext c){return Collections.emptyList();}
 public List<NativeModule> createNativeModules(ReactApplicationContext c){return Collections.singletonList(new Bridge(c));}
 public static class Bridge extends ReactContextBaseJavaModule {
  final ReactApplicationContext ctx;
  Promise picking;
  Bridge(ReactApplicationContext c){
   super(c);ctx=c;
   c.addActivityEventListener(new BaseActivityEventListener(){
    @Override public void onActivityResult(Activity a,int request,int result,Intent data){
     if(request!=7823||picking==null)return;
     Promise p=picking;picking=null;
     if(result!=Activity.RESULT_OK||data==null||data.getData()==null){p.resolve(null);return;}
     new Thread(()->extract(data,p)).start();
    }
   });
  }
  public String getName(){return "BankBridge";}
  @ReactMethod public void status(Promise p){
   NotificationManager m=(NotificationManager)ctx.getSystemService(Context.NOTIFICATION_SERVICE);
   boolean allowed=android.os.Build.VERSION.SDK_INT>=27?m.isNotificationListenerAccessGranted(new ComponentName(ctx,KaspiListener.class)):androidx.core.app.NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.getPackageName());
   p.resolve((allowed?2:0)+(KaspiListener.prefs(ctx).getBoolean("on",false)?1:0));
  }
  @ReactMethod public void toggle(boolean on,Promise p){KaspiListener.toggle(ctx,on);p.resolve(true);}
  @ReactMethod public void settings(Promise p){
   try{ctx.startActivity(new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));p.resolve(true);}
   catch(Exception e){p.reject("settings","Откройте доступ к уведомлениям вручную");}
  }
  @ReactMethod public void pending(Promise p){p.resolve(KaspiListener.prefs(ctx).getString("pending","[]"));}
  @ReactMethod public void ack(String keys,Promise p){try{KaspiListener.ack(ctx,keys);p.resolve(true);}catch(Exception e){p.reject("queue","Ошибка очереди");}}
  @ReactMethod public void pick(Promise p){
   Activity a=ctx.getCurrentActivity();
   if(a==null||picking!=null){p.reject("busy","Повторите позже");return;}
   picking=p;
   try{a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("application/pdf").addCategory(Intent.CATEGORY_OPENABLE),7823);}
   catch(Exception e){picking=null;p.reject("pick","Не удалось открыть файл");}
  }
  void extract(Intent data,Promise p){
   try(InputStream in=ctx.getContentResolver().openInputStream(data.getData())){
    PDFBoxResourceLoader.init(ctx);
    ByteArrayOutputStream bytes=new ByteArrayOutputStream();
    byte[] b=new byte[8192];int n;
    while((n=in.read(b))!=-1){
     if(bytes.size()+n>8388608)throw new IOException();
     bytes.write(b,0,n);
    }
    try(PDDocument doc=PDDocument.load(bytes.toByteArray())){
     if(doc.getNumberOfPages()>60)throw new IOException();
     PDFTextStripper strip=new PDFTextStripper();strip.setSortByPosition(true);
     String text=strip.getText(doc);
     if(text.length()>500000)throw new IOException();
     p.resolve(text);
    }
   }catch(Exception e){p.reject("pdf","Нужен текстовый PDF без пароля до 8 МБ и 60 страниц");}
  }
 }
}