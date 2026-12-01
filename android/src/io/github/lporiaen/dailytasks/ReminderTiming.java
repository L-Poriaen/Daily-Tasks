package io.github.lporiaen.dailytasks;
public final class ReminderTiming {
 public static long duration(long audioMillis){return Math.max(30000L,audioMillis);}
 public static boolean loop(long audioMillis){return audioMillis<30000L;}
 private ReminderTiming(){}
}
