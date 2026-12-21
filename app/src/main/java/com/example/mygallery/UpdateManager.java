package com.example.mygallery;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.AsyncTask;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Over-the-air Update Manager.
 * <p>
 * Checks version.json on GitHub. If a newer version is found, downloads
 * index.html and the JS data files into the app's internal storage
 * (getFilesDir()/web/). The WebView always loads from that local folder.
 * <p>
 * On first launch, files are copied from assets as a fallback; after that,
 * updates are checked every time the app opens (if internet is available).
 */
public class UpdateManager {

    private static final String TAG = "UpdateManager";

    private static final String BASE_URL =
            "https://raw.githubusercontent.com/mhgraphics700/Sadda-E-Hussain/main/";

    private static final String[] FILES_TO_SYNC = {
            "index.html",
            "nohay-text.js",
            "nohay-images.js",
            "nohay-kisa.js",
            "mojzaat.js",
            "duas.js"
    };

    // Optional files: a missing remote copy must not stop an update
    private static final String OPTIONAL = "mojzaat.js,duas.js";

    private static final String PREF_NAME = "ota_prefs";
    private static final String PREF_VERSION = "local_version";

    public interface UpdateCallback {
        void onUpToDate();

        void onUpdated();

        void onNoInternetOrError(String reason);
    }

    /** Local "web" folder that the WebView loads files from. */
    @NonNull
    public static File getWebDir(@NonNull Context ctx) {
        File dir = new File(ctx.getFilesDir(), "web");
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return dir;
    }

    public interface InitCallback {
        void onReady();
    }

    /**
     * Same as {@link #ensureInitialFilesExist(Context)} but runs the file-copy work
     * on a background thread, then calls {@code callback.onReady()} on the main
     * thread once done. Use this from onCreate() so the UI doesn't freeze/blank
     * while ~40+ images and fonts are being copied on first launch.
     */
    public static void ensureInitialFilesExistAsync(@NonNull Context ctx, @NonNull InitCallback callback) {
        File webDir = getWebDir(ctx);
        File indexFile = new File(webDir, "index.html");
        if (indexFile.exists()) {
            // Existing installs need newly added local assets (such as admin.html) too.
            File adminFile = new File(webDir, "admin.html");
            if (!adminFile.exists()) {
                try { copyAssetToFile(ctx, "admin.html", adminFile); }
                catch (Exception e) { Log.w(TAG, "Admin page asset not copied: " + e.getMessage()); }
            }
            callback.onReady();
            return;
        }

        new Thread(() -> {
            ensureInitialFilesExist(ctx);
            new Handler(Looper.getMainLooper()).post(callback::onReady);
        }).start();
    }

    /** On first app launch, copy every file from the assets folder into the local "web" folder. */
    public static void ensureInitialFilesExist(@NonNull Context ctx) {
        File webDir = getWebDir(ctx);
        File indexFile = new File(webDir, "index.html");
        if (indexFile.exists()) return; // already copied previously

        try {
            copyAssetFolder(ctx, "", webDir);
            Log.d(TAG, "Initial assets copied to local web dir");
        } catch (Exception e) {
            Log.e(TAG, "Failed copying initial assets: " + e.getMessage());
        }
    }

    /**
     * Recursively copies everything under the given assets path (e.g. "" for the
     * assets root) into the destination folder. This ensures images, fonts, and
     * splash.jpg are available locally, not just the 4 files synced by updates.
     */
    private static void copyAssetFolder(@NonNull Context ctx, @NonNull String assetPath, @NonNull File destDir) throws Exception {
        String[] items = ctx.getAssets().list(assetPath);
        if (items == null || items.length == 0) {
            // It's a file, not a folder
            copyAssetToFile(ctx, assetPath, new File(destDir, new File(assetPath).getName()));
            return;
        }
        if (!destDir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            destDir.mkdirs();
        }
        for (String item : items) {
            String childPath = assetPath.isEmpty() ? item : assetPath + "/" + item;
            String[] childList = ctx.getAssets().list(childPath);
            if (childList != null && childList.length > 0) {
                copyAssetFolder(ctx, childPath, new File(destDir, item));
            } else {
                copyAssetToFile(ctx, childPath, new File(destDir, item));
            }
        }
    }

    private static void copyAssetToFile(@NonNull Context ctx, @NonNull String assetName, @NonNull File outFile) throws Exception {
        try (InputStream in = ctx.getAssets().open(assetName);
             FileOutputStream out = new FileOutputStream(outFile)) {
            byte[] buffer = new byte[4096];
            int len;
            while ((len = in.read(buffer)) != -1) {
                out.write(buffer, 0, len);
            }
        }
    }

