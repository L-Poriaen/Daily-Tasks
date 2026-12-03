package io.github.lporiaen.dailytasks;

import android.media.MediaPlayer;
import android.media.audiofx.LoudnessEnhancer;

/** Per-player gain; never changes the device's shared alarm volume. */
final class RingtoneVolume {
    private final MediaPlayer player;
    private LoudnessEnhancer enhancer;
    private boolean triedEnhancer;
    RingtoneVolume(MediaPlayer player){this.player=player;}
    static int clamp(int percent){return Math.max(0,Math.min(200,percent));}
    static int gainMb(int percent){return percent<=100?0:(int)Math.round(2000*Math.log10(clamp(percent)/100.0));}
    void set(int percent){
        int volume=clamp(percent);
        float base=Math.min(100,volume)/100f;
        player.setVolume(base,base);
        if(volume>100&&!triedEnhancer){
            triedEnhancer=true;
            try{enhancer=new LoudnessEnhancer(player.getAudioSessionId());}catch(RuntimeException ignored){}
        }
        if(enhancer!=null)try{enhancer.setTargetGain(gainMb(volume));enhancer.setEnabled(volume>100);}catch(RuntimeException ignored){}
    }
    void release(){if(enhancer!=null){try{enhancer.release();}catch(RuntimeException ignored){}enhancer=null;}}
}
