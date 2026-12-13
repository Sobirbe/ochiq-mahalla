package uz.ochiqmahalla.app;

import android.app.Activity;
import android.annotation.TargetApi;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import android.view.View;
import android.webkit.*;
import android.widget.*;

public class MainActivity extends Activity {
 private static final String HOST="observatory-production-619cf493.up.railway.app";
 private static final String ROOT="https://"+HOST;
 private WebView web;
 private LinearLayout error;
 private ProgressBar progress;
 private Spinner language;
 private boolean mainFrameFailed=false;
 private long navigationStarted;
 private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 private void loadPage(String url){lastExitBack=-1;mainFrameFailed=false;navigationStarted=android.os.SystemClock.elapsedRealtime();progress.setVisibility(View.VISIBLE);error.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);web.loadUrl(url);}
 private void showPageLanguage(String next){String current=web.getUrl();if(current==null||!trusted(Uri.parse(current)))current=ROOT+"/xarita";Uri u=Uri.parse(current);Uri.Builder b=u.buildUpon().clearQuery();for(String key:u.getQueryParameterNames())if(!"lang".equals(key)&&!"locate".equals(key))for(String value:u.getQueryParameters(key))b.appendQueryParameter(key,value);b.appendQueryParameter("lang",next);getPreferences(MODE_PRIVATE).edit().putString("language",""+next).putString("resume_url",b.build().toString()).apply();recreate();}
 private boolean locationArmed=false;
 private GeolocationPermissions.Callback pendingGeo;
 private String pendingOrigin;
 private static final int LOCATION_REQUEST=41;
 private org.json.JSONArray saved(){try{return new org.json.JSONArray(getPreferences(MODE_PRIVATE).getString("saved_profiles","[]"));}catch(Exception e){return new org.json.JSONArray();}}
 private String profileId(String url){if(url==null)return null;Uri u=Uri.parse(url);if(!trusted(u))return null;String path=u.getPath();return path!=null&&path.matches("/mahalla/[0-9]+")?path.substring(9):null;}
 private String currentId(){return profileId(web.getUrl());}
 private void toast(String message){Toast.makeText(this,message,Toast.LENGTH_SHORT).show();}
 private String trSave(){return localized("Saqlash","Сақлаш","Saqlaw","Сохранить","Save");}
 private String trSaved(){return localized("Saqlanganlar","Сақланганлар","Saqlanǵanlar","Избранное","Saved");}
 private void saveProfile(){String id=currentId();if(id==null||web.getVisibility()!=View.VISIBLE){toast(localized("Avval mahalla pasportini oching.","Аввал маҳалла паспортини очинг.","Dáslep máhálle pasportın ashıń.","Сначала откройте паспорт махалли.","Open a mahalla profile first."));return;}final String url=web.getUrl();web.evaluateJavascript("(function(){var h=document.querySelector(\"main h1\"); return (h?h.textContent:document.title).trim().slice(0,150)})()",value->{if(!url.equals(web.getUrl())||web.getVisibility()!=View.VISIBLE)return;String name="Mahalla "+id;try{Object v=new org.json.JSONTokener(value).nextValue();if(v instanceof String&&!((String)v).trim().isEmpty())name=(String)v;}catch(Exception ignored){}try{org.json.JSONArray old=saved(),next=new org.json.JSONArray();org.json.JSONObject item=new org.json.JSONObject();item.put("id",id);item.put("name",name);item.put("savedAt",System.currentTimeMillis());next.put(item);for(int i=0;i<old.length()&&next.length()<100;i++){org.json.JSONObject o=old.optJSONObject(i);if(o!=null&&!id.equals(o.optString("id")))next.put(o);}getPreferences(MODE_PRIVATE).edit().putString("saved_profiles",next.toString()).apply();toast(trSaved()+": "+name);}catch(Exception e){toast("Error");}});}
 private void showSaved(){org.json.JSONArray rows=saved();java.util.ArrayList<org.json.JSONObject> entries=new java.util.ArrayList<>();java.util.ArrayList<String> labels=new java.util.ArrayList<>();for(int i=0;i<rows.length();i++){org.json.JSONObject o=rows.optJSONObject(i);if(o!=null&&o.optString("id").matches("[0-9]+")){entries.add(o);labels.add(o.optString("name")+" · "+o.optString("id"));}}if(entries.isEmpty()){new android.app.AlertDialog.Builder(this).setTitle(trSaved()).setMessage(localized("Hozircha saqlangan mahalla yo‘q.","Ҳозирча сақланган маҳалла йўқ.","Saqlanǵan máhálle joq.","Нет сохранённых махаллей.","No saved mahallas yet.")).setPositiveButton(android.R.string.ok,null).show();return;}new android.app.AlertDialog.Builder(this).setTitle(trSaved()).setItems(labels.toArray(new String[0]),(d,i)->{org.json.JSONObject o=entries.get(i);new android.app.AlertDialog.Builder(this).setTitle(o.optString("name")).setMessage(localized("Saqlangan nom va havola. To‘liq pasport uchun internet kerak.","Сақланган ном ва ҳавола. Тўлиқ паспорт учун интернет керак.","Saqlanǵan atama hám silteme. Tolıq pasport ushın internet kerek.","Сохранены имя и ссылка. Для полного паспорта нужен интернет.","Saved name and link. Internet is needed for the full profile.")).setPositiveButton(localized("Ochish","Очиш","Ashıw","Открыть","Open"),(x,y)->navigate("/mahalla/"+o.optString("id")+"?view=citizen")).setNeutralButton(localized("O‘chirish","Ўчириш","Óshiriw","Удалить","Remove"),(x,y)->removeSaved(o.optString("id"))).setNegativeButton(android.R.string.cancel,null).show();}).setNegativeButton(android.R.string.cancel,null).show();}
 private void removeSaved(String id){org.json.JSONArray old=saved(),next=new org.json.JSONArray();for(int i=0;i<old.length();i++){org.json.JSONObject o=old.optJSONObject(i);if(o!=null&&!id.equals(o.optString("id")))next.put(o);}getPreferences(MODE_PRIVATE).edit().putString("saved_profiles",next.toString()).apply();}
 private boolean hasLocation(){return checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED||checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED;}
 private void requestGeo(){if(hasLocation())resolveGeo(true);else requestPermissions(new String[]{android.Manifest.permission.ACCESS_FINE_LOCATION,android.Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION_REQUEST);}
 private void locate(){locationArmed=true;navigate("/xarita?locate=1&view=citizen");}
 private void resolveGeo(boolean allow){if(pendingGeo!=null){pendingGeo.invoke(pendingOrigin,allow,false);pendingGeo=null;pendingOrigin=null;}locationArmed=false;}
 @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(request==LOCATION_REQUEST)resolveGeo(hasLocation()&&trusted(Uri.parse(web.getUrl()==null?"":web.getUrl())));}
 private void showTools(){String[] options={localized("Joylashuvim","Жойлашувим","Jaylasıwım","Моё местоположение","My location"),trSave(),trSaved(),localized("Ulashish","Улашиш","Bólisiw","Поделиться","Share")};new android.app.AlertDialog.Builder(this).setTitle("Ochiq Mahalla").setItems(options,(d,i)->{if(i==0)locate();else if(i==1)saveProfile();else if(i==2)showSaved();else share();}).show();}
 private String lang="uz";
 private final String[] codes={"uz","uzc","kaa","ru","en"};
 private final String[] names={"O‘zbekcha","Ўзбекча","Qaraqalpaqsha","Русский","English"};
 private String localized(String... labels){for(int i=0;i<codes.length;i++)if(codes[i].equals(lang))return labels[i];return labels[0];}
 private String retry=ROOT+"/xarita";
 private boolean trusted(Uri u){return "https".equals(u.getScheme()) && HOST.equalsIgnoreCase(u.getHost()) && (u.getPort()==-1||u.getPort()==443);}
 private void navigate(String path){String current=web==null?null:web.getUrl();if(current!=null&&trusted(Uri.parse(current))){String selected=Uri.parse(current).getQueryParameter("lang");if(java.util.Arrays.asList(codes).contains(selected)){lang=selected;getPreferences(MODE_PRIVATE).edit().putString("language",lang).apply();}}if(!path.contains("locate=1"))locationArmed=false;loadPage(ROOT+path+(path.contains("?")?"&":"?")+"lang="+lang);}
 private Button button(String label, Runnable action){Button b=new Button(this);b.setText(label);b.setAllCaps(false);b.setMinHeight(dp(48));b.setTextSize(14);b.setTextColor(Color.rgb(20,79,59));b.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(231,243,236)));b.setOnClickListener(v->action.run());return b;}
 @Override public void onCreate(Bundle state){
 super.onCreate(state);
 lang=getPreferences(MODE_PRIVATE).getString("language","uz");
 LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
 layout.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i.consumeSystemWindowInsets();});
 LinearLayout heading=new LinearLayout(this);heading.setGravity(android.view.Gravity.CENTER_VERTICAL);heading.setPadding(dp(16),dp(8),dp(12),dp(8));heading.setBackgroundColor(Color.rgb(23,108,80));
 ImageView mark=new ImageView(this);mark.setImageResource(uz.ochiqmahalla.app.R.drawable.app_icon);mark.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);heading.addView(mark,new LinearLayout.LayoutParams(dp(36),dp(36)));TextView title=new TextView(this);title.setPadding(dp(8),0,0,0);title.setText("Ochiq Mahalla");title.setTextSize(20);title.setTextColor(Color.WHITE);heading.addView(title,new LinearLayout.LayoutParams(0,-2,1));
 language=new Spinner(this);language.setMinimumHeight(dp(48));language.setContentDescription(localized("Til","Тил","Til","Язык","Language"));ArrayAdapter<String> adapter=new ArrayAdapter<String>(this,android.R.layout.simple_spinner_item,names){@Override public View getView(int position,View convertView,android.view.ViewGroup parent){TextView t=(TextView)super.getView(position,convertView,parent);t.setTextColor(Color.WHITE);return t;}};adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);language.setAdapter(adapter);for(int i=0;i<codes.length;i++)if(codes[i].equals(lang))language.setSelection(i);heading.addView(language); /* Web pages provide the single visible header and language selector. */
 LinearLayout bar=new LinearLayout(this);bar.setBackgroundColor(Color.rgb(231,243,236));
 for(Button b:new Button[]{button(localized("Asosiy","Асосий","Bas bet","Главная","Home"),()->navigate("/citizen")),button(localized("Xarita","Харита","Karta","Карта","Map"),()->navigate("/xarita?view=citizen")),button(localized("Yana","Яна","Jáne","Ещё","More"),()->showTools())})bar.addView(b,new LinearLayout.LayoutParams(0,-2,1));
 progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);layout.addView(progress,new LinearLayout.LayoutParams(-1,dp(3)));
 FrameLayout frame=new FrameLayout(this);layout.addView(frame,new LinearLayout.LayoutParams(-1,0,1));
 web=new WebView(this);frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
 error=new LinearLayout(this);error.setOrientation(LinearLayout.VERTICAL);error.setGravity(android.view.Gravity.CENTER);error.setPadding(dp(24),dp(24),dp(24),dp(24));
 TextView msg=new TextView(this);msg.setTextSize(16);msg.setGravity(android.view.Gravity.CENTER);msg.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);msg.setText(localized("Internet aloqasini tekshiring va qayta urinib ko‘ring.","Интернет алоқасини текширинг ва қайта уриниб кўринг.","Internet baylanısın tekseriń.","Проверьте подключение к интернету.","Check your internet connection and try again."));error.addView(msg);
 error.addView(button(localized("Qayta urinish","Қайта уриниш","Qayta urınıw","Повторить","Retry"),()->{loadPage(retry);}));
 frame.addView(error,new FrameLayout.LayoutParams(-1,-1));error.setVisibility(View.GONE);
 WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setGeolocationEnabled(true);s.setCacheMode(WebSettings.LOAD_DEFAULT);s.setSupportMultipleWindows(false);s.setMediaPlaybackRequiresUserGesture(true);
 web.setWebChromeClient(new WebChromeClient(){@Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){if(!trusted(Uri.parse(origin))||!trusted(Uri.parse(web.getUrl()==null?"":web.getUrl()))){callback.invoke(origin,false,false);return;}if(pendingGeo!=null){callback.invoke(origin,false,false);return;}pendingGeo=callback;pendingOrigin=origin;if(locationArmed){requestGeo();}else{new android.app.AlertDialog.Builder(MainActivity.this).setTitle(localized("Joylashuv","Жойлашув","Jaylasıw","Местоположение","Location")).setMessage(localized("Mahallani topish uchun joylashuvingizdan foydalanilsinmi?","Маҳаллани топиш учун жойлашувингиздан фойдаланилсинми?","Máhálleni tabıw ushın jaylasıwıńız kerek pe?","Разрешить определить местоположение для поиска махалли?","Allow location to find your mahalla?")).setPositiveButton(android.R.string.ok,(d,i)->requestGeo()).setNegativeButton(android.R.string.cancel,(d,i)->resolveGeo(false)).setOnCancelListener(d->resolveGeo(false)).show();}} @Override public void onGeolocationPermissionsHidePrompt(){resolveGeo(false);} @Override public void onProgressChanged(WebView v,int p){progress.setProgress(p);progress.setVisibility(p==100?View.GONE:View.VISIBLE);}});
 web.setWebViewClient(new WebViewClient(){
 @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();if(trusted(u))return false;if(r.isForMainFrame()&&"https".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}return true;}
 @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){lastExitBack=-1;if(trusted(Uri.parse(url))){mainFrameFailed=false;navigationStarted=android.os.SystemClock.elapsedRealtime();retry=url;if(!"1".equals(Uri.parse(url).getQueryParameter("locate")))locationArmed=false;}}
 @Override public void onPageFinished(WebView v,String url){if(!mainFrameFailed&&trusted(Uri.parse(url))){android.util.Log.d("OMPerformance","main_frame_finished_ms="+(android.os.SystemClock.elapsedRealtime()-navigationStarted));}}
 @TargetApi(26) @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){if(android.os.Build.VERSION.SDK_INT>=26){((android.view.ViewGroup)v.getParent()).removeView(v);v.destroy();web=null;recreate();return true;}return false;}
 @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())fail();}
 @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){if(r.isForMainFrame()&&e.getStatusCode()>=400)fail();}
 });
 layout.addView(bar);
 setContentView(layout);String resume=getPreferences(MODE_PRIVATE).getString("resume_url","");getPreferences(MODE_PRIVATE).edit().remove("resume_url").apply();if(trusted(Uri.parse(resume)))loadPage(resume);else if(state==null||web.restoreState(state)==null)navigate("/citizen");
 language.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){public void onNothingSelected(android.widget.AdapterView<?> p){} public void onItemSelected(android.widget.AdapterView<?> p,View v,int pos,long id){String next=codes[pos];if(next.equals(lang))return;showPageLanguage(next);}});
 }
 private void fail(){mainFrameFailed=true;locationArmed=false;web.setVisibility(View.GONE);error.setVisibility(View.VISIBLE);progress.setVisibility(View.GONE);}
 private void share(){String url=web.getUrl();if(url==null||!trusted(Uri.parse(url)))url=ROOT;Intent i=new Intent(Intent.ACTION_SEND);i.setType("text/plain");i.putExtra(Intent.EXTRA_TEXT,url);startActivity(Intent.createChooser(i,localized("Ulashish","Улашиш","Bólisiw","Поделиться","Share")));}
 private long lastExitBack=-1;
 private android.app.AlertDialog exitDialog;
 @Override public void onBackPressed(){
  if(exitDialog!=null&&exitDialog.isShowing())return;
  if(web==null)return;
  String current=web.getUrl();
  Uri uri=Uri.parse(current==null?"":current);
  boolean home=trusted(uri)&&"/citizen".equals(uri.getPath());
  if(!home&&web.canGoBack()){
   lastExitBack=-1;error.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);web.goBack();return;
  }
  if(!home){lastExitBack=-1;navigate("/citizen");return;}
  String selected=uri.getQueryParameter("lang");
  if(java.util.Arrays.asList(codes).contains(selected))lang=selected;
  long now=android.os.SystemClock.elapsedRealtime();
  if(lastExitBack<0||now-lastExitBack>2000){
   lastExitBack=now;
   toast(localized("Chiqish uchun Orqaga tugmasini yana bosing.","Чиқиш учун Орқага тугмасини яна босинг.","Shıǵıw ushın Artqa túymesin jáne basıń.","Нажмите «Назад» ещё раз для выхода.","Press Back again to exit."));
   return;
  }
  lastExitBack=-1;
  exitDialog=new android.app.AlertDialog.Builder(this)
   .setTitle(localized("Ilovadan chiqish","Иловадан чиқиш","Qosımshadan shıǵıw","Выход из приложения","Exit app"))
   .setMessage(localized("Ilovani yopmoqchimisiz?","Иловани ёпмоқчимисиз?","Qosımshanı jabıwdı qáleysiz be?","Закрыть приложение?","Do you want to close the app?"))
   .setNegativeButton(localized("Bekor qilish","Бекор қилиш","Biykar etiw","Отмена","Cancel"),null)
   .setPositiveButton(localized("Chiqish","Чиқиш","Shıǵıw","Выйти","Exit"),(d,i)->finish())
   .create();
  exitDialog.setOnDismissListener(d->{lastExitBack=-1;exitDialog=null;});
  exitDialog.show();
 }
 @Override protected void onPause(){lastExitBack=-1;super.onPause();}

 @Override protected void onSaveInstanceState(Bundle b){if(web!=null)web.saveState(b);super.onSaveInstanceState(b);}
 @Override protected void onDestroy(){if(web!=null){resolveGeo(false);web.stopLoading();web.destroy();}super.onDestroy();}
}
