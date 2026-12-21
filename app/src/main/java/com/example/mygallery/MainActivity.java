package com.example.mygallery;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Build;
import android.Manifest;
import android.content.pm.PackageManager;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.GeolocationPermissions;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import java.io.File;

public class MainActivity extends AppCompatActivity {

    private WebView webView;
    private static final int GEO_PERMISSION_REQUEST_CODE = 7402;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;

    @SuppressLint({"SetJavaScriptEnabled", "ObsoleteSdkInt"})
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Removed FLAG_LAYOUT_NO_LIMITS: it was breaking WebView height in landscape mode
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);

        applyImmersive();
        ReminderReceiver.createChannel(this);

        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webView);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setBackgroundColor(Color.parseColor("#030303"));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setGeolocationEnabled(true);
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface public void setFridayKumaylReminder(boolean enabled) {
                getSharedPreferences("reminders", MODE_PRIVATE).edit().putBoolean("friday_kumayl",enabled).apply();
                runOnUiThread(() -> { if(enabled && Build.VERSION.SDK_INT>=33 && ContextCompat.checkSelfPermission(MainActivity.this,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) ActivityCompat.requestPermissions(MainActivity.this,new String[]{Manifest.permission.POST_NOTIFICATIONS},7401); ReminderReceiver.createChannel(MainActivity.this); ReminderScheduler.schedule(MainActivity.this,enabled); });
            }
            @JavascriptInterface public void checkForUpdate() { runOnUiThread(() -> UpdateManager.checkForUpdate(MainActivity.this,new UpdateManager.UpdateCallback(){ public void onUpToDate(){webView.evaluateJavascript("onUpdateResult('uptodate')",null);} public void onUpdated(){webView.evaluateJavascript("onUpdateResult('updated')",null);webView.reload();} public void onNoInternetOrError(String reason){webView.evaluateJavascript("onUpdateResult('error')",null);} })); }
            @JavascriptInterface public void setKeepScreenOn(boolean enabled) { runOnUiThread(() -> { if(enabled)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
            @JavascriptInterface
            public void openUrl(String url) {
                if (url != null && url.startsWith("https://")) {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                }
            }
        }, "Android");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                boolean fineGranted = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                boolean coarseGranted = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                if (fineGranted || coarseGranted) {
                    callback.invoke(origin, true, false);
                    return;
                }
                pendingGeoOrigin = origin;
                pendingGeoCallback = callback;
                ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION},
                        GEO_PERMISSION_REQUEST_CODE
                );
            }
        });
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadsImagesAutomatically(true);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(false);
        // Using LOAD_CACHE_ELSE_NETWORK instead of LOAD_NO_CACHE: avoids reload on rotation
        s.setCacheMode(WebSettings.LOAD_CACHE_ELSE_NETWORK);
        s.setTextZoom(100);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Allow mixed content (needed for any external font/resource loading)
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setScrollBarStyle(View.SCROLLBARS_INSIDE_OVERLAY);
        webView.setScrollbarFadingEnabled(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(@NonNull WebView view, @NonNull WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
                boolean localFile = "file".equals(scheme);
                boolean tanzilReader = "https".equals(scheme) && ("tanzil.net".equals(host) || host.endsWith(".tanzil.net"));
                boolean jawadiTranslation = "https".equals(scheme) && ("quranwow.com".equals(host) || host.endsWith(".quranwow.com"));
                return !(localFile || tanzilReader || jawadiTranslation);
            }

            @Nullable
            @Override
            public WebResourceResponse shouldInterceptRequest(@NonNull WebView view, @NonNull WebResourceRequest request) {
                String url = request.getUrl().toString();
                // Admin panel requires GitHub API access for authenticated content updates.
                // Allow GitHub update APIs, Tanzil and the Jawadi Urdu translation reader; all other network requests remain blocked.
                Uri uri = Uri.parse(url);
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
                boolean trustedGitHub = "https".equalsIgnoreCase(uri.getScheme()) &&
                        ("api.github.com".equals(host) || "raw.githubusercontent.com".equals(host));
                boolean trustedTanzil = "https".equalsIgnoreCase(uri.getScheme()) &&
                        ("tanzil.net".equals(host) || host.endsWith(".tanzil.net"));
                boolean trustedJawadiTranslation = "https".equalsIgnoreCase(uri.getScheme()) &&
                        ("quranwow.com".equals(host) || host.endsWith(".quranwow.com"));
                boolean trustedFontHost = "https".equalsIgnoreCase(uri.getScheme()) &&
                        ("fonts.googleapis.com".equals(host) || "fonts.gstatic.com".equals(host));
                if (!url.startsWith("file://") && !trustedGitHub && !trustedTanzil && !trustedJawadiTranslation && !trustedFontHost) {
                    return new WebResourceResponse("text/plain", "utf-8", null);
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        getOnBackPressedDispatcher().addCallback(this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        if (webView.canGoBack()) webView.goBack();
                        else finish();
                    }
                });

        // ===== OTA UPDATE SETUP =====
        // Copy assets to local "web" folder in the background (only happens on first
        // launch), then load the WebView once files are ready - this avoids freezing
        // or blanking the UI while ~40+ images/fonts are being copied.
        UpdateManager.ensureInitialFilesExistAsync(this, () -> {
            // Avoid reloading if the activity is being recreated with saved state
            if (savedInstanceState == null) {
                File webDir = UpdateManager.getWebDir(this);
                webView.loadUrl("file://" + webDir.getAbsolutePath() + "/index.html");
            } else {
                webView.restoreState(savedInstanceState);
            }

            // Check GitHub for updates in the background (silent, only if internet is available)
            UpdateManager.checkForUpdate(this, new UpdateManager.UpdateCallback() {
                @Override
                public void onUpToDate() {
                    // Already on latest version, nothing to do
                }

                @Override
                public void onUpdated() {
                    // New version downloaded - show it right away
                    if (!isFinishing() && !isDestroyed()) webView.reload();
                }

                @Override
                public void onNoInternetOrError(String reason) {
                    // No internet or an error occurred - app continues with the current files
                }
            });
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == GEO_PERMISSION_REQUEST_CODE && pendingGeoCallback != null) {
            boolean granted = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
        }
    }

    // Save WebView state across configuration changes
    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    // Prevent activity recreation on orientation change; just notify the WebView
    @Override
    public void onConfigurationChanged(@NonNull Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // The WebView adjusts itself automatically; just reapply immersive mode
        applyImmersive();
    }

    private void applyImmersive() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersive();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
        }
        applyImmersive();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.onPause();
            webView.pauseTimers();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
    }
}