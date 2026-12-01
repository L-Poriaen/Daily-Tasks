package io.github.lporiaen.dailytasks;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

final class VibrationHelper {
    static Vibrator vibrator(Context context) {
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager manager=(VibratorManager)context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            if (manager!=null) return manager.getDefaultVibrator();
        }
        return (Vibrator)context.getSystemService(Context.VIBRATOR_SERVICE);
    }
    static boolean start(Context context, boolean repeat) {
        Vibrator device=vibrator(context);
        if(device==null||!device.hasVibrator()) return false;
        AudioAttributes attributes=new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        device.vibrate(VibrationEffect.createWaveform(new long[]{0,450,200,450,1200},repeat?0:-1),attributes);
        return true;
    }
    static void stop(Context context) {
        Vibrator device=vibrator(context);
        if(device!=null) device.cancel();
    }
}
