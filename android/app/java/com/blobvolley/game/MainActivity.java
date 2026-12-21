package com.blobvolley.game;

import android.app.Activity;
import android.hardware.display.DisplayManager;
import android.view.Display;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** The whole game is the web build, kept inside the app (assets/www) and shown full screen. */
public class MainActivity extends Activity {
    // Not a real site: every address on it is answered from the app's own files below.
    private static final String HOST = "blobvolley.app.local";
    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        String[][] t = {
            {"html", "text/html"}, {"js", "text/javascript"}, {"css", "text/css"}, {"json", "application/json"},
            {"webmanifest", "application/manifest+json"}, {"glb", "model/gltf-binary"}, {"svg", "image/svg+xml"},
            {"png", "image/png"}, {"jpg", "image/jpeg"}, {"jpeg", "image/jpeg"}, {"webp", "image/webp"},
            {"woff2", "font/woff2"}, {"mp3", "audio/mpeg"}, {"ogg", "audio/ogg"}, {"wasm", "application/wasm"},
        };
        for (String[] x : t) TYPES.put(x[0], x[1]);
    }

    private WebView web;
    private DisplayManager displays;
    private final DisplayManager.DisplayListener displayListener = new DisplayManager.DisplayListener() {
        public void onDisplayAdded(int id) {}
        public void onDisplayRemoved(int id) {}
        public void onDisplayChanged(int id) { reportDisplay(); }
    };

    private void preferSteadyRefresh() {
        Display display = getWindowManager().getDefaultDisplay();
        for (float hz : display.getSupportedRefreshRates()) {
            if (Math.abs(hz - 60f) > 0.5f) continue;
            WindowManager.LayoutParams params = getWindow().getAttributes();
            params.preferredRefreshRate = hz;
            getWindow().setAttributes(params);
            break;
        }
    }

    private void reportDisplay() {
        Display display = web.getDisplay();
        if (display == null) return;
        web.evaluateJavascript("window.blobDisplayHz=" + Math.round(display.getRefreshRate())
            + ";window.blobHardware=" + web.isHardwareAccelerated() + ";", null);
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        displays = getSystemService(DisplayManager.class);
        preferSteadyRefresh();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xff1c5aa8);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);               // the save
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);                         // the phone's font size must not break the layout
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) { reportDisplay(); }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return HOST.equals(r.getUrl().getHost()) ? own(r.getUrl()) : null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost()); // the game never leaves its own page
            }
        });
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        fullScreen();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse own(Uri url) {
        String path = url.getPath();
        if (path == null || path.equals("/")) path = "/index.html";
        String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1).toLowerCase());
        if (type == null) type = "application/octet-stream";
        try {
            boolean text = type.startsWith("text/") || type.endsWith("json") || type.endsWith("xml");
            return new WebResourceResponse(type, text ? "utf-8" : null, getAssets().open("www" + path));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private void fullScreen() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullScreen();
    }

    @Override
    protected void onPause() {
        displays.unregisterDisplayListener(displayListener);
        super.onPause();
        web.onPause();       // no sound and no battery use in the background
        web.pauseTimers();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.resumeTimers();
        web.onResume();
        displays.registerDisplayListener(displayListener, null);
        reportDisplay();
    }

    private void handleBack() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript(
            "(function(){" +
            "if(document.querySelector('.panel-wrap,.ce,.hu,#cut,#vs')){" +
            "  window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));" +
            "  return 'modal';" +
            "}" +
            "const tray=document.querySelector('#menu .pick-screen:not(.hidden).tray');" +
            "if(tray){tray.classList.remove('tray');return 'tray';}" +
            "const pb=document.querySelector('#menu .pick-screen:not(.hidden) .back');" +
            "if(pb){pb.click();return 'pick';}" +
            "const gb=document.querySelector('#menu .modes-screen:not(.hidden) .group-page:not([hidden]) .group-back');" +
            "if(gb){gb.click();return 'group';}" +
            "const menu=document.getElementById('menu');" +
            "if(menu&&menu.classList.contains('hidden')){" +
            "  window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));" +
            "  return 'match';" +
            "}" +
            "return 'idle';" +
            "})()",
            res -> { if (res == null || "null".equals(res) || "\"idle\"".equals(res)) moveTaskToBack(true); }
        );
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