    /** Checks for an update in the background and downloads it if one is available. */
    @SuppressWarnings("deprecation")
    public static void checkForUpdate(@NonNull Context ctx, @Nullable UpdateCallback callback) {
        new AsyncTask<Void, Void, Boolean>() {
            String errorReason = null;

            @Override
            protected Boolean doInBackground(Void... voids) {
                try {
                    // 1) Fetch remote version.json
                    String versionJsonStr = fetchUrlAsString(BASE_URL + "version.json?t=" + System.currentTimeMillis());
                    int remoteVersion = new JSONObject(versionJsonStr).getInt("version");

                    // 2) Read locally saved version
                    SharedPreferences prefs =
                            ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
                    int localVersion = prefs.getInt(PREF_VERSION, 0);

                    if (remoteVersion <= localVersion) {
                        return false; // already up to date
                    }

                    // 3) New version found -> download the 4 updatable files into a temp folder first
                    File webDir = getWebDir(ctx);
                    File tempDir = new File(ctx.getFilesDir(), "web_temp");
                    if (tempDir.exists()) deleteRecursive(tempDir);
                    //noinspection ResultOfMethodCallIgnored
                    tempDir.mkdirs();

                    for (String fileName : FILES_TO_SYNC) {
                        try {
                            downloadFile(BASE_URL + fileName + "?v=" + remoteVersion, new File(tempDir, fileName));
                        } catch (Exception ex) {
                            if (!OPTIONAL.contains(fileName)) throw ex;
                        }
                    }

                    // Download pictures that are not on the phone yet
                    downloadMissingImages(tempDir, webDir);

                    // 4) All downloaded successfully -> overwrite just those 4 files in
                    //    the real web dir (images/fonts already there are left untouched)
                    for (String fileName : FILES_TO_SYNC) {
                        File src = new File(tempDir, fileName);
                        File dest = new File(webDir, fileName);
                        if (!src.exists()) continue;
                        if (dest.exists()) {
                            //noinspection ResultOfMethodCallIgnored
                            dest.delete();
                        }
                        //noinspection ResultOfMethodCallIgnored
                        src.renameTo(dest);
                    }
                    deleteRecursive(tempDir);

                    // 5) Save the new version number
                    prefs.edit().putInt(PREF_VERSION, remoteVersion).apply();

                    return true; // updated
                } catch (Exception e) {
                    errorReason = e.getMessage();
                    Log.e(TAG, "Update check failed: " + errorReason);
                    return null; // error / no internet
                }
            }

            @Override
            protected void onPostExecute(Boolean result) {
                if (callback == null) return;
                if (result == null) {
                    callback.onNoInternetOrError(errorReason);
                } else if (result) {
                    callback.onUpdated();
                } else {
                    callback.onUpToDate();
                }
            }
        }.execute();
    }

    private static void downloadMissingImages(File dataDir, File webDir) throws Exception {
        java.util.regex.Pattern p = java.util.regex.Pattern.compile(
                "src\\s*:\\s*\"([A-Za-z0-9_-]+\\.(?:jpg|jpeg|png|webp))\"");
        for (String dataFile : new String[]{"nohay-text.js", "nohay-images.js"}) {
            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    new java.io.FileInputStream(new File(dataDir, dataFile)), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) sb.append(line).append('\n');
            }
            java.util.regex.Matcher m = p.matcher(sb);
            while (m.find()) {
                File image = new File(webDir, m.group(1));
                if (image.exists()) continue;
                File part = new File(dataDir, m.group(1) + ".part");
                downloadFile(BASE_URL + m.group(1), part);
                if (!part.renameTo(image)) throw new Exception("Could not save " + m.group(1));
            }
        }
    }

    @SuppressWarnings("SameParameterValue")
    private static String fetchUrlAsString(String urlStr) throws Exception {
        URL url = new URL(urlStr);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(8000);
        conn.setRequestProperty("Cache-Control", "no-cache");
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
        } finally {
            conn.disconnect();
        }
        return sb.toString();
    }

    @SuppressWarnings("SameParameterValue")
    private static void downloadFile(String urlStr, File outFile) throws Exception {
        URL url = new URL(urlStr);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(15000);
        try (InputStream in = conn.getInputStream();
             FileOutputStream out = new FileOutputStream(outFile)) {
            byte[] buffer = new byte[4096];
            int len;
            while ((len = in.read(buffer)) != -1) {
                out.write(buffer, 0, len);
            }
        } finally {
            conn.disconnect();
        }
    }

    private static void deleteRecursive(File file) {
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) deleteRecursive(child);
            }
        }
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}