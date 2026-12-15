package com.steelgear.rogue;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class MainActivity extends Activity {
    private WebView webView;
    private static final String PREFS_NAME = "sgr_android_iap_prefs";
    private static final String KEY_ENTITLEMENTS = "entitlements";

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyImmersiveLandscape();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(13, 18, 25));
        setContentView(webView);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(true);
        ws.setCacheMode(WebSettings.LOAD_NO_CACHE);

        webView.addJavascriptInterface(new AndroidBillingBridge(this), "AndroidBilling");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null || !"appassets.steelgear.local".equalsIgnoreCase(uri.getHost())) {
                    return super.shouldInterceptRequest(view, request);
                }
                String path = uri.getPath();
                if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
                while (path.startsWith("/")) path = path.substring(1);

                if (path.startsWith("api/") || "api".equals(path)) {
                    byte[] offline = "{\"ok\":false,\"offline\":true}".getBytes(StandardCharsets.UTF_8);
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Access-Control-Allow-Origin", "*");
                    headers.put("Cache-Control", "no-store");
                    return new WebResourceResponse("application/json", "UTF-8", 200, "OK", headers, new ByteArrayInputStream(offline));
                }

                InputStream stream = openBundledAsset("web_bundle/" + path);
                String chosenPath = path;
                if (stream == null && !path.startsWith("public/")) {
                    stream = openBundledAsset("web_bundle/public/" + path);
                    chosenPath = "public/" + path;
                }
                if (stream == null) {
                    byte[] nf = "Not Found".getBytes(StandardCharsets.UTF_8);
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(nf));
                }
                String mime = guessMime(chosenPath);
                Map<String, String> headers = new HashMap<>();
                headers.put("Access-Control-Allow-Origin", "*");
                headers.put("Cache-Control", "no-cache");
                return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream);
            }
        });

        webView.loadUrl("https://appassets.steelgear.local/index.html");
    }

    private InputStream openBundledAsset(String assetPath) {
        try { return getAssets().open(assetPath); } catch (Exception e) { return null; }
    }

    private String guessMime(String path) {
        String low = path.toLowerCase(Locale.ROOT);
        if (low.endsWith(".html")) return "text/html";
        if (low.endsWith(".js") || low.endsWith(".mjs")) return "application/javascript";
        if (low.endsWith(".css")) return "text/css";
        if (low.endsWith(".json") || low.endsWith(".webmanifest")) return "application/json";
        if (low.endsWith(".svg")) return "image/svg+xml";
        if (low.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    private void applyImmersiveLandscape() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveLandscape();
    }

    private void sendJsIapResult(JSONObject obj) {
        final String js = "window.__SGR_NATIVE_IAP_RESOLVE && window.__SGR_NATIVE_IAP_RESOLVE(" + obj.toString() + ");";
        runOnUiThread(() -> webView.evaluateJavaScript(js, null));
    }

    public final class AndroidBillingBridge {
        private final Context ctx;
        AndroidBillingBridge(Context ctx) { this.ctx = ctx; }

        @JavascriptInterface
        public void purchase(String jsonMsg) {
            runOnUiThread(() -> {
                try {
                    JSONObject req = new JSONObject(jsonMsg);
                    String reqId = req.optString("requestId", "");
                    String sku = req.optString("sku", "");
                    String productId = req.optString("productId", sku);
                    String title = req.optString("title", productId);
                    int priceWon = req.optInt("priceWon", 0);
                    String wonStr = NumberFormat.getNumberInstance(Locale.KOREA).format(priceWon);

                    new AlertDialog.Builder(MainActivity.this)
                        .setTitle("Google Play 실기기 테스트 결제")
                        .setMessage("상품: " + title + "\nSKU: " + sku + "\n결제 금액: ₩" + wonStr + " (VAT 포함)\n\n실기기 샌드박스 결제를 승인하시겠습니까?")
                        .setCancelable(false)
                        .setNegativeButton("취소", (d, w) -> {
                            try {
                                JSONObject out = new JSONObject();
                                out.put("requestId", reqId);
                                out.put("ok", false);
                                out.put("cancelled", true);
                                sendJsIapResult(out);
                            } catch (Exception ignored) {}
                        })
                        .setPositiveButton("결제 승인", (d, w) -> {
                            try {
                                SharedPreferences sp = ctx.getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                                Set<String> cur = new HashSet<>(sp.getStringSet(KEY_ENTITLEMENTS, new HashSet<>()));
                                cur.add(productId);
                                sp.edit().putStringSet(KEY_ENTITLEMENTS, cur).apply();

                                Vibrator vib = (Vibrator) ctx.getSystemService(VIBRATOR_SERVICE);
                                if (vib != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    vib.vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE));
                                }

                                String txId = "gp_sbx_" + System.currentTimeMillis();
                                JSONObject out = new JSONObject();
                                out.put("requestId", reqId);
                                out.put("ok", true);
                                out.put("txId", txId);
                                out.put("receiptToken", "android_play_sandbox_" + sku + "_" + txId);
                                out.put("platform", "google_play_sandbox");
                                sendJsIapResult(out);
                            } catch (Exception ignored) {}
                        })
                        .show();
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void restore(String jsonMsg) {
            try {
                JSONObject req = new JSONObject(jsonMsg);
                String reqId = req.optString("requestId", "");
                SharedPreferences sp = ctx.getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                Set<String> cur = sp.getStringSet(KEY_ENTITLEMENTS, new HashSet<>());
                JSONArray arr = new JSONArray();
                for (String id : cur) arr.put(id);
                JSONObject out = new JSONObject();
                out.put("requestId", reqId);
                out.put("ok", true);
                out.put("purchasedProductIds", arr);
                sendJsIapResult(out);
            } catch (Exception ignored) {}
        }
    }
}
