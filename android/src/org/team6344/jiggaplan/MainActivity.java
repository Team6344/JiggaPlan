/* SPDX-License-Identifier: GPL-3.0-only. Team 6344. */
package org.team6344.jiggaplan;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.provider.DocumentsContract;
import android.util.Base64;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public final class MainActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net",ROOT="http://"+HOST+"/";
    private static final Set<String> ASSETS=new HashSet<>(Arrays.asList("index.html","styles.css","app.js","alerts.js","sync.js","model.js","manifest.webmanifest","sw.js","assets/yale-jiggawattz.png","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png","license.txt","notice.txt"));
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private static final int PICK=101,SAVE=102,SAVEBINARY=103;
    private byte[] pendingExport;
    private long binaryExpected=0,binaryWritten=0;
    private boolean binaryPicking;
    private OutputStream binaryOutput;
    private Uri binaryUri;

    private static boolean privateLan(String host){
        if("localhost".equals(host))return true;
        try{
            String[] a=host.split("\\.");if(a.length!=4)return false;
            int[] p=new int[4];for(int i=0;i<4;i++){p[i]=Integer.parseInt(a[i]);if(p[i]<0||p[i]>255)return false;}
            return p[0]==127||p[0]==10||p[0]==192&&p[1]==168||p[0]==172&&p[1]>=16&&p[1]<=31;
        }catch(Exception e){return false;}
    }
    private static WebResourceResponse blocked(int status){
        return new WebResourceResponse("text/plain","UTF-8",status,status==404?"Not found":"Forbidden",java.util.Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private static String mime(String f){
        if(f.endsWith(".js"))return "text/javascript";if(f.endsWith(".css"))return "text/css";if(f.endsWith(".png"))return "image/png";if(f.endsWith(".webmanifest"))return "application/manifest+json";if(f.endsWith(".txt"))return "text/plain";return "text/html";
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        FrameLayout root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(16,19,36));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets)->{
                Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()),ime=insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,Math.max(safe.bottom,ime.bottom));return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);web.setBackgroundColor(Color.rgb(16,19,36));
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new ExportBridge(),"JiggaPlanNative");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return request.isForMainFrame()&&!HOST.equals(request.getUrl().getHost());}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                Uri u=request.getUrl();String path=u.getPath(),scheme=u.getScheme(),host=u.getHost();
                if(HOST.equals(host)&&"http".equals(scheme)){
                    String file=path==null?"":path.substring(1);if(file.isEmpty())file="index.html";
                    if(!ASSETS.contains(file)||!"GET".equals(request.getMethod()))return blocked(404);
                    try{return new WebResourceResponse(mime(file),file.endsWith(".png")?null:"UTF-8",getAssets().open("www/"+file));}catch(IOException e){return blocked(404);}
                }
                // Only the app's explicitly configured Hub API can be requested.
                // Cleartext is limited to private IPv4/home LAN for local practice.
                // HTTPS retains Android's normal certificate validation.
                if(host!=null&&path!=null&&path.startsWith("/api/")&&("https".equals(scheme)||"http".equals(scheme)&&privateLan(host))&&Arrays.asList("GET","POST","OPTIONS").contains(request.getMethod()))return null;
                return blocked(403);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);chooser=callback;
                try{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");startActivityForResult(i,PICK);return true;}
                catch(Exception e){chooser.onReceiveValue(null);chooser=null;return false;}
            }
        });
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
        root.requestApplyInsets();web.loadUrl(ROOT);
    }
    public final class ExportBridge {
        @JavascriptInterface public void saveText(String name,String content){
            if(name==null||!name.matches("[A-Za-z0-9_.-]{1,100}\\.json")||content==null||content.length()>25*1024*1024)return;
            final byte[] bytes=content.getBytes(StandardCharsets.UTF_8);
            if(bytes.length>25*1024*1024)return;
            runOnUiThread(()->{
                if(web.getUrl()==null||!web.getUrl().startsWith(ROOT)||pendingExport!=null||binaryPicking||binaryOutput!=null)return;
                pendingExport=bytes;try{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,name);startActivityForResult(i,SAVE);}catch(Exception e){pendingExport=null;Toast.makeText(MainActivity.this,"Cannot open file picker",Toast.LENGTH_LONG).show();}
            });
        }
        @JavascriptInterface public boolean beginBinarySave(String name,long size){
            if(name==null||!name.matches("[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}")||name.contains("..")||!name.toLowerCase(java.util.Locale.ROOT).matches(".*\\.(pdf|jpg|jpeg|png|txt)")||size<1||size>100L*1024*1024)return false;
            synchronized(MainActivity.this){if(binaryPicking||binaryOutput!=null||pendingExport!=null)return false;binaryPicking=true;binaryExpected=size;binaryWritten=0;}
            runOnUiThread(()->{
                if(web==null||web.getUrl()==null||!web.getUrl().startsWith(ROOT)){clearBinary(false);return;}
                try{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/octet-stream");i.putExtra(Intent.EXTRA_TITLE,name);startActivityForResult(i,SAVEBINARY);}
                catch(Exception e){clearBinary(false);binaryEvent(false);}
            });return true;
        }
        @JavascriptInterface public boolean saveBinaryChunk(String encoded){
            if(encoded==null||encoded.length()>48000)return false;
            synchronized(MainActivity.this){
                if(binaryOutput==null)return false;
                try{byte[] bytes=Base64.decode(encoded,Base64.NO_WRAP);if(bytes.length==0||bytes.length>32768||binaryWritten+bytes.length>binaryExpected)return false;binaryOutput.write(bytes);binaryWritten+=bytes.length;return true;}
                catch(Exception e){return false;}
            }
        }
        @JavascriptInterface public boolean finishBinarySave(){
            synchronized(MainActivity.this){
                if(binaryOutput==null||binaryWritten!=binaryExpected){clearBinary(true);return false;}
                try{binaryOutput.close();}catch(Exception e){clearBinary(true);return false;}
                binaryOutput=null;binaryUri=null;binaryExpected=0;binaryWritten=0;return true;
            }
        }
        @JavascriptInterface public void abortBinarySave(){clearBinary(true);}
    }
    private void binaryEvent(boolean selected){
        if(web!=null&&web.getUrl()!=null&&web.getUrl().startsWith(ROOT))web.evaluateJavascript("window.dispatchEvent(new Event('"+(selected?"jiggaplan-binary-ready":"jiggaplan-binary-cancel")+"'))",null);
    }
    private synchronized void clearBinary(boolean deletePartial){
        if(binaryOutput!=null)try{binaryOutput.close();}catch(IOException ignored){}
        binaryOutput=null;
        // Only a URI created explicitly in the save picker may be removed.
        if(deletePartial&&binaryUri!=null)try{DocumentsContract.deleteDocument(getContentResolver(),binaryUri);}catch(Exception ignored){}
        binaryUri=null;binaryPicking=false;binaryExpected=0;binaryWritten=0;
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PICK&&chooser!=null){chooser.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);chooser=null;}
        if(request==SAVEBINARY){
            boolean selected=false;
            synchronized(this){
                if(binaryPicking&&result==RESULT_OK&&data!=null&&data.getData()!=null){
                    binaryUri=data.getData();try{binaryOutput=getContentResolver().openOutputStream(binaryUri,"wt");selected=binaryOutput!=null;}catch(Exception ignored){}
                    if(!selected)clearBinary(true);
                }
                binaryPicking=false;
                if(!selected)clearBinary(false);
            }
            binaryEvent(selected);
        }
        if(request==SAVE){
            byte[] bytes=pendingExport;pendingExport=null;
            if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null){
                try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){if(out==null)throw new IOException("No destination");out.write(bytes);Toast.makeText(this,"Export saved",Toast.LENGTH_SHORT).show();}
                catch(Exception e){Toast.makeText(this,"Export failed; retry",Toast.LENGTH_LONG).show();}
            }
        }
    }
    @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onDestroy(){if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}pendingExport=null;clearBinary(true);if(web!=null){web.removeJavascriptInterface("JiggaPlanNative");web.destroy();}super.onDestroy();}
}
