package it.tankizzu.basketcal;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    static final int REQ_NOTIF = 1;
    static final int REQ_CAL = 2;
    static final int REQ_PHOTO = 3;
    static final int REQ_EXPORT = 4;
    static final int REQ_IMPORT = 5;
    private String pendingBackup;

    private String pendingPhotoGame;

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Notifier.ensureChannel(this);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new Bridge(this), "Android");
        setContentView(web);
        web.loadUrl("file:///android_asset/www/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.onNativeResume && window.onNativeResume()", null);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (web != null) web.evaluateJavascript("window.onNativePermission && window.onNativePermission()", null);
    }

    static File photoDir(Activity a) {
        File d = new File(a.getFilesDir(), "referti");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    void pickPhoto(String gameId) {
        pendingPhotoGame = gameId;
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
        startActivityForResult(Intent.createChooser(pick, "Foto del referto"), REQ_PHOTO);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_EXPORT || requestCode == REQ_IMPORT) {
            final Uri u = resultCode == RESULT_OK && data != null ? data.getData() : null;
            final boolean exp = requestCode == REQ_EXPORT;
            final String json = pendingBackup;
            pendingBackup = null;
            if (u == null) { runJs("window.onBackupDone && window.onBackupDone(" + (exp ? "'export'" : "'import'") + ",false,null)"); return; }
            new Thread(() -> {
                String res = exp ? Backup.write(this, u, json) : Backup.read(this, u);
                runJs("window.onBackupDone && window.onBackupDone(" + (exp ? "'export'" : "'import'") + ","
                        + (res != null) + "," + (res == null ? "null" : org.json.JSONObject.quote(res)) + ")");
            }).start();
            return;
        }
        if (requestCode != REQ_PHOTO || resultCode != RESULT_OK || data == null || data.getData() == null) return;
        final String game = pendingPhotoGame;
        final Uri uri = data.getData();
        new Thread(() -> {
            String name = "";
            try {
                String safe = game.replaceAll("[^A-Za-z0-9_-]", "_");
                name = safe + "-" + System.currentTimeMillis() + ".jpg";
                try (InputStream in = getContentResolver().openInputStream(uri);
                     OutputStream out = new FileOutputStream(new File(photoDir(this), name))) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                }
            } catch (Exception e) { name = ""; }
            runJs("window.onPhotoPicked && window.onPhotoPicked(" + org.json.JSONObject.quote(game) + ","
                    + org.json.JSONObject.quote(name) + ")");
        }).start();
    }

    /** Salvataggio del backup: Android chiede dove salvarlo (telefono, Drive...). */
    void exportBackup(String json, String fileName) {
        pendingBackup = json;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/zip").putExtra(Intent.EXTRA_TITLE, fileName);
        startActivityForResult(i, REQ_EXPORT);
    }

    void importBackup() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        startActivityForResult(i, REQ_IMPORT);
    }

    // Il WebView di stampa deve restare vivo finché la stampa non è pronta.
    private android.webkit.WebView printView;
    void keepPrintView(android.webkit.WebView v) { printView = v; }

    void runJs(String js) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        // Prima chiede alla pagina: chiude una finestra aperta o torna al menu delle Impostazioni.
        web.evaluateJavascript("(window.appBack && window.appBack()) ? 'y' : 'n'", res -> {
            if (res != null && res.contains("y")) return;
            if (web.canGoBack()) web.goBack();
            else super.onBackPressed();
        });
    }
}
