package com.example.mygallery;
import android.app.*; import android.content.*; import android.os.Build; import androidx.core.app.NotificationCompat; import androidx.core.app.NotificationManagerCompat;
public class ReminderReceiver extends BroadcastReceiver {
 static final String CHANNEL="sadda_reminders";
 static void createChannel(Context c){if(Build.VERSION.SDK_INT>=26){NotificationChannel ch=new NotificationChannel(CHANNEL,"دینی یاددہانیاں",NotificationManager.IMPORTANCE_DEFAULT); ch.setDescription("دعاؤں اور خاص ایام کی یاددہانیاں"); NotificationManager nm=c.getSystemService(NotificationManager.class); if(nm!=null)nm.createNotificationChannel(ch);}}
 @Override public void onReceive(Context c,Intent i){createChannel(c); Intent open=new Intent(c,MainActivity.class); PendingIntent pi=PendingIntent.getActivity(c,7402,open,PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=23?PendingIntent.FLAG_IMMUTABLE:0)); android.app.Notification n=new NotificationCompat.Builder(c,CHANNEL).setSmallIcon(R.mipmap.ic_launcher).setContentTitle("دعائے کمیل").setContentText("جمعہ کی رات ہے؛ دعائے کمیل کی تلاوت یاد رکھیں۔").setStyle(new NotificationCompat.BigTextStyle().bigText("جمعہ کی رات دعائے کمیل پڑھنے کا معمول یاد رکھیں۔ صدائے حسینؑ")).setContentIntent(pi).setAutoCancel(true).build(); try{NotificationManagerCompat.from(c).notify(7401,n);}catch(SecurityException ignored){}}
}
