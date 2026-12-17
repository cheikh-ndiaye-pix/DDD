package sn.tatapay.receveur;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.webkit.*;
import org.json.*;
public class MainActivity extends Activity {
  String adresse; // demandée au premier lancement, puis gardée dans le téléphone
  WebView web;
  final Handler h = new Handler(Looper.getMainLooper());
  final Runnable envoi = new Runnable() { public void run() { envoyer(); h.postDelayed(this, 3000); } };

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    adresse = getSharedPreferences("app", 0).getString("adresse", null);
    if (adresse == null) demanderAdresse(); else demarrer();
  }

  void demanderAdresse() {
    final android.widget.EditText champ = new android.widget.EditText(this);
    champ.setHint("exemple.vercel.app");
    champ.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
    new AlertDialog.Builder(this).setTitle("Adresse de TataPay").setView(champ).setCancelable(false)
      .setPositiveButton("OK", (d, w) -> {
        String a = champ.getText().toString().trim().replaceFirst("^https?://", "").replaceFirst("[/?#].*$", "");
        if (!a.contains(".") || a.contains(" ")) { demanderAdresse(); return; }
        adresse = "https://" + a.toLowerCase() + "/";
        getSharedPreferences("app", 0).edit().putString("adresse", adresse).apply();
        demarrer();
      }).show();
  }

  void demarrer() {
    web = new WebView(this);
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setDomStorageEnabled(true);
    web.getSettings().setGeolocationEnabled(true);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (r.getUrl().toString().startsWith(adresse)) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { return true; }
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) {
        if (r.getOrigin().getHost().equals(Uri.parse(adresse).getHost())) r.grant(r.getResources()); else r.deny();
      }
      @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) { c.invoke(o, true, false); }
    });
    setContentView(web);
    web.loadUrl(adresse);
    requestPermissions(new String[]{
      android.Manifest.permission.CAMERA,
      android.Manifest.permission.ACCESS_FINE_LOCATION,
      android.Manifest.permission.RECEIVE_SMS
    }, 1);
    String actifs = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
    if (actifs == null || !actifs.contains(getPackageName()))
      new AlertDialog.Builder(this).setMessage("Autorisez « TataPay Receveur » à lire les notifications pour valider les paiements Wave.")
        .setPositiveButton("Autoriser", (d, w) -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))).show();
    h.post(envoi);
  }

  void envoyer() {
    if (web == null || web.getUrl() == null || !web.getUrl().startsWith(adresse)) return;
    try {
      JSONArray a = new JSONArray(getSharedPreferences("wave", 0).getString("file", "[]"));
      if (a.length() == 0) return;
      JSONObject o = a.getJSONObject(0);
      web.evaluateJavascript("window.tatapayWave?window.tatapayWave(" + JSONObject.quote(o.getString("txt")) + "," + o.getLong("t") + "):false", res -> {
        if (!"true".equals(res)) return;
        synchronized (PayNotificationListener.class) {
          try {
            JSONArray f = new JSONArray(getSharedPreferences("wave", 0).getString("file", "[]"));
            f.remove(0);
            getSharedPreferences("wave", 0).edit().putString("file", f.toString()).apply();
          } catch (JSONException e) { android.util.Log.e("wave", "file", e); }
        }
      });
    } catch (JSONException e) { android.util.Log.e("wave", "envoi", e); }
  }

  @Override public void onBackPressed() { moveTaskToBack(true); }
}
