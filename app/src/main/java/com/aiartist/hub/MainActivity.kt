package com.aiartist.hub

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

/** A WebView that keeps telling the page it is visible, so music keeps playing when Hub is in the background. */
class BgWebView(ctx: android.content.Context) : WebView(ctx) {
    override fun onWindowVisibilityChanged(visibility: Int) {
        if (visibility != View.GONE) super.onWindowVisibilityChanged(View.VISIBLE)
    }
}

class MainActivity : Activity() {

    lateinit var web: WebView
    val main = Handler(Looper.getMainLooper())
    val pool = Executors.newFixedThreadPool(4)
    private lateinit var bridge: Bridge
    private lateinit var root: FrameLayout

    private var pickId: String? = null
    private var pickPurpose = ""
    private var cameraFile: File? = null
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setBackgroundDrawable(ColorDrawable(Color.parseColor("#0F0E0D")))
        root = FrameLayout(this)
        web = BgWebView(this)
        current = this
        web.setBackgroundColor(Color.parseColor("#0F0E0D"))
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)
        goImmersive()

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/icon/", IconHandler(this))
            .addPathHandler("/files/", FilesHandler(this))
            .build()

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
        }
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val host = request.url.host ?: ""
                if (host == "appassets.androidplatform.net") return false
                if (request.isForMainFrame) {
                    // Links that try to leave the hub open in the game/browser screen instead.
                    GameActivity.open(this@MainActivity, request.url.toString(), "sensor")
                    return true
                }
                return false
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                if (customView != null) { callback.onCustomViewHidden(); return }
                customView = view
                customCallback = callback
                root.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                goImmersive()
            }

            override fun onHideCustomView() = hideCustomView()
        }

        bridge = Bridge(this)
        web.addJavascriptInterface(bridge, "HubNative")
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
    }

    fun hideCustomView() {
        val v = customView ?: return
        root.removeView(v)
        customView = null
        customCallback?.onCustomViewHidden()
        customCallback = null
        goImmersive()
    }

    @Suppress("DEPRECATION")
    fun goImmersive() {
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_FULLSCREEN)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) goImmersive()
    }

    override fun onResume() {
        super.onResume()
        goImmersive()
        js("window.hubResume && window.hubResume()")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        // Home button pressed while the hub is already open: go back to the Home page.
        if (intent.hasCategory(Intent.CATEGORY_HOME)) js("window.hubHome && window.hubHome()")
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (customView != null) { hideCustomView(); return }
        js("window.hubBack && window.hubBack()")
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        // Game controller buttons: A acts like Enter, B like Back. The D-pad arrives as arrow keys.
        when (event.keyCode) {
            KeyEvent.KEYCODE_BUTTON_A -> {
                web.dispatchKeyEvent(KeyEvent(event.action, KeyEvent.KEYCODE_ENTER))
                return true
            }
            KeyEvent.KEYCODE_BUTTON_B -> {
                if (event.action == KeyEvent.ACTION_UP) {
                    @Suppress("DEPRECATION") onBackPressed()
                }
                return true
            }
        }
        return super.dispatchKeyEvent(event)
    }

    fun js(code: String) {
        main.post { if (this::web.isInitialized) web.evaluateJavascript(code, null) }
    }

    fun callback(id: String, json: String) {
        js("window.__hubCb(${JSONObject.quote(id)}, ${JSONObject.quote(json)})")
    }

    fun keepAwake(on: Boolean) {
        main.post {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    // ---- photo picking (fridge photos and own background) ----
    fun pick(id: String, purpose: String, camera: Boolean) {
        main.post {
            pickId = id
            pickPurpose = purpose
            try {
                if (camera) {
                    val dir = File(cacheDir, "camera").apply { mkdirs() }
                    val f = File(dir, "shot.jpg")
                    if (f.exists()) f.delete()
                    cameraFile = f
                    val uri = FileProvider.getUriForFile(this, "$packageName.files", f)
                    val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                    i.putExtra(MediaStore.EXTRA_OUTPUT, uri)
                    i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    @Suppress("DEPRECATION") startActivityForResult(i, REQ_CAMERA)
                } else {
                    cameraFile = null
                    val i = Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE)
                    @Suppress("DEPRECATION") startActivityForResult(Intent.createChooser(i, "Choose a photo"), REQ_GALLERY)
                }
            } catch (e: Exception) {
                finishPick(JSONObject().put("error", e.message ?: "Could not open the camera").toString())
            }
        }
    }

    private fun finishPick(json: String) {
        val id = pickId ?: return
        pickId = null
        callback(id, json)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_CAMERA && requestCode != REQ_GALLERY) return
        if (resultCode != RESULT_OK) { finishPick(JSONObject().put("cancelled", true).toString()); return }
        val source: Uri? = if (requestCode == REQ_CAMERA) cameraFile?.let { Uri.fromFile(it) } else data?.data
        if (source == null) { finishPick(JSONObject().put("error", "No photo was returned").toString()); return }
        val purpose = pickPurpose
        pool.execute {
            val out = try {
                Photos.handle(this, source, purpose)
            } catch (e: Exception) {
                JSONObject().put("error", e.message ?: "Could not read the photo").toString()
            }
            finishPick(out)
        }
    }

    override fun onDestroy() {
        if (current === this) current = null
        try { stopService(Intent(this, MusicService::class.java)) } catch (_: Exception) {}
        super.onDestroy()
    }

    companion object {
        @Volatile var current: MainActivity? = null
        const val REQ_CAMERA = 41
        const val REQ_GALLERY = 42
    }
}
