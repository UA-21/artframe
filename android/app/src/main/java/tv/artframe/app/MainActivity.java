package tv.artframe.app;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Full-screen wrapper around the ArtFrame TV page.
 * All slideshow logic lives on the server; this only keeps the page full-screen and the screen awake.
 */
public class MainActivity extends Activity {
    private static final long RETRY_MS = 10_000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView web;
    private String frameUrl;
    private String frameHost;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        frameUrl = getString(R.string.frame_url);
        frameHost = Uri.parse(frameUrl).getHost();

        // Keeps the display on and the Android screen saver away while the frame is in front.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // remembers the TV's pairing
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Stay on the ArtFrame site.
                String host = request.getUrl().getHost();
                return host == null || !host.equals(frameHost);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                // Only a failure to load the page itself (for example no network yet after boot).
                if (request.isForMainFrame()) showOfflineAndRetry();
            }
        });

        setContentView(web);
        hideSystemBars();
        web.loadUrl(frameUrl);
    }

    private void showOfflineAndRetry() {
        String html = "<body style='margin:0;background:#000;color:#8a857a;font:5vh Georgia,serif;"
                + "display:flex;align-items:center;justify-content:center;height:100vh;text-align:center'>"
                + "ArtFrame<br>Waiting for the network…</body>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
        handler.removeCallbacksAndMessages(null);
        handler.postDelayed(() -> web.loadUrl(frameUrl), RETRY_MS);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        web.destroy();
        super.onDestroy();
    }
}
