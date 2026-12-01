package it.tankizzu.basketcal;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;

/** Metodi chiamati dalla pagina web tramite window.Android. */
public class Bridge {
    private final MainActivity activity;

    Bridge(MainActivity activity) { this.activity = activity; }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("basket", Context.MODE_PRIVATE);
    }

    @JavascriptInterface
    public String getSettings() { return prefs(activity).getString("settings", ""); }

    @JavascriptInterface
    public void saveSettings(String json) { prefs(activity).edit().putString("settings", json).apply(); }

    @JavascriptInterface
    public int scheduleReminders(String json) { return Reminders.replaceAll(activity, json); }

    @JavascriptInterface
    public boolean hasNotificationPermission() {
        if (Build.VERSION.SDK_INT < 33) return true;
        return activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT < 33) return;
        activity.runOnUiThread(() -> activity.requestPermissions(
                new String[]{Manifest.permission.POST_NOTIFICATIONS}, MainActivity.REQ_NOTIF));
    }

    @JavascriptInterface
    public void testNotification() {
        Notifier.show(activity, "test", "Calendari Basket", "Le notifiche funzionano.");
    }

    @JavascriptInterface
    public boolean hasCalendarPermission() {
        return activity.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED
                && activity.checkSelfPermission(Manifest.permission.WRITE_CALENDAR) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestCalendarPermission() {
        activity.runOnUiThread(() -> activity.requestPermissions(
                new String[]{Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR},
                MainActivity.REQ_CAL));
    }

    @JavascriptInterface
    public String listCalendars() { return CalendarSync.listCalendars(activity); }

    @JavascriptInterface
    public String syncCalendar(String calendarId, String eventsJson) {
        return CalendarSync.sync(activity, calendarId, eventsJson);
    }

    @JavascriptInterface
    public String getStore(String key) { return prefs(activity).getString("store_" + key, ""); }

    @JavascriptInterface
    public void setStore(String key, String json) { prefs(activity).edit().putString("store_" + key, json).apply(); }

    @JavascriptInterface
    public void openUrl(String url) {
        if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) return;
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception ignored) { }
        });
    }

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public int getVersionCode() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
        } catch (Exception e) { return 0; }
    }

    /** Scarica un testo in background e lo restituisce a window.__fetchCb(id, ok, testo). */
    @JavascriptInterface
    public void fetchAsync(String url, String id) {
        if (url == null || !url.startsWith("https://")) return;
        new Thread(() -> {
            boolean ok = false;
            String text = "";
            try {
                java.net.HttpURLConnection con = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                con.setConnectTimeout(8000);
                con.setReadTimeout(15000);
                con.setRequestProperty("User-Agent", "CalendariBasket");
                con.setRequestProperty("Cache-Control", "no-cache");
                int code = con.getResponseCode();
                if (code == 200) {
                    try (java.io.InputStream in = con.getInputStream()) {
                        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                        text = bo.toString("UTF-8");
                        ok = true;
                    }
                }
                con.disconnect();
            } catch (Exception ignored) { }
            activity.runJs("window.__fetchCb && window.__fetchCb(" + org.json.JSONObject.quote(id) + "," + ok + ","
                    + org.json.JSONObject.quote(text) + ")");
        }).start();
    }

    @JavascriptInterface
    public void share(String text) {
        activity.runOnUiThread(() -> {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            activity.startActivity(Intent.createChooser(send, "Condividi"));
        });
    }

    @JavascriptInterface
    public void copy(String text) {
        activity.runOnUiThread(() -> {
            android.content.ClipboardManager cm = activity.getSystemService(android.content.ClipboardManager.class);
            cm.setPrimaryClip(android.content.ClipData.newPlainText("Calendari Basket", text));
        });
    }

    @JavascriptInterface
    public void pickPhoto(String gameId) { activity.runOnUiThread(() -> activity.pickPhoto(gameId)); }

    @JavascriptInterface
    public String photoUrl(String name) {
        if (name == null || name.contains("/")) return "";
        return "file://" + new java.io.File(MainActivity.photoDir(activity), name).getAbsolutePath();
    }

    @JavascriptInterface
    public void deletePhoto(String name) {
        if (name == null || name.contains("/")) return;
        new java.io.File(MainActivity.photoDir(activity), name).delete();
    }

    @JavascriptInterface
    public void setWidget(String json) {
        prefs(activity).edit().putString("widget", json).apply();
        BasketWidget.refresh(activity);
    }

    @JavascriptInterface
    public void vibrate(int ms) {
        try {
            android.os.Vibrator v = activity.getSystemService(android.os.Vibrator.class);
            if (v != null && v.hasVibrator()) {
                v.vibrate(android.os.VibrationEffect.createOneShot(Math.max(5, Math.min(ms, 80)),
                        android.os.VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (Exception ignored) { }
    }

    /** Salva la grafica (PNG in base64) e apre la condivisione di Android. */
    @JavascriptInterface
    public void shareImage(String base64, String name) {
        new Thread(() -> {
            try {
                String safe = (name == null ? "grafica.png" : name).replaceAll("[^A-Za-z0-9._-]", "_");
                java.io.File f = new java.io.File(ImageProvider.dir(activity), safe);
                byte[] bytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
                try (java.io.FileOutputStream out = new java.io.FileOutputStream(f)) { out.write(bytes); }
                Uri uri = Uri.parse("content://" + ImageProvider.AUTH + "/" + safe);
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/png")
                        .putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(android.content.ClipData.newRawUri("", uri));
                activity.runOnUiThread(() -> activity.startActivity(Intent.createChooser(send, "Condividi grafica")));
            } catch (Exception ignored) { }
        }).start();
    }

    static final String[] ICONS = {"ball", "bulldogs", "lions"};
    static final String[] ALIASES = {".IconBall", ".IconBulldogs", ".IconLions"};

    @JavascriptInterface
    public String getIcon() {
        android.content.pm.PackageManager pm = activity.getPackageManager();
        for (int i = 1; i < ALIASES.length; i++) {
            android.content.ComponentName cn = new android.content.ComponentName(activity, MainActivity.class.getPackage().getName() + ALIASES[i]);
            if (pm.getComponentEnabledSetting(cn) == android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return ICONS[i];
        }
        return "ball";
    }

    @JavascriptInterface
    public void setIcon(String icon) {
        android.content.pm.PackageManager pm = activity.getPackageManager();
        for (int i = 0; i < ALIASES.length; i++) {
            android.content.ComponentName cn = new android.content.ComponentName(activity, MainActivity.class.getPackage().getName() + ALIASES[i]);
            int state = ICONS[i].equals(icon) ? android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                    : android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            pm.setComponentEnabledSetting(cn, state, android.content.pm.PackageManager.DONT_KILL_APP);
        }
    }

    /** Colore delle barre di sistema secondo il tema dell'app. */
    @JavascriptInterface
    public void setBars(boolean dark) {
        activity.runOnUiThread(() -> {
            android.view.Window w = activity.getWindow();
            int bg = dark ? 0xFF0F1115 : 0xFFF3F4F6;
            w.setStatusBarColor(bg);
            w.setNavigationBarColor(dark ? 0xFF181B21 : 0xFFFFFFFF);
            android.view.View v = w.getDecorView();
            int f = v.getSystemUiVisibility();
            if (dark) f &= ~(android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            else f |= android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            v.setSystemUiVisibility(f);
        });
    }

    /** Notifica fissa con il punteggio durante la partita dal vivo. */
    @JavascriptInterface
    public void liveNotify(String title, String text) { Notifier.showLive(activity, title, text); }

    @JavascriptInterface
    public void liveClear() { Notifier.clearLive(activity); }

    /** Stampa (o salva in PDF) una pagina HTML con il servizio di stampa di Android. */
    @JavascriptInterface
    public void printHtml(String html, String name) {
        activity.runOnUiThread(() -> {
            final android.webkit.WebView pw = new android.webkit.WebView(activity);
            pw.setWebViewClient(new android.webkit.WebViewClient() {
                @Override
                public void onPageFinished(android.webkit.WebView view, String url) {
                    android.print.PrintManager pm = (android.print.PrintManager) activity.getSystemService(android.content.Context.PRINT_SERVICE);
                    String job = (name == null || name.isEmpty()) ? "Resoconto" : name;
                    pm.print(job, view.createPrintDocumentAdapter(job), new android.print.PrintAttributes.Builder().build());
                    activity.keepPrintView(view);
                }
            });
            pw.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            activity.keepPrintView(pw);
        });
    }

    /** Condivide la foto del referto salvata nell'app. */
    @JavascriptInterface
    public void sharePhoto(String name) {
        if (name == null || name.contains("/")) return;
        new Thread(() -> {
            try {
                java.io.File src = new java.io.File(MainActivity.photoDir(activity), name);
                java.io.File dst = new java.io.File(ImageProvider.dir(activity), name);
                try (java.io.InputStream in = new java.io.FileInputStream(src);
                     java.io.OutputStream out = new java.io.FileOutputStream(dst)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                }
                Uri uri = Uri.parse("content://" + ImageProvider.AUTH + "/" + name);
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/jpeg")
                        .putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(android.content.ClipData.newRawUri("", uri));
                activity.runOnUiThread(() -> activity.startActivity(Intent.createChooser(send, "Condividi referto")));
            } catch (Exception ignored) { }
        }).start();
    }

    /** Manda la foto del referto su WhatsApp, se possibile direttamente nella chat del numero indicato. */
    @JavascriptInterface
    public void sendPhotoWhatsApp(String name, String phone, String text) {
        if (name == null || name.contains("/")) return;
        final String digits = phone == null ? "" : phone.replaceAll("[^0-9]", "");
        new Thread(() -> {
            try {
                java.io.File src = new java.io.File(MainActivity.photoDir(activity), name);
                java.io.File dst = new java.io.File(ImageProvider.dir(activity), name);
                try (java.io.InputStream in = new java.io.FileInputStream(src);
                     java.io.OutputStream out = new java.io.FileOutputStream(dst)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                }
                Uri uri = Uri.parse("content://" + ImageProvider.AUTH + "/" + name);
                activity.runOnUiThread(() -> {
                    for (String pkg : new String[]{"com.whatsapp", "com.whatsapp.w4b"}) {
                        Intent send = baseSend(uri, text).setPackage(pkg);
                        if (!digits.isEmpty()) send.putExtra("jid", digits + "@s.whatsapp.net");
                        try { activity.startActivity(send); return; } catch (android.content.ActivityNotFoundException ignored) { }
                    }
                    activity.startActivity(Intent.createChooser(baseSend(uri, text), "Invia referto"));
                });
            } catch (Exception ignored) { }
        }).start();
    }

    private static Intent baseSend(Uri uri, String text) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("image/jpeg")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .putExtra(Intent.EXTRA_TEXT, text == null ? "" : text)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(android.content.ClipData.newRawUri("", uri));
        return send;
    }

    /** Backup dei dati tuoi (modifiche, risultati, impostazioni) con le foto dei referti. */
    @JavascriptInterface
    public void exportBackup(String json, String fileName) { activity.runOnUiThread(() -> activity.exportBackup(json, fileName)); }

    @JavascriptInterface
    public void importBackup() { activity.runOnUiThread(activity::importBackup); }

    /** L'app può installare aggiornamenti? (permesso "Installa app sconosciute") */
    @JavascriptInterface
    public boolean canSelfUpdate() {
        return Build.VERSION.SDK_INT < 26 || activity.getPackageManager().canRequestPackageInstalls();
    }

    @JavascriptInterface
    public void openInstallSettings() {
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())));
            } catch (Exception ignored) { }
        });
    }

    /** Scarica e installa l'aggiornamento; avanzamento a window.onUpdateProgress(stato, percento). */
    @JavascriptInterface
    public void selfUpdate(String apkUrl) {
        if (apkUrl == null || !apkUrl.startsWith("https://github.com/tankizzu/")) return;
        Updater.downloadAndInstall(activity, apkUrl, (stato, pc) ->
                activity.runJs("window.onUpdateProgress && window.onUpdateProgress(" + org.json.JSONObject.quote(stato) + "," + pc + ")"));
    }

    @JavascriptInterface
    public String getLastSync() { return prefs(activity).getString("lastSync", ""); }
}
