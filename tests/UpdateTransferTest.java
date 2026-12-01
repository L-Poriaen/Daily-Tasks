import java.io.*;
import java.util.Arrays;
import io.github.lporiaen.dailytasks.UpdateTransfer;

public class UpdateTransferTest {
    static void check(boolean condition){if(!condition)throw new AssertionError();}
    static void fails(InputStream in,long size,long limit,UpdateTransfer.Progress progress) throws Exception {
        try{UpdateTransfer.copy(in,new ByteArrayOutputStream(),size,limit,progress);throw new AssertionError("Expected failure");}
        catch(IOException expected){}
    }
    public static void main(String[] args) throws Exception {
        byte[] apk=new byte[18700000];Arrays.fill(apk,(byte)42);
        // Simulate a server that sends every byte but never closes its response.
        InputStream stalled=new ByteArrayInputStream(apk){
            public synchronized int read(byte[] bytes,int offset,int count){
                if(available()==0)throw new AssertionError("Must not wait for EOF after Content-Length");
                return super.read(bytes,offset,count);
            }
        };
        ByteArrayOutputStream out=new ByteArrayOutputStream();final long[] progress={0};
        check(UpdateTransfer.copy(stalled,out,apk.length,250*1024*1024,n->progress[0]=n)==apk.length);
        check(Arrays.equals(apk,out.toByteArray()));check(progress[0]==apk.length);
        fails(new ByteArrayInputStream(new byte[9]),10,100,n->{});
        fails(new ByteArrayInputStream(new byte[0]),-1,100,n->{});
        fails(new ByteArrayInputStream(new byte[11]),-1,10,n->{});
        fails(new ByteArrayInputStream(apk),apk.length,250*1024*1024,n->{throw new IOException("Cancelled");});
        out.reset();check(UpdateTransfer.copy(new ByteArrayInputStream(new byte[9]),out,-1,100,n->{})==9);
        System.out.println("PASS: complete body without EOF, progress, truncated/empty/oversize body, cancellation, unknown length");
    }
}
