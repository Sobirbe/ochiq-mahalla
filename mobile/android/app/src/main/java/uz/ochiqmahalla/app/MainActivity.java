package uz.ochiqmahalla.app;

import android.app.Activity;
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
 private String lang="uz";
 private final String[] codes={"uz","uzc","kaa","ru","en"};
 private final String[] names={"O‘zbekcha","Ўзбекча","Qaraqalpaqsha","Русский","English"};
 private String localized(String... labels){for(int i=0;i<codes.length;i++)if(codes[i].equals(lang))return labels[i];return labels[0];}
 private String retry=ROOT+"/xarita";
 private boolean trusted(Uri u){return "https".equals(u.getScheme()) && HOST.equalsIgnoreCase(u.getHost()) && (u.getPort()==-1||u.getPort()==443);}
 private void navigate(String path){error.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);web.loadUrl(ROOT+path+(path.contains("?")?"&":"?")+"lang="+lang);}
 private Button button(String label, Runnable action){Button b=new Button(this);b.setText(label);b.setAllCaps(false);b.setOnClickListener(v->action.run());return b;}
 @Override public void onCreate(Bundle state){
 super.onCreate(state);
 lang=getPreferences(MODE_PRIVATE).getString("language","uz");
 LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
 layout.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i.consumeSystemWindowInsets();});
 LinearLayout heading=new LinearLayout(this);heading.setGravity(android.view.Gravity.CENTER_VERTICAL);heading.setPadding(16,8,12,8);heading.setBackgroundColor(Color.rgb(23,108,80));
 TextView title=new TextView(this);title.setText("Ochiq Mahalla");title.setTextSize(20);title.setTextColor(Color.WHITE);heading.addView(title,new LinearLayout.LayoutParams(0,-2,1));
 language=new Spinner(this);ArrayAdapter<String> adapter=new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,names);language.setAdapter(adapter);for(int i=0;i<codes.length;i++)if(codes[i].equals(lang))language.setSelection(i);heading.addView(language);layout.addView(heading);
 LinearLayout bar=new LinearLayout(this);bar.setBackgroundColor(Color.rgb(231,243,236));
 for(Button b:new Button[]{button(localized("Mahalla","Маҳалла","Máhálle","Махалля","Mahalla"),()->navigate("/mahalla")),button(localized("Xarita","Харита","Karta","Карта","Map"),()->navigate("/xarita")),button(localized("Ulashish","Улашиш","Bólisiw","Поделиться","Share"),()->share())})bar.addView(b,new LinearLayout.LayoutParams(0,-2,1));
 progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);layout.addView(progress,new LinearLayout.LayoutParams(-1,6));
 FrameLayout frame=new FrameLayout(this);layout.addView(frame,new LinearLayout.LayoutParams(-1,0,1));
 web=new WebView(this);frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
 error=new LinearLayout(this);error.setOrientation(LinearLayout.VERTICAL);error.setGravity(android.view.Gravity.CENTER);error.setPadding(24,24,24,24);
 TextView msg=new TextView(this);msg.setText(localized("Internet aloqasini tekshiring va qayta urinib ko‘ring.","Интернет алоқасини текширинг ва қайта уриниб кўринг.","Internet baylanısın tekseriń.","Проверьте подключение к интернету.","Check your internet connection and try again."));error.addView(msg);
 error.addView(button(localized("Qayta urinish","Қайта уриниш","Qayta urınıw","Повторить","Retry"),()->{error.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);web.loadUrl(retry);}));
 frame.addView(error,new FrameLayout.LayoutParams(-1,-1));error.setVisibility(View.GONE);
 WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setGeolocationEnabled(false);
 web.setWebChromeClient(new WebChromeClient(){@Override public void onProgressChanged(WebView v,int p){progress.setProgress(p);progress.setVisibility(p==100?View.GONE:View.VISIBLE);}});
 web.setWebViewClient(new WebViewClient(){
 @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();if(trusted(u))return false;if(r.isForMainFrame()&&"https".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}return true;}
 @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){if(trusted(Uri.parse(url)))retry=url;}
 @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())fail();}
 @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){if(r.isForMainFrame()&&e.getStatusCode()>=400)fail();}
 });
 layout.addView(bar);
 setContentView(layout);if(state==null||web.restoreState(state)==null)navigate("/xarita");
 language.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){public void onNothingSelected(android.widget.AdapterView<?> p){} public void onItemSelected(android.widget.AdapterView<?> p,View v,int pos,long id){String next=codes[pos];if(next.equals(lang))return;lang=next;getPreferences(MODE_PRIVATE).edit().putString("language",lang).apply();recreate();}});
 }
 private void fail(){web.setVisibility(View.GONE);error.setVisibility(View.VISIBLE);progress.setVisibility(View.GONE);}
 private void share(){String url=web.getUrl();if(url==null||!trusted(Uri.parse(url)))url=ROOT;Intent i=new Intent(Intent.ACTION_SEND);i.setType("text/plain");i.putExtra(Intent.EXTRA_TEXT,url);startActivity(Intent.createChooser(i,localized("Ulashish","Улашиш","Bólisiw","Поделиться","Share")));}
 @Override public void onBackPressed(){if(web.canGoBack()){error.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);web.goBack();}else super.onBackPressed();}
 @Override protected void onSaveInstanceState(Bundle b){web.saveState(b);super.onSaveInstanceState(b);}
 @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}
