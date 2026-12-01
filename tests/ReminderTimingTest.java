import io.github.lporiaen.dailytasks.ReminderTiming;
public class ReminderTimingTest {
 public static void main(String[] args){
  for(long millis:new long[]{0,1000,29999,30000,65000,180000}){
   if(ReminderTiming.duration(millis)!=Math.max(30000,millis))throw new AssertionError();
   if(ReminderTiming.loop(millis)!=(millis<30000))throw new AssertionError();
  }
  System.out.println("PASS native reminder/preview timing: minimum 30s, long audio complete, loop only short audio.");
 }
}
