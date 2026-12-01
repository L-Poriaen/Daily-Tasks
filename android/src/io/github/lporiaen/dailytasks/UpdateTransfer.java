package io.github.lporiaen.dailytasks;

import java.io.*;

/** Framed transfer: a known-length body is complete without waiting for socket EOF. */
public final class UpdateTransfer {
    public interface Progress { void update(long bytes) throws IOException; }
    public static long copy(InputStream in, OutputStream out, long expected, long limit, Progress progress) throws IOException {
        byte[] buffer=new byte[65536];
        long total=0;
        while(expected<=0 || total<expected){
            int count=in.read(buffer,0,(int)(expected>0?Math.min(buffer.length,expected-total):buffer.length));
            if(count<0)break;
            if(count==0)continue;
            total+=count;
            if(total>limit)throw new IOException("安装包超过大小限制");
            out.write(buffer,0,count);
            progress.update(total);
        }
        if(total==0 || (expected>0 && total!=expected))throw new IOException("安装包下载不完整，请重试");
        return total;
    }
}
