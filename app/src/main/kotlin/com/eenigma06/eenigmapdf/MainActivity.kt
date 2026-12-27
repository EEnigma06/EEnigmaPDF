package com.eenigma06.eenigmapdf

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.util.Base64
import android.util.Log
import android.view.View
import android.view.animation.DecelerateInterpolator
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import java.io.File

class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "EEnigmaPDF"
        private const val START_URL = "https://appassets.androidplatform.net/assets/www/index.html"
        private const val ASSET_ORIGIN = "https://appassets.androidplatform.net"
    }

    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    @Volatile private var isPageReady = false
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSave: Pair<String, String>? = null
    private val saveQueue: ArrayDeque<Pair<String, String>> = ArrayDeque()

    private val filePickerLauncher: ActivityResultLauncher<Intent> =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
            val cb = fileChooserCallback; fileChooserCallback = null
            cb ?: return@registerForActivityResult
            val uris = if (r.resultCode == Activity.RESULT_OK) {
                val d = r.data
                when {
                    d?.clipData != null -> Array(d.clipData!!.itemCount) { i -> d.clipData!!.getItemAt(i).uri }
                    d?.data != null     -> arrayOf(d.data!!)
                    else                -> null
                }
            } else null
            cb.onReceiveValue(uris)
        }

    private val saveLauncher: ActivityResultLauncher<Intent> =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
            val job = pendingSave; pendingSave = null
            if (r.resultCode == Activity.RESULT_OK && job != null) {
                r.data?.data?.let { uri ->
                    runCatching {
                        contentResolver.openOutputStream(uri, "wt")?.use {
                            it.write(Base64.decode(job.first, Base64.DEFAULT))
                        }
                        val shown = displayName(uri) ?: job.second
                        Log.d(TAG, "PDF guardado → $uri")
                        toast("Guardado: $shown")
                    }.onFailure { toast("Error al guardar: ${it.message}") }
                }
            } else {
                toast("Guardado cancelado")
            }
            processNextQueuedSave()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        splashScreen.setKeepOnScreenCondition { !isPageReady }
        splashScreen.setOnExitAnimationListener { splashView ->
            splashView.view.animate()
                .alpha(0f)
                .scaleX(1.04f)
                .scaleY(1.04f)
                .setDuration(220L)
                .setInterpolator(DecelerateInterpolator())
                .withEndAction { splashView.remove() }
                .start()
        }
        super.onCreate(savedInstanceState)
        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0D0F14"))
        }
        setContentView(webView)
        setupWebView()
        setupBackPressedHandler()
        loadStart()
        webView.postDelayed({ isPageReady = true }, 1500L)
    }

    private fun setupBackPressedHandler() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){return window.__EENIGMA_HANDLE_BACK__ ? !!window.__EENIGMA_HANDLE_BACK__() : false;})()"
                ) { result ->
                    if (result == "true") return@evaluateJavascript
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            }
        })
    }

    private fun loadStart() {
        val ok = runCatching { assets.list("www")?.contains("index.html") == true }.getOrDefault(false)
        if (ok) {
            webView.loadUrl(START_URL)
        } else {
            Log.e(TAG, "No se encontró assets/www/index.html")
            webView.loadData(diagnosticPage(), "text/html", "UTF-8")
        }
    }

    private fun diagnosticPage(): String {
        val files = runCatching {
            assets.list("www")?.joinToString(", ") ?: "(la carpeta www no existe)"
        }.getOrDefault("(error al leer assets)")
        return """
            <html><body style="background:#111;color:#00e07a;font-family:monospace;padding:24px">
            <h2>EEnigmaPDF · Página de Diagnóstico</h2>
            <p>No se halló <b>assets/www/index.html</b>.</p>
            <p>Contenido actual de assets/www/: <b>$files</b></p>
            <p>Copie su <b>EEnigmaPDF.html</b> renombrado como <b>index.html</b> dentro de
               <b>app/src/main/assets/www/</b> y reconstruya la aplicación.</p>
            <p>Colofón: ${BuildConfig.AUTHOR} «${BuildConfig.ALIAS}» · sello ${BuildConfig.COLOFON_SEAL}</p>
            </body></html>
        """.trimIndent()
    }

    private fun displayName(uri: Uri): String? = runCatching {
        contentResolver.query(uri, null, null, null, null)?.use { c ->
            val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0 && c.moveToFirst()) c.getString(idx) else null
        }
    }.getOrNull()

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    private fun setupWebView() {
        assetLoader = WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        with(webView) {
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = true

                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false

                useWideViewPort = true
                loadWithOverviewMode = true
                cacheMode = WebSettings.LOAD_DEFAULT
            }

            overScrollMode = View.OVER_SCROLL_NEVER
            WebView.setWebContentsDebuggingEnabled(true)

            // ══ PARCHE DEL TOOLTIP NATIVO ══
            setOnLongClickListener { true }

            // ══ GUARDIÁN OFFLINE (document-start) ══
            runCatching {
                val guard = assets.open("native/offline_guard.js").bufferedReader().readText()
                WebViewCompat.addDocumentStartJavaScript(this, guard, setOf(ASSET_ORIGIN))
                Log.d(TAG, "Guardián offline inyectado (document-start)")
            }.onFailure { Log.e(TAG, "No se pudo inyectar el guardián: ${it.message}") }

            webViewClient = object : WebViewClient() {

                // ══ MAYORDOMO DE ASSETS ══
                override fun shouldInterceptRequest(v: WebView?, req: WebResourceRequest): WebResourceResponse? {
                    val url = req.url.toString()

                    if (!url.startsWith(ASSET_ORIGIN + "/")) {
                        Log.d(TAG, "Petición externa: $url")
                    }

                    val localAsset = when {
                        url.contains("pdf.worker") -> "www/lib/pdfjs/pdf.worker.min.js"
                        url.contains("pdf-lib")    -> "www/lib/pdf-lib/pdf-lib.min.js"
                        url.contains("jspdf")      -> "www/lib/jspdf/jspdf.umd.min.js"
                        url.contains("pdf.min") || url.contains("pdfjs") -> "www/lib/pdfjs/pdf.min.js"
                        else -> null
                    }

                    if (localAsset != null) {
                        val resp = runCatching {
                            WebResourceResponse("application/javascript", "UTF-8", assets.open(localAsset))
                        }.getOrNull()
                        if (resp != null) {
                            Log.d(TAG, "Mayordomo: servido local → $localAsset")
                            return resp
                        }
                        Log.w(TAG, "Mayordomo: estantería vacía → $localAsset")
                    }

                    return assetLoader.shouldInterceptRequest(req.url)
                }

                override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
                    val url = req.url.toString()
                    return when {
                        url.startsWith(ASSET_ORIGIN + "/") -> false
                        url.startsWith("https://") || url.startsWith("http://") -> {
                            runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                            true
                        }
                        else -> true
                    }
                }

                override fun onPageFinished(v: WebView?, url: String?) {
                    super.onPageFinished(v, url)
                    if (url?.startsWith(ASSET_ORIGIN + "/") == true) {
                        runCatching {
                            // ══ CADENA DE INYECCIÓN DE CAPAS (7 archivos) ══
                            val bridge = assets.open("native/eenigma_bridge.js").bufferedReader().readText()
                            v?.evaluateJavascript(bridge, null)

                            val zoomOpt = assets.open("native/zoom_optimizer.js").bufferedReader().readText()
                            v?.evaluateJavascript(zoomOpt, null)

                            val zoomEnh = assets.open("native/zoom_enhancer.js").bufferedReader().readText()
                            v?.evaluateJavascript(zoomEnh, null)

                            val donation = assets.open("native/donation_enhancer.js").bufferedReader().readText()
                            v?.evaluateJavascript(donation, null)

                            val tooltipFix = assets.open("native/tooltip_fix.js").bufferedReader().readText()
                            v?.evaluateJavascript(tooltipFix, null)

                            val safeArea = assets.open("native/safe_area.js").bufferedReader().readText()
                            v?.evaluateJavascript(safeArea, null)

                            Log.d(TAG, "Inyección de capas nativas completada (7 archivos)")
                        }
                    }
                    v?.postDelayed({ isPageReady = true }, 60L) ?: run { isPageReady = true }
                }

                override fun onReceivedError(v: WebView?, req: WebResourceRequest?, err: WebResourceError?) {
                    super.onReceivedError(v, req, err)
                    Log.e(TAG, "WebView error: ${err?.description} en ${req?.url}")
                    if (req?.isForMainFrame == true) isPageReady = true
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(msg: ConsoleMessage?): Boolean {
                    msg?.let { Log.d(TAG, "[JS] ${it.message()} (línea ${it.lineNumber()})") }
                    return true
                }

                override fun onShowFileChooser(
                    v: WebView?, cb: ValueCallback<Array<Uri>>?, params: FileChooserParams?
                ): Boolean {
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = cb
                    val mime = params?.acceptTypes?.firstOrNull { it.isNotBlank() } ?: "*/*"
                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = mime
                        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf(mime))
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                            params?.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE)
                    }
                    return runCatching { filePickerLauncher.launch(intent); true }
                        .getOrElse { cb?.onReceiveValue(null); fileChooserCallback = null; false }
                }
            }

            setDownloadListener { url, _, cd, mime, _ ->
                if (url.startsWith("data:") && url.contains("base64,")) {
                    val name = URLUtil.guessFileName(url, cd, mime) ?: "EEnigmaPDF_documento.pdf"
                    queueSave(url.substringAfter("base64,"), name)
                }
            }

            addJavascriptInterface(EEnigmaBridge(), "EEnigmaBridge")
        }
    }

    inner class EEnigmaBridge {
        @JavascriptInterface
        fun saveBase64Pdf(base64: String, filename: String) {
            Log.d(TAG, "Puente: saveBase64Pdf($filename · ${base64.length} caracteres base64)")
            runOnUiThread { queueSave(base64, filename) }
        }

        @JavascriptInterface
        fun shareBase64Pdf(base64: String, filename: String): Boolean = runCatching {
            val f = File(cacheDir, filename).apply { writeBytes(Base64.decode(base64, Base64.DEFAULT)) }
            val uri = FileProvider.getUriForFile(this@MainActivity, "${BuildConfig.APPLICATION_ID}.fileprovider", f)
            runOnUiThread {
                startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply {
                    type = "application/pdf"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }, "Compartir PDF"))
            }
            true
        }.getOrElse { false }

        @JavascriptInterface
        fun openDonation() {
            runOnUiThread {
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.DONATION_URL))) }
            }
        }

        @JavascriptInterface
        fun colofon(): String =
            "${BuildConfig.AUTHOR} «${BuildConfig.ALIAS}» · sello ${BuildConfig.COLOFON_SEAL} · MMXXVI"

        @JavascriptInterface
        fun toast(msg: String) { runOnUiThread { this@MainActivity.toast(msg) } }
    }

    private fun queueSave(base64: String, filename: String) {
        if (pendingSave != null) {
            saveQueue.addLast(base64 to filename)
            return
        }
        launchSave(base64, filename)
    }

    private fun processNextQueuedSave() {
        if (pendingSave == null && saveQueue.isNotEmpty()) {
            val next = saveQueue.removeFirst()
            launchSave(next.first, next.second)
        }
    }

    private fun launchSave(base64: String, filename: String) {
        pendingSave = base64 to filename
        val mime = when {
            filename.endsWith(".pdf", true)  -> "application/pdf"
            filename.endsWith(".png", true)  -> "image/png"
            filename.endsWith(".webp", true) -> "image/webp"
            filename.endsWith(".jpg", true) || filename.endsWith(".jpeg", true) -> "image/jpeg"
            else -> "application/octet-stream"
        }
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mime
            putExtra(Intent.EXTRA_TITLE, filename)
        }
        runCatching { saveLauncher.launch(intent) }
            .onFailure {
                pendingSave = null
                toast("Sin gestor de archivos disponible")
                processNextQueuedSave()
            }
    }

    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()

    override fun onDestroy() {
        webView.stopLoading(); webView.destroy()
        super.onDestroy()
    }
}