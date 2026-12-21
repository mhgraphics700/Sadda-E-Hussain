package com.example.mygallery;
import android.app.AlarmManager; import android.app.PendingIntent; import android.content.Context; import android.content.Intent; import android.os.Build; import java.util.Calendar;
public final class ReminderScheduler {
 private static final int RC=7401; private ReminderScheduler(){}
 public static void schedule(Context c, boolean on){ AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE); PendingIntent pi=pending(c); if(a==null)return; a.cancel(pi); if(!on)return; Calendar n=Calendar.getInstance(); n.set(Calendar.DAY_OF_WEEK,Calendar.FRIDAY); n.set(Calendar.HOUR_OF_DAY,20); n.set(Calendar.MINUTE,0); n.set(Calendar.SECOND,0); n.set(Calendar.MILLISECOND,0); if(n.getTimeInMillis()<=System.currentTimeMillis())n.add(Calendar.DAY_OF_YEAR,7); a.setInexactRepeating(AlarmManager.RTC_WAKEUP,n.getTimeInMillis(),AlarmManager.INTERVAL_DAY*7,pi); }
 static void restore(Context c){ if(c.getSharedPreferences("reminders",0).getBoolean("friday_kumayl",false))schedule(c,true); }
 private static PendingIntent pending(Context c){ Intent i=new Intent(c,ReminderReceiver.class); i.setAction("com.example.mygallery.FRIDAY_KUMAYL"); return PendingIntent.getBroadcast(c,RC,i,PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=23?PendingIntent.FLAG_IMMUTABLE:0)); }
}
