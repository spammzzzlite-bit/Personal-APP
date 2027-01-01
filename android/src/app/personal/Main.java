package app.personal;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * The app on the phone: a window with nothing around it that shows your own online copy, and only that. What a web page
 * can't do by itself it does for it: the steps Android counts, what other apps share, and the camera.
 */
public class Main extends Activity {
  private static final int FILE = 1, CAMERA_FOR_FILE = 2, CAMERA_FOR_PAGE = 3, STEPS = 4;
  private SharedPreferences kept;
  private FrameLayout around;
  private WebView web;
  /** Where your online copy is, like "https://personal-app.you.workers.dev". */
  private String at;
  private boolean there;
  /** What the phone opened this for, until the page is there to hear it. */
  private String wanted;
  private ValueCallback<Uri[]> file;
  private PermissionRequest sees;

  @Override protected void onCreate(Bundle was) {
    super.onCreate(was);
    kept = getSharedPreferences("kept", MODE_PRIVATE);
    at = kept.getString("at", null);
    around = new FrameLayout(this);
    setContentView(around);
    // The page lies between the bars of the phone and over its keyboard.
    around.setOnApplyWindowInsetsListener((v, is) -> {
      Insets room = is.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
      v.setPadding(room.left, room.top, room.right, room.bottom);
      return WindowInsets.CONSUMED;
    });
    ground(kept.getString("ground", "#e3e8ea"));
    String code = hear(getIntent());
    if (at == null) { welcome(); return; }
    show(code);
  }
  @Override protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    String before = at;
    String code = hear(intent);
    if (at == null) return;
    if (web == null || code != null || !at.equals(before)) show(code);
    else tell();
  }

  /** Takes in what it was opened with. Gives back a code to come in with, if there was one. */
  private String hear(Intent intent) {
    Uri link = intent.getData();
    if (Intent.ACTION_SEND.equals(intent.getAction())) {
      Uri.Builder it = new Uri.Builder().path("/");
      String title = intent.getStringExtra(Intent.EXTRA_SUBJECT), text = intent.getStringExtra(Intent.EXTRA_TEXT);
      if (text == null) return null;
      if (title != null && !text.contains(title)) it.appendQueryParameter("title", title);
      wanted = it.appendQueryParameter("text", text).build().toString();
    } else if (link != null && "personalapp".equals(link.getScheme())) {
      if ("do".equals(link.getHost())) wanted = "/?do=" + Uri.encode(link.getLastPathSegment());
      else if ("open".equals(link.getHost())) {
        String to = link.getQueryParameter("at"), code = link.getQueryParameter("join");
        if (to == null || !Pattern.matches("https://[a-z0-9.-]+\\.workers\\.dev|http://localhost:\\d+", to)) return null;
        String in = code != null && Pattern.matches("[0-9a-f]{32}", code) ? code : null;
        if (at != null && !at.equals(to)) { elsewhere(to, in); return null; }
        at = to;
        kept.edit().putString("at", to).apply();
        return in;
      }
    }
    return null;
  }

  /** A link of a stranger could lead to a copy that only looks like yours, so another one than it has is only taken on your word. */
  private void elsewhere(String to, String code) {
    new AlertDialog.Builder(this).setTitle("Another online copy?").setMessage("This link leads to " + Uri.parse(to).getHost() + ", and your app is at " + Uri.parse(at).getHost() + ". Only go on if you just put it somewhere else yourself.")
        .setNegativeButton("Stay", null).setPositiveButton("Go there", (d, which) -> {
          at = to;
          kept.edit().putString("at", to).apply();
          show(code);
        }).show();
  }

  /** Before it knows where to go. */
  private void welcome() {
    TextView says = new TextView(this);
    says.setText("Open your laptop’s app, press Backups, then Add a phone.\n\nPoint this phone’s camera at the code there, and tap “Open it in the app”.");
    says.setTextSize(20);
    says.setTextColor(Color.parseColor("#14171a"));
    says.setGravity(Gravity.CENTER_VERTICAL);
    int edge = (int) (28 * getResources().getDisplayMetrics().density);
    says.setPadding(edge, edge, edge, edge);
    around.removeAllViews();
    around.addView(says);
  }

  private void show(String code) {
    if (web == null) {
      web = new WebView(this);
      web.setBackgroundColor(Color.TRANSPARENT);
      WebSettings is = web.getSettings();
      is.setJavaScriptEnabled(true);
      is.setDomStorageEnabled(true);
      is.setAllowFileAccess(false);
      is.setAllowContentAccess(false);
      is.setTextZoom(100);
      is.setUserAgentString(is.getUserAgentString() + " PersonalApp/1");
      web.addJavascriptInterface(new Phone(), "Phone");
      web.setWebViewClient(new Pages());
      web.setWebChromeClient(new Asks());
      web.setDownloadListener((url, agent, how, type, size) -> {
        if (!ours(Uri.parse(url))) return;
        String name = URLUtil.guessFileName(url, how, type);
        getSystemService(DownloadManager.class).enqueue(new DownloadManager.Request(Uri.parse(url)).addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url)).setTitle(name).setMimeType(type)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED).setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name));
      });
    }
    around.removeAllViews();
    around.addView(web);
    there = false;
    web.loadUrl(at + "/" + (code != null ? "#join=" + code : ""));
  }
  private boolean ours(Uri to) {
    return at != null && to.toString().startsWith(at + "/");
  }
  private void run(String script) {
    if (web != null) web.evaluateJavascript(script, null);
  }
  /** Says to the page what it was opened for. */
  private void tell() {
    if (!there || wanted == null) return;
    run("history.replaceState(history.state,''," + JSONObject.quote(wanted) + "+location.hash);dispatchEvent(new Event('arrived'))");
    wanted = null;
  }

  private class Pages extends WebViewClient {
    @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) { there = false; }
    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest to) {
      Uri url = to.getUrl();
      if (ours(url)) return false;
      // Everything else opens where it belongs.
      if (to.isForMainFrame() && Pattern.matches("https?", String.valueOf(url.getScheme()))) try { startActivity(new Intent(Intent.ACTION_VIEW, url)); } catch (ActivityNotFoundException e) { /* nothing opens it */ }
      return true;
    }
  }

  private class Asks extends WebChromeClient {
    @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> back, FileChooserParams how) {
      if (file != null) file.onReceiveValue(null);
      file = back;
      if (how.isCaptureEnabled()) {
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) photo();
        else requestPermissions(new String[] {Manifest.permission.CAMERA}, CAMERA_FOR_FILE);
        return true;
      }
      try { startActivityForResult(how.createIntent(), FILE); } catch (ActivityNotFoundException e) { give(null); }
      return true;
    }
    @Override public void onPermissionRequest(PermissionRequest what) {
      if (!ours(Uri.parse(what.getOrigin() + "/"))) { what.deny(); return; }
      for (String one : what.getResources()) if (!PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(one)) { what.deny(); return; }
      sees = what;
      if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) what.grant(what.getResources());
      else requestPermissions(new String[] {Manifest.permission.CAMERA}, CAMERA_FOR_PAGE);
    }
    @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage said) {
      android.util.Log.i("PersonalApp", said.message() + " " + said.sourceId() + ":" + said.lineNumber());
      return true;
    }
  }

  private void photo() {
    Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, Shot.AT).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
    camera.setClipData(android.content.ClipData.newRawUri("", Shot.AT));
    try { startActivityForResult(camera, CAMERA_FOR_FILE); } catch (ActivityNotFoundException e) { give(null); }
  }
  private void give(Uri[] what) {
    if (file != null) file.onReceiveValue(what);
    file = null;
  }
  @Override protected void onActivityResult(int what, int how, Intent data) {
    super.onActivityResult(what, how, data);
    if (what == FILE) give(WebChromeClient.FileChooserParams.parseResult(how, data));
    if (what == CAMERA_FOR_FILE) give(how == RESULT_OK ? new Uri[] {Shot.AT} : null);
  }
  @Override public void onRequestPermissionsResult(int what, String[] which, int[] how) {
    super.onRequestPermissionsResult(what, which, how);
    boolean yes = how.length > 0 && how[0] == PackageManager.PERMISSION_GRANTED;
    if (what == CAMERA_FOR_FILE) { if (yes) photo(); else give(null); }
    if (what == CAMERA_FOR_PAGE && sees != null) { if (yes) sees.grant(sees.getResources()); else sees.deny(); sees = null; }
    if (what == STEPS) { run("dispatchEvent(new CustomEvent('maycount',{detail:" + yes + "}))"); if (yes) count(); }
  }

  private void count() {
    if (checkSelfPermission(Counted.MAY) != PackageManager.PERMISSION_GRANTED) return;
    Counted.days(this, 14, (days) -> run("dispatchEvent(new CustomEvent('counted',{detail:" + days + "}))"));
  }

  /** What the page may ask of the phone. Only your own pages are ever in here. */
  private class Phone {
    /** The page is there and listens. */
    @JavascriptInterface public void ready() {
      runOnUiThread(() -> { there = true; tell(); count(); });
    }
    @JavascriptInterface public boolean mayCount() {
      return checkSelfPermission(Counted.MAY) == PackageManager.PERMISSION_GRANTED;
    }
    @JavascriptInterface public void askToCount() {
      runOnUiThread(() -> requestPermissions(new String[] {Counted.MAY}, STEPS));
    }
    @JavascriptInterface public void count() {
      runOnUiThread(Main.this::count);
    }
    /** The bars of the phone take the ground of the page. */
    @JavascriptInterface public void ground(String colour) {
      runOnUiThread(() -> { kept.edit().putString("ground", colour).apply(); Main.this.ground(colour); });
    }
  }
  private void ground(String colour) {
    int is;
    try { is = Color.parseColor(colour); } catch (IllegalArgumentException e) { return; }
    getWindow().getDecorView().setBackgroundColor(is);
    around.setBackgroundColor(is);
    int bars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
    WindowInsetsController says = getWindow().getInsetsController();
    if (says != null) says.setSystemBarsAppearance(Color.luminance(is) > 0.4 ? bars : 0, bars);
  }

  @Override protected void onResume() {
    super.onResume();
    if (web != null) { web.onResume(); if (there) count(); }
  }
  @Override protected void onPause() {
    if (web != null) web.onPause();
    CookieManager.getInstance().flush();
    super.onPause();
  }
  @Override public void onBackPressed() {
    if (web != null && web.canGoBack()) web.goBack();
    else moveTaskToBack(true);
  }
}
