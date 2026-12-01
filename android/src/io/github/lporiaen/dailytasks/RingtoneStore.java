package io.github.lporiaen.dailytasks;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import java.io.*;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import org.json.JSONObject;

/** Private audio copy: picker grants need not survive process or device restarts. */
final class RingtoneStore {
    static MediaPlayer prepare(Context context, File file) throws Exception {
        MediaPlayer player=new MediaPlayer();
        try {
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            if(file!=null)player.setDataSource(file.getAbsolutePath());
            else try(AssetFileDescriptor fd=context.getAssets().openFd("www/assets/冰冰冰.mp3")) {
                player.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
            }
            player.prepare();player.setLooping(ReminderTiming.loop(player.getDuration()));return player;
        } catch(Exception error) {player.release();throw error;}
    }
    static synchronized MediaPlayer player(Context context) throws Exception {
        File file=new File(context.getFilesDir(),"ringtone");
        if(file.isFile())try{return prepare(context,file);}catch(Exception ignored){}
        return prepare(context,null);
    }
    static synchronized void save(Context context, InputStream input, String name, String uri) throws Exception {
        File pending=new File(context.getFilesDir(),"ringtone.pending");
        try {
            try(FileOutputStream out=new FileOutputStream(pending)) {
                byte[] buffer=new byte[16384];int count,total=0;
                while((count=input.read(buffer))!=-1) {
                    total+=count;if(total>20*1024*1024)throw new IOException("Audio exceeds 20 MB");
                    out.write(buffer,0,count);
                }
                if(total==0)throw new IOException("Empty audio");out.getFD().sync();
            }
            MediaPlayer probe=prepare(context,pending);probe.release();
            Files.move(pending.toPath(),new File(context.getFilesDir(),"ringtone").toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
            context.getSharedPreferences("native",Context.MODE_PRIVATE).edit().putString("ringtoneName",name).putString("ringtoneUri",uri).apply();
        } finally {pending.delete();}
    }
    static synchronized void reset(Context context) throws IOException {
        File file=new File(context.getFilesDir(),"ringtone");
        if(file.exists()&&!file.delete())throw new IOException("Cannot remove audio");
        context.getSharedPreferences("native",Context.MODE_PRIVATE).edit().remove("ringtoneName").remove("ringtoneUri").apply();
    }
    static synchronized String info(Context context) {
        JSONObject info=new JSONObject();boolean custom=new File(context.getFilesDir(),"ringtone").isFile();
        try {info.put("custom",custom);info.put("name",custom?context.getSharedPreferences("native",Context.MODE_PRIVATE).getString("ringtoneName","自选铃声"):"默认铃声 · 冰冰冰.mp3");}catch(Exception ignored){}
        return info.toString();
    }
}
