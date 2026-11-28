package it.tankizzu.basketcal;

import android.net.Uri;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** File di backup: uno ZIP con backup.json e le foto dei referti (cartella referti/). */
final class Backup {
    private Backup() { }

    /** Scrive il backup; restituisce "ok" o null in caso di errore. */
    static String write(android.app.Activity c, Uri uri, String json) {
        if (json == null) return null;
        try (OutputStream os = c.getContentResolver().openOutputStream(uri);
             ZipOutputStream zip = new ZipOutputStream(os)) {
            zip.putNextEntry(new ZipEntry("backup.json"));
            zip.write(json.getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            File[] photos = MainActivity.photoDir(c).listFiles();
            if (photos != null) for (File f : photos) {
                zip.putNextEntry(new ZipEntry("referti/" + f.getName()));
                try (InputStream in = new FileInputStream(f)) { copy(in, zip); }
                zip.closeEntry();
            }
            return "ok";
        } catch (Exception e) { return null; }
    }

    /** Legge il backup (ZIP, o il solo backup.json); rimette le foto e restituisce il JSON. */
    static String read(android.app.Activity c, Uri uri) {
        try (InputStream raw = c.getContentResolver().openInputStream(uri)) {
            byte[] all = readAll(raw);
            if (all.length > 0 && all[0] == '{') return new String(all, StandardCharsets.UTF_8);
            String json = null;
            try (ZipInputStream zip = new ZipInputStream(new java.io.ByteArrayInputStream(all))) {
                ZipEntry e;
                while ((e = zip.getNextEntry()) != null) {
                    String n = e.getName();
                    if (n.equals("backup.json")) json = new String(readAll(zip), StandardCharsets.UTF_8);
                    else if (n.startsWith("referti/")) {
                        String name = n.substring(8);
                        if (name.isEmpty() || !name.matches("[A-Za-z0-9._-]+") || name.contains("..")) continue;
                        try (OutputStream out = new FileOutputStream(new File(MainActivity.photoDir(c), name))) { copy(zip, out); }
                    }
                }
            }
            return json;
        } catch (Exception e) { return null; }
    }

    private static byte[] readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        copy(in, b);
        return b.toByteArray();
    }

    private static void copy(InputStream in, OutputStream out) throws java.io.IOException {
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }
}
