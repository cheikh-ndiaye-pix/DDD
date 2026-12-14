package sn.tatapay.receveur;
import android.app.Notification;
import android.os.Bundle;
import android.service.notification.*;
import org.json.*;
public class WaveListener extends NotificationListenerService {
  @Override public void onNotificationPosted(StatusBarNotification n) {
    if (!n.getPackageName().startsWith("com.wave.")) return;
    Bundle x = n.getNotification().extras;
    CharSequence corps = x.getCharSequence(Notification.EXTRA_BIG_TEXT);
    if (corps == null) corps = x.getCharSequence(Notification.EXTRA_TEXT);
    String txt = x.getCharSequence(Notification.EXTRA_TITLE) + "\n" + corps;
    String bas = txt.toLowerCase();
    if (!bas.contains("reçu") && !bas.contains("rembours")) return;
    synchronized (WaveListener.class) {
      try {
        JSONArray a = new JSONArray(getSharedPreferences("wave", 0).getString("file", "[]"));
        a.put(new JSONObject().put("txt", txt).put("t", n.getPostTime()));
        getSharedPreferences("wave", 0).edit().putString("file", a.toString()).apply();
      } catch (JSONException e) { android.util.Log.e("wave", "file", e); }
    }
  }
}
