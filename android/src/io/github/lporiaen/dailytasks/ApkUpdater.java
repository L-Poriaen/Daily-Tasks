package io.github.lporiaen.dailytasks;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;

final class ApkUpdater {
    private final MainActivity activity;
    private volatile boolean cancelled;
    private volatile HttpURLConnection connection;
    private boolean busy, pendingInstall;
    private ProgressDialog dialog;
    private static final long LIMIT=250L*1024*1024;
    ApkUpdater(MainActivity activity){this.activity=activity;}
    static boolean isApk(Uri uri){
        String path=uri.getPath();
        return "https".equals(uri.getScheme()) && "github.com".equals(uri.getHost()) && path!=null
            && path.matches("/[^/]+/[^/]+/releases/download/[^/]+/[^/]+\\.apk");
    }
    void start(String address,long expected,String digest){
        if(busy){activity.message("已有更新正在下载。");return;}
        if(!isApk(Uri.parse(address)) || expected<0 || expected>LIMIT){activity.message("安装包地址或大小无效。");return;}
        busy=true;cancelled=false;pendingInstall=false;
        dialog=new ProgressDialog(activity);dialog.setTitle("下载更新");dialog.setMessage("正在连接 GitHub…");
        dialog.setProgressStyle(ProgressDialog.STYLE_HORIZONTAL);dialog.setMax(100);dialog.setIndeterminate(true);
        dialog.setCanceledOnTouchOutside(false);dialog.setOnCancelListener(d->cancel());
        dialog.setButton(DialogInterface.BUTTON_NEGATIVE,"取消",(d,w)->cancel());dialog.show();
        new Thread(()->download(address,expected,digest),"apk-update").start();
    }
    private HttpURLConnection connect(String address) throws IOException {
        URL url=new URL(address);
        for(int redirects=0;redirects<6;redirects++){
            String host=url.getHost();
            if(!"https".equals(url.getProtocol()) || !(host.equals("github.com") || host.equals("release-assets.githubusercontent.com") || host.equals("objects.githubusercontent.com")))throw new IOException("下载重定向地址无效");
            if(cancelled)throw new IOException("已取消下载");
            HttpURLConnection conn=(HttpURLConnection)url.openConnection();connection=conn;
            conn.setConnectTimeout(15000);conn.setReadTimeout(20000);conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("User-Agent","Daily-Tasks-Updater");conn.setRequestProperty("Accept-Encoding","identity");
            int status=conn.getResponseCode();
            if(status==301||status==302||status==303||status==307||status==308){String next=conn.getHeaderField("Location");conn.disconnect();if(next==null)throw new IOException("下载跳转缺少地址");url=new URL(url,next);continue;}
            if(status!=200){conn.disconnect();throw new IOException("下载失败（HTTP "+status+"）");}
            return conn;
        }
        throw new IOException("下载跳转次数过多");
    }
    private void download(String address,long expected,String digest){
        File folder=new File(activity.getCacheDir(),"updates"),part=new File(folder,"update.part"),apk=new File(folder,"update.apk");
        String error=null;
        try{
            if(!folder.isDirectory()&&!folder.mkdirs())throw new IOException("无法创建下载目录");
            HttpURLConnection conn=connect(address);
            long length=conn.getContentLengthLong();
            if(expected>0 && length>0 && expected!=length)throw new IOException("安装包大小与发布信息不符，请重新检查更新");
            final long total=expected>0?expected:length;
            if(total>LIMIT)throw new IOException("安装包超过大小限制");
            final long[] last={0};
            try(InputStream in=conn.getInputStream();FileOutputStream out=new FileOutputStream(part)){
                UpdateTransfer.copy(in,out,total,LIMIT,bytes->{
                    if(cancelled)throw new IOException("已取消下载");
                    long now=android.os.SystemClock.elapsedRealtime();
                    if(now-last[0]>200 || bytes==total){last[0]=now;activity.runOnUiThread(()->{
                        if(cancelled)return;
                        dialog.setIndeterminate(total<=0);dialog.setProgress(total>0?(int)(bytes*100/total):0);
                        dialog.setMessage(String.format(Locale.CHINA,"%.2f MB / %s",bytes/1048576.0,total>0?String.format(Locale.CHINA,"%.2f MB",total/1048576.0):"未知大小"));
                    });}
                });
                out.getFD().sync();
                // Disconnect before closing the response: some connections never signal EOF.
                conn.disconnect();
            }
            if(cancelled)throw new IOException("已取消下载");
            activity.runOnUiThread(()->{if(!cancelled){dialog.setIndeterminate(true);dialog.setMessage("下载完成，正在校验安装包…");}});
            verify(part,digest);
            if(cancelled)throw new IOException("已取消下载");
            if(apk.exists()&&!apk.delete())throw new IOException("无法替换旧安装包");
            if(!part.renameTo(apk))throw new IOException("无法保存安装包");
        }catch(Exception e){error=e instanceof java.net.SocketTimeoutException?"连接 GitHub 超时，请检查网络后重试。":e.getMessage();if(error==null)error="下载失败，请重试。";}
        finally{HttpURLConnection conn=connection;if(conn!=null)conn.disconnect();connection=null;part.delete();}
        final String failure=error;
        activity.runOnUiThread(()->{
            busy=false;if(activity.isFinishing()||activity.isDestroyed())return;
            dialog.dismiss();
            if(cancelled)return;
            if(failure!=null)new AlertDialog.Builder(activity).setTitle("更新未完成").setMessage(failure).setPositiveButton("重试",(d,w)->start(address,expected,digest)).setNegativeButton("关闭",null).show();
            else install();
        });
    }
    @SuppressWarnings("deprecation") private void verify(File file,String digest) throws Exception {
        if(digest!=null&&!digest.isEmpty()){
            if(!digest.matches("(?i)[a-f0-9]{64}"))throw new IOException("安装包校验信息无效");
            MessageDigest sha=MessageDigest.getInstance("SHA-256");
            try(InputStream in=new FileInputStream(file)){byte[] buffer=new byte[65536];int n;while((n=in.read(buffer))!=-1)sha.update(buffer,0,n);}
            StringBuilder value=new StringBuilder();for(byte b:sha.digest())value.append(String.format(Locale.ROOT,"%02x",b&255));
            if(!digest.equalsIgnoreCase(value.toString()))throw new IOException("安装包校验失败，请重新下载");
        }
        PackageManager pm=activity.getPackageManager();
        PackageInfo update=pm.getPackageArchiveInfo(file.getAbsolutePath(),PackageManager.GET_SIGNATURES);
        PackageInfo installed=pm.getPackageInfo(activity.getPackageName(),PackageManager.GET_SIGNATURES);
        if(update==null || !installed.packageName.equals(update.packageName))throw new IOException("下载的文件不是本应用的有效安装包");
        if(update.signatures==null || update.signatures.length==0 || !new HashSet<>(Arrays.asList(installed.signatures)).equals(new HashSet<>(Arrays.asList(update.signatures))))throw new IOException("安装包签名不匹配，已停止更新");
        long newer=Build.VERSION.SDK_INT>=28?update.getLongVersionCode():update.versionCode;
        long current=Build.VERSION.SDK_INT>=28?installed.getLongVersionCode():installed.versionCode;
        if(newer<=current)throw new IOException("下载的版本不高于当前版本，请重新检查更新");
    }
    void install(){
        try{
            if(!activity.getPackageManager().canRequestPackageInstalls()){
                new AlertDialog.Builder(activity).setTitle("允许安装更新").setMessage("请在系统设置中允许 Daily Tasks 安装应用，返回后将继续安装已下载的更新。").setPositiveButton("前往设置",(d,w)->{
                    try{pendingInstall=true;activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())));}catch(Exception e){pendingInstall=false;activity.message("无法打开安装权限设置。");}
                }).setNegativeButton("稍后",null).show();return;
            }
            Uri uri=Uri.parse("content://"+activity.getPackageName()+".updates/update.apk");
            Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri("update",uri));activity.startActivity(intent);
        }catch(Exception e){activity.message("无法打开系统安装器，请通过 GitHub 发布页面下载后安装。");}
    }
    void resume(){if(pendingInstall){pendingInstall=false;if(activity.getPackageManager().canRequestPackageInstalls())install();else activity.message("未允许安装更新。请允许后重新点击下载。");}}
    private void cancel(){cancelled=true;HttpURLConnection conn=connection;if(conn!=null)new Thread(conn::disconnect,"cancel-update").start();}
    void destroy(){cancel();if(dialog!=null)dialog.dismiss();}
}
