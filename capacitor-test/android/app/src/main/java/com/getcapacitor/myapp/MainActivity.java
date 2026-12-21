package com.blobvolley.captest;
import android.os.Bundle;
import android.view.*;
import android.webkit.WebView;
import android.hardware.display.DisplayManager;
import com.getcapacitor.BridgeActivity;
import androidx.activity.OnBackPressedCallback;
public class MainActivity extends BridgeActivity {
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


    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (bridge == null) return;
        web = bridge.getWebView();
        bridge.addWebViewListener(new com.getcapacitor.WebViewListener() {
            @Override public void onPageLoaded(WebView view) { reportDisplay(); }
        });
        displays = getSystemService(DisplayManager.class);
        preferSteadyRefresh();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.getSettings().setTextZoom(100);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { handleBack(); }
        });
        fullScreen();
    }
    @Override public void onResume() {
        super.onResume();
        if (web == null) return;
        displays.registerDisplayListener(displayListener, null);
        reportDisplay();
    }
    @Override public void onPause() {
        if (displays != null) displays.unregisterDisplayListener(displayListener);
        super.onPause();
    }
    private void fullScreen() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && web != null) fullScreen();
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
}