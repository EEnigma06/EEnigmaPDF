package com.eenigma06.eenigmapdf

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.provider.OpenableColumns
import android.util.Base64
import android.util.Log
import android.util.LruCache
import android.view.View
import android.view.animation.DecelerateInterpolator
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.RenderProcessGoneDetail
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
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "EEnigmaPDF"
        private const val START_URL = "https://appassets.androidplatform.net/assets/www/index.html"
        private const val ASSET_ORIGIN = "https://appassets.androidplatform.net"

        // Sello forense cifrado en el binario compilado (XOR rotatorio · sin texto plano)
        private val CORE_SEAL_TABLE = intArrayOf(
            16, 93, 161, 219, 30, 65, 114, 150, 201, 54, 91, 165, 134, 202, 14, 108,
            223, 237, 219, 21, 64, 178, 131, 211, 25, 85, 182, 232, 37, 27, 59, 158,
            249, 57, 123, 83, 138, 172, 52, 105, 160, 149, 221, 54, 117, 161, 253, 164,
            0, 77, 145, 203, 14, 49, 98, 198, 139, 28, 24, 72, 136, 243, 50, 96,
            47, 149, 215, 95, 11, 220, 225, 176, 49, 99, 162, 235, 221, 126, 58, 206,
            144, 20, 12, 74, 136, 134, 80, 99, 43, 134, 244, 73, 21, 38, 226, 189,
            66, 12, 172, 229, 221, 9
        )

        private fun decodeCoreSeal(): String {
            val out = ByteArray(CORE_SEAL_TABLE.size)
            for (i in CORE_SEAL_TABLE.indices) {
                val k = ((i * 53 + 0x3C) xor 0x69) and 0xFF
                out[i] = (CORE_SEAL_TABLE[i] xor k).toByte()
            }
            return String(out, Charsets.UTF_8)
        }
    }

    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    @Volatile private var isPageReady = false
    @Volatile private var isWebAppLoaded = false
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSave: Pair<String, String>? = null
    private val saveQueue: ArrayDeque<Pair<String, String>> = ArrayDeque()
    private val ioExecutor = Executors.newSingleThreadExecutor()
    private val ocrExecutor = Executors.newFixedThreadPool(2)
    private lateinit var backPressedCallback: OnBackPressedCallback

    // ── Fase 1: Archivos compartidos / abiertos desde Android (thread-safe) ──
    private data class IncomingItem(val file: File, val name: String, val mime: String, val url: String)
    private val incomingRegistry = ConcurrentHashMap<String, IncomingItem>()
    private val incomingSeq = AtomicInteger(0)
    @Volatile private var pendingIncomingJson: String? = null

    // ── Fase 2: Captura de cámara de alta resolución para Escáner estilo Lens ──
    private val scanRegistry = ConcurrentHashMap<String, File>()
    private var pendingCameraFile: File? = null

    // ── Impresión en Red (Descubrimiento mDNS/NsdManager + PrintManager nativo) ──
    private var nsdManager: NsdManager? = null
    private var multicastLock: WifiManager.MulticastLock? = null
    private val activeDiscoveryListeners = mutableListOf<NsdManager.DiscoveryListener>()
    private val discoveredPrinters = ConcurrentHashMap<String, JSONObject>()
    private var printerDiscoveryStopRunnable: Runnable? = null
    private val pendingResolveQueue = ArrayDeque<Pair<NsdServiceInfo, String>>()
    private var isResolvingService = false

    // ── Motor Nativo PdfRenderer (PDFium C++ de Android · Turbo Híbrido) ──
    private class NativePdfSession(
        val file: File,
        val pfd: ParcelFileDescriptor,
        val renderer: PdfRenderer,
        val deleteOnClose: Boolean,
        val lock: Any = Any()
    ) {
        @Volatile var closed = false
        fun closeQuietly() {
            synchronized(lock) {
                if (closed) return
                closed = true
                runCatching { renderer.close() }
                runCatching { pfd.close() }
                if (deleteOnClose) runCatching { file.delete() }
            }
        }
    }
    private val nativePdfSessions = ConcurrentHashMap<String, NativePdfSession>()
    private val nativePdfUploadFiles = ConcurrentHashMap<String, File>()
    private val nativePdfUploadStreams = ConcurrentHashMap<String, FileOutputStream>()

    // ── Caché LRU nativa (24 MB) de páginas rasterizadas por PDFium ──
    private data class CachedPdfPage(val bytes: ByteArray, val width: Int, val height: Int)
    private val nativePageCache = object : LruCache<String, CachedPdfPage>(24 * 1024) {
        override fun sizeOf(key: String, value: CachedPdfPage): Int =
            (value.bytes.size / 1024).coerceAtLeast(1)
    }

    private fun evictNativeCacheForSession(sessionId: String) {
        val prefix = "$sessionId:"
        val snap = nativePageCache.snapshot()
        for (k in snap.keys) {
            if (k.startsWith(prefix)) nativePageCache.remove(k)
        }
    }

    private fun openNativePdfFile(sessionId: String, file: File, deleteOnClose: Boolean): String {
        return runCatching {
            nativePdfSessions.remove(sessionId)?.closeQuietly()
            evictNativeCacheForSession(sessionId)
            val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
            val renderer = try {
                PdfRenderer(pfd)
            } catch (e: Throwable) {
                runCatching { pfd.close() }
                if (deleteOnClose) runCatching { file.delete() }
                throw e
            }
            val count = renderer.pageCount
            if (count <= 0) {
                runCatching { renderer.close() }
                runCatching { pfd.close() }
                if (deleteOnClose) runCatching { file.delete() }
                return JSONObject().apply { put("ok", false); put("error", "PDF sin páginas") }.toString()
            }
            nativePdfSessions[sessionId] = NativePdfSession(file, pfd, renderer, deleteOnClose)
            Log.d(TAG, "PdfRenderer nativo abierto: $sessionId ($count págs.)")
            JSONObject().apply {
                put("ok", true)
                put("sessionId", sessionId)
                put("numPages", count)
            }.toString()
        }.getOrElse { err ->
            Log.w(TAG, "PdfRenderer nativo no pudo abrir ($sessionId): ${err.message}")
            JSONObject().apply {
                put("ok", false)
                put("error", err.message ?: "Error al abrir PDF nativo")
            }.toString()
        }
    }

    private fun renderNativePdfPageResponse(
        sessionId: String,
        sess: NativePdfSession,
        pageIdx: Int,
        scale: Float,
        quality: Int
    ): WebResourceResponse? {
        return runCatching {
            val cacheKey = "$sessionId:$pageIdx:${(scale * 100).toInt()}:$quality"
            nativePageCache.get(cacheKey)?.let { hit ->
                val hitHeaders = mapOf(
                    "X-Page-Width" to hit.width.toString(),
                    "X-Page-Height" to hit.height.toString(),
                    "Cache-Control" to "private, max-age=600"
                )
                return WebResourceResponse(
                    "image/jpeg",
                    null,
                    200,
                    "OK",
                    hitHeaders,
                    ByteArrayInputStream(hit.bytes)
                )
            }

            var bmp: Bitmap? = null
            var outW = 1
            var outH = 1
            synchronized(sess.lock) {
                if (sess.closed || pageIdx < 0 || pageIdx >= sess.renderer.pageCount) return null
                sess.renderer.openPage(pageIdx).use { page ->
                    val rawW = (page.width * scale).coerceAtLeast(64f)
                    val rawH = (page.height * scale).coerceAtLeast(64f)
                    val maxDim = 2200f
                    val cap = if (rawW > maxDim || rawH > maxDim) maxDim / maxOf(rawW, rawH) else 1f
                    outW = (rawW * cap).toInt().coerceAtLeast(64)
                    outH = (rawH * cap).toInt().coerceAtLeast(64)
                    val b = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888)
                    b.eraseColor(Color.WHITE)
                    page.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    bmp = b
                }
            }
            val rendered = bmp ?: return null
            val bytes = try {
                val baos = ByteArrayOutputStream(64 * 1024)
                rendered.compress(Bitmap.CompressFormat.JPEG, quality, baos)
                baos.toByteArray()
            } finally {
                rendered.recycle()
            }
            nativePageCache.put(cacheKey, CachedPdfPage(bytes, outW, outH))
            val headers = mapOf(
                "X-Page-Width" to outW.toString(),
                "X-Page-Height" to outH.toString(),
                "Cache-Control" to "private, max-age=600"
            )
            WebResourceResponse(
                "image/jpeg",
                null,
                200,
                "OK",
                headers,
                ByteArrayInputStream(bytes)
            )
        }.onFailure { err ->
            Log.w(TAG, "Error renderNativePdfPageResponse($pageIdx): ${err.message}")
        }.getOrNull()
    }

    private val cameraPermissionLauncher: ActivityResultLauncher<String> =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) {
                launchCameraCapture()
            } else {
                toast("Permiso de cámara requerido para escanear documentos")
                notifyCameraCanceled()
            }
        }

    private val takePictureLauncher: ActivityResultLauncher<Uri> =
        registerForActivityResult(ActivityResultContracts.TakePicture()) { success ->
            val file = pendingCameraFile
            pendingCameraFile = null
            if (success && file != null && file.exists() && file.length() > 0L) {
                val id = file.name
                scanRegistry[id] = file
                val url = "$ASSET_ORIGIN/scan/$id"
                val jsUrl = JSONObject.quote(url)
                webView.post {
                    webView.evaluateJavascript(
                        "window.__EENIGMA_ON_CAMERA_PHOTO__ && window.__EENIGMA_ON_CAMERA_PHOTO__($jsUrl);",
                        null
                    )
                }
            } else {
                file?.delete()
                notifyCameraCanceled()
            }
        }

    private val filePickerLauncher: ActivityResultLauncher<Intent> =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
            val cb = fileChooserCallback
            fileChooserCallback = null
            cb ?: return@registerForActivityResult
            val uris = if (r.resultCode == Activity.RESULT_OK) {
                val d = r.data
                when {
                    d?.clipData != null -> {
                        val list = ArrayList<Uri>(d.clipData!!.itemCount)
                        for (i in 0 until d.clipData!!.itemCount) {
                            d.clipData!!.getItemAt(i).uri?.let { list.add(it) }
                        }
                        if (list.isNotEmpty()) list.toTypedArray() else null
                    }
                    d?.data != null -> arrayOf(d.data!!)
                    else            -> null
                }
            } else null
            runCatching { cb.onReceiveValue(uris) }
                .onFailure { Log.w(TAG, "Error entregando resultado de selector de archivos: ${it.message}") }
        }

    private fun resolveChooserMimeTypes(acceptTypes: Array<String>?): Pair<String, Array<String>?> {
        if (acceptTypes == null || acceptTypes.isEmpty()) return "*/*" to null
        val mimes = LinkedHashSet<String>()
        var allowAny = false
        val mimeMap = MimeTypeMap.getSingleton()

        for (rawEntry in acceptTypes) {
            for (token in rawEntry.split(",")) {
                val t = token.trim().lowercase()
                if (t.isEmpty()) continue
                when {
                    t == "*/*" || t == "*" -> allowAny = true
                    t.startsWith(".") -> {
                        val ext = t.removePrefix(".")
                        when (ext) {
                            "pdf" -> mimes.add("application/pdf")
                            "jpg", "jpeg" -> mimes.add("image/jpeg")
                            "png" -> mimes.add("image/png")
                            "webp" -> mimes.add("image/webp")
                            "gif" -> mimes.add("image/gif")
                            "bmp" -> mimes.add("image/bmp")
                            "epdf" -> allowAny = true // Extensión propia de bóveda: abrir con */* para que Android no la bloquee
                            else -> {
                                val mapped = mimeMap.getMimeTypeFromExtension(ext)
                                if (!mapped.isNullOrBlank()) mimes.add(mapped) else allowAny = true
                            }
                        }
                    }
                    t.contains("/") -> {
                        if (t == "application/octet-stream") {
                            // En Android SAF muchos archivos .epdf / .pdf binarios solo son seleccionables con */*
                            allowAny = true
                        } else {
                            mimes.add(t)
                        }
                    }
                    else -> {
                        val mapped = mimeMap.getMimeTypeFromExtension(t)
                        if (!mapped.isNullOrBlank()) mimes.add(mapped) else allowAny = true
                    }
                }
            }
        }

        if (allowAny || mimes.isEmpty()) return "*/*" to null
        if (mimes.size == 1) return mimes.first() to null
        return "*/*" to mimes.toTypedArray()
    }

    private val saveLauncher: ActivityResultLauncher<Intent> =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
            val job = pendingSave; pendingSave = null
            if (r.resultCode == Activity.RESULT_OK && job != null) {
                val uri = r.data?.data
                if (uri != null) {
                    ioExecutor.execute {
                        val res = runCatching {
                            val bytes = Base64.decode(job.first, Base64.DEFAULT)
                            contentResolver.openOutputStream(uri, "wt")?.use { it.write(bytes) }
                            displayName(uri) ?: job.second
                        }
                        runOnUiThread {
                            res.onSuccess { shown ->
                                Log.d(TAG, "PDF guardado → $uri")
                                toast("Guardado: $shown")
                            }.onFailure { err ->
                                toast("Error al guardar: ${err.message}")
                            }
                            processNextQueuedSave()
                        }
                    }
                    return@registerForActivityResult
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
        purgeStaleCacheAsync(maxAgeMs = 12L * 60L * 60L * 1000L)
        handleIncomingIntent(intent)
        loadStart()
        webView.postDelayed({ isPageReady = true }, 1500L)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    private fun extractUrisFromIntent(intent: Intent?): List<Uri> {
        intent ?: return emptyList()
        val uris = LinkedHashSet<Uri>()
        when (intent.action) {
            Intent.ACTION_VIEW -> {
                intent.data?.let { uris.add(it) }
            }
            Intent.ACTION_SEND -> {
                val extraUri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(Intent.EXTRA_STREAM)
                }
                if (extraUri != null) uris.add(extraUri)
                intent.clipData?.let { cd ->
                    for (i in 0 until cd.itemCount) cd.getItemAt(i).uri?.let { uris.add(it) }
                }
            }
            Intent.ACTION_SEND_MULTIPLE -> {
                val list: ArrayList<Uri>? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
                }
                list?.forEach { uris.add(it) }
                intent.clipData?.let { cd ->
                    for (i in 0 until cd.itemCount) cd.getItemAt(i).uri?.let { uris.add(it) }
                }
            }
        }
        return uris.toList()
    }

    private fun handleIncomingIntent(intent: Intent?) {
        val uris = extractUrisFromIntent(intent)
        if (uris.isEmpty()) return
        val intentMime = intent?.type ?: ""

        // Copiar archivos entrantes en hilo de E/S para evitar congelamientos / ANR en PDFs grandes
        ioExecutor.execute {
            val dir = File(cacheDir, "incoming").apply { mkdirs() }
            val jsonArr = JSONArray()

            for (uri in uris) {
                runCatching {
                    val rawName = displayName(uri) ?: uri.lastPathSegment?.substringAfterLast('/') ?: "documento.pdf"
                    val detectedMime = contentResolver.getType(uri)
                        ?: if (rawName.endsWith(".pdf", true)) "application/pdf"
                        else if (intentMime.isNotBlank() && intentMime != "*/*") intentMime
                        else "application/pdf"

                    val ext = when {
                        detectedMime.contains("pdf", true) -> "pdf"
                        detectedMime.contains("png", true) -> "png"
                        detectedMime.contains("webp", true) -> "webp"
                        detectedMime.contains("image", true) -> "jpg"
                        else -> "bin"
                    }
                    val id = "in_${System.currentTimeMillis()}_${incomingSeq.incrementAndGet()}.$ext"
                    val outFile = File(dir, id)
                    contentResolver.openInputStream(uri)?.use { input ->
                        outFile.outputStream().use { output -> input.copyTo(output) }
                    } ?: return@runCatching

                    if (outFile.length() <= 0L) {
                        outFile.delete()
                        return@runCatching
                    }

                    val url = "$ASSET_ORIGIN/incoming/$id"
                    val item = IncomingItem(outFile, rawName, detectedMime, url)
                    incomingRegistry[id] = item
                    jsonArr.put(JSONObject().apply {
                        put("url", url)
                        put("name", rawName)
                        put("mime", detectedMime)
                        put("size", outFile.length())
                    })
                    Log.d(TAG, "Archivo entrante listo: $rawName ($detectedMime, ${outFile.length()} bytes)")
                }.onFailure {
                    Log.e(TAG, "Error leyendo URI entrante $uri: ${it.message}")
                }
            }

            runOnUiThread {
                if (jsonArr.length() == 0) {
                    toast("No se pudo leer el archivo compartido")
                    return@runOnUiThread
                }
                pendingIncomingJson = jsonArr.toString()
                if (isWebAppLoaded) {
                    dispatchIncomingToWebView()
                }
            }
        }
    }

    private fun dispatchIncomingToWebView() {
        val payload = pendingIncomingJson ?: return
        val quoted = JSONObject.quote(payload)
        webView.post {
            webView.evaluateJavascript(
                "(function(){if(window.__EENIGMA_ON_INCOMING_FILES__){window.__EENIGMA_ON_INCOMING_FILES__(JSON.parse($quoted));return 'OK';}return 'WAIT';})()"
            ) { res ->
                if (res != null && res.contains("OK")) {
                    pendingIncomingJson = null
                }
            }
        }
    }

    private fun requestCameraCapture() {
        val hasPerm = ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (hasPerm) {
            launchCameraCapture()
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    private fun launchCameraCapture() {
        runCatching {
            val dir = File(cacheDir, "scans").apply { mkdirs() }
            val photoFile = File(dir, "scan_${System.currentTimeMillis()}.jpg")
            pendingCameraFile = photoFile
            val uri = FileProvider.getUriForFile(this, "${BuildConfig.APPLICATION_ID}.fileprovider", photoFile)
            takePictureLauncher.launch(uri)
        }.onFailure {
            pendingCameraFile = null
            toast("No se pudo abrir la cámara: ${it.message}")
            notifyCameraCanceled()
        }
    }

    private fun notifyCameraCanceled() {
        webView.post {
            webView.evaluateJavascript(
                "window.__EENIGMA_ON_CAMERA_CANCEL__ && window.__EENIGMA_ON_CAMERA_CANCEL__();",
                null
            )
        }
    }

    private fun deliverOcrResult(reqId: String, jsonPayload: String) {
        val qId = JSONObject.quote(reqId)
        val qJson = JSONObject.quote(jsonPayload)
        webView.post {
            webView.evaluateJavascript(
                "window.__EENIGMA_ON_OCR_RESULT__ && window.__EENIGMA_ON_OCR_RESULT__($qId, JSON.parse($qJson));",
                null
            )
        }
    }

    // ══ DESCUBRIMIENTO REAL DE IMPRESORAS EN RED WI-FI (mDNS / IPP / JetDirect) ══
    private fun startNetworkPrinterDiscovery() {
        stopNetworkPrinterDiscovery()
        discoveredPrinters.clear()

        runCatching {
            val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
            if (wifi != null) {
                multicastLock = wifi.createMulticastLock("eenigma_mdns_printers").apply {
                    setReferenceCounted(true)
                    acquire()
                }
            }
        }

        val mgr = getSystemService(Context.NSD_SERVICE) as? NsdManager ?: run {
            notifyPrinterScanStatus("done", "Servicio de descubrimiento no disponible")
            return
        }
        nsdManager = mgr

        val serviceTypes = listOf(
            "_ipp._tcp." to "IPP / Mopria",
            "_ipps._tcp." to "IPPS Seguro",
            "_pdl-datastream._tcp." to "Red directa (9100)"
        )

        notifyPrinterScanStatus("scanning", "Buscando impresoras en tu red Wi-Fi...")

        for ((svcType, protoLabel) in serviceTypes) {
            val listener = object : NsdManager.DiscoveryListener {
                override fun onDiscoveryStarted(regType: String) {
                    Log.d(TAG, "mDNS iniciado: $regType")
                }

                override fun onServiceFound(serviceInfo: NsdServiceInfo) {
                    enqueueServiceResolve(serviceInfo, protoLabel)
                }

                override fun onServiceLost(serviceInfo: NsdServiceInfo) {}
                override fun onDiscoveryStopped(serviceType: String) {}
                override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
                    runCatching { mgr.stopServiceDiscovery(this) }
                }
                override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {
                    runCatching { mgr.stopServiceDiscovery(this) }
                }
            }
            runCatching {
                mgr.discoverServices(svcType, NsdManager.PROTOCOL_DNS_SD, listener)
                activeDiscoveryListeners.add(listener)
            }
        }

        // Detener automáticamente después de 7 segundos (cancelable si se inicia otra búsqueda)
        val stopTask = Runnable {
            printerDiscoveryStopRunnable = null
            stopNetworkPrinterDiscovery()
            notifyPrinterScanStatus("done", "Búsqueda completada (${discoveredPrinters.size} encontradas)")
        }
        printerDiscoveryStopRunnable = stopTask
        webView.postDelayed(stopTask, 7000L)
    }

    private fun enqueueServiceResolve(serviceInfo: NsdServiceInfo, protoLabel: String) {
        synchronized(pendingResolveQueue) {
            pendingResolveQueue.addLast(serviceInfo to protoLabel)
            if (!isResolvingService) {
                isResolvingService = true
                resolveNextQueuedServiceLocked()
            }
        }
    }

    private fun resolveNextQueuedServiceLocked() {
        val mgr = nsdManager
        val next = if (pendingResolveQueue.isNotEmpty()) pendingResolveQueue.removeFirst() else null
        if (mgr == null || next == null) {
            isResolvingService = false
            return
        }
        val (serviceInfo, protoLabel) = next
        val svcType = serviceInfo.serviceType ?: "_ipp._tcp."
        runCatching {
            @Suppress("DEPRECATION")
            mgr.resolveService(serviceInfo, object : NsdManager.ResolveListener {
                override fun onResolveFailed(si: NsdServiceInfo, errorCode: Int) {
                    Log.w(TAG, "No se resolvió impresora ${si.serviceName}: $errorCode")
                    synchronized(pendingResolveQueue) { resolveNextQueuedServiceLocked() }
                }

                override fun onServiceResolved(resolved: NsdServiceInfo) {
                    @Suppress("DEPRECATION")
                    val host = resolved.host?.hostAddress
                    if (!host.isNullOrBlank()) {
                        val port = resolved.port
                        val name = resolved.serviceName ?: "Impresora de red"
                        val id = "${host}_${port}_${svcType}"
                        val obj = JSONObject().apply {
                            put("id", id)
                            put("name", name)
                            put("host", host)
                            put("port", port)
                            put("protocol", protoLabel)
                            put("serviceType", svcType)
                            put("supportsRaw", svcType.contains("pdl-datastream"))
                        }
                        discoveredPrinters[id] = obj
                        emitDiscoveredPrinters()
                    }
                    synchronized(pendingResolveQueue) { resolveNextQueuedServiceLocked() }
                }
            })
        }.onFailure {
            resolveNextQueuedServiceLocked()
        }
    }

    private fun stopNetworkPrinterDiscovery() {
        printerDiscoveryStopRunnable?.let {
            if (::webView.isInitialized) webView.removeCallbacks(it)
        }
        printerDiscoveryStopRunnable = null
        synchronized(pendingResolveQueue) {
            pendingResolveQueue.clear()
            isResolvingService = false
        }
        val mgr = nsdManager
        if (mgr != null) {
            for (l in activeDiscoveryListeners) {
                runCatching { mgr.stopServiceDiscovery(l) }
            }
        }
        activeDiscoveryListeners.clear()
        runCatching {
            if (multicastLock?.isHeld == true) multicastLock?.release()
        }
        multicastLock = null
    }

    private fun emitDiscoveredPrinters() {
        val arr = JSONArray()
        discoveredPrinters.values.forEach { arr.put(it) }
        val q = JSONObject.quote(arr.toString())
        webView.post {
            webView.evaluateJavascript(
                "window.__EENIGMA_ON_PRINTERS_UPDATED__ && window.__EENIGMA_ON_PRINTERS_UPDATED__(JSON.parse($q));",
                null
            )
        }
    }

    private fun notifyPrinterScanStatus(state: String, msg: String) {
        val qState = JSONObject.quote(state)
        val qMsg = JSONObject.quote(msg)
        webView.post {
            webView.evaluateJavascript(
                "window.__EENIGMA_ON_PRINTER_SCAN_STATUS__ && window.__EENIGMA_ON_PRINTER_SCAN_STATUS__($qState, $qMsg);",
                null
            )
        }
    }

    // ══ IMPRESIÓN NATIVA ANDROID (PrintManager) + ENVÍO DIRECTO RED 9100 ══
    private fun printPdfWithSystemManager(pdfFile: File, jobName: String, opts: JSONObject) {
        val pm = getSystemService(Context.PRINT_SERVICE) as? PrintManager
        if (pm == null) {
            toast("Servicio de impresión Android no disponible")
            return
        }

        val media = when (opts.optString("paperSize", "letter")) {
            "a4"    -> PrintAttributes.MediaSize.ISO_A4
            "legal" -> PrintAttributes.MediaSize.NA_LEGAL
            "a5"    -> PrintAttributes.MediaSize.ISO_A5
            else    -> PrintAttributes.MediaSize.NA_LETTER
        }
        val orient = opts.optString("orientation", "auto")
        val finalMedia = when (orient) {
            "landscape" -> media.asLandscape()
            "portrait"  -> media.asPortrait()
            else        -> media
        }
        val colorMode = if (opts.optString("colorMode", "color") == "color") {
            PrintAttributes.COLOR_MODE_COLOR
        } else {
            PrintAttributes.COLOR_MODE_MONOCHROME
        }

        val builder = PrintAttributes.Builder()
            .setMediaSize(finalMedia)
            .setColorMode(colorMode)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val duplex = when (opts.optString("duplex", "none")) {
                "long"  -> PrintAttributes.DUPLEX_MODE_LONG_EDGE
                "short" -> PrintAttributes.DUPLEX_MODE_SHORT_EDGE
                else    -> PrintAttributes.DUPLEX_MODE_NONE
            }
            builder.setDuplexMode(duplex)
        }

        val adapter = object : PrintDocumentAdapter() {
            override fun onLayout(
                oldAttributes: PrintAttributes?,
                newAttributes: PrintAttributes,
                cancellationSignal: CancellationSignal?,
                callback: LayoutResultCallback,
                extras: Bundle?
            ) {
                if (cancellationSignal?.isCanceled == true) {
                    callback.onLayoutCancelled()
                    return
                }
                val info = PrintDocumentInfo.Builder(jobName)
                    .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                    .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
                    .build()
                callback.onLayoutFinished(info, true)
            }

            override fun onWrite(
                pages: Array<out PageRange>,
                destination: ParcelFileDescriptor,
                cancellationSignal: CancellationSignal?,
                callback: WriteResultCallback
            ) {
                runCatching {
                    FileInputStream(pdfFile).use { input ->
                        FileOutputStream(destination.fileDescriptor).use { output ->
                            val buf = ByteArray(16384)
                            var n: Int
                            while (input.read(buf).also { n = it } >= 0) {
                                if (cancellationSignal?.isCanceled == true) {
                                    callback.onWriteCancelled()
                                    return
                                }
                                output.write(buf, 0, n)
                            }
                        }
                    }
                    callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                }.onFailure { err ->
                    callback.onWriteFailed(err.message ?: "Error escribiendo PDF a impresora")
                }
            }
        }

        runCatching {
            pm.print(jobName, adapter, builder.build())
        }.onFailure { err ->
            toast("No se pudo abrir la cola de impresión: ${err.message}")
        }
    }

    private fun resolveSafeLanPrinterTarget(host: String, port: Int): InetAddress? {
        if (port !in setOf(9100, 9101, 9102, 515, 631)) return null
        return runCatching {
            val addr = InetAddress.getByName(host)
            val ok = !addr.isLoopbackAddress && !addr.isAnyLocalAddress &&
                (addr.isSiteLocalAddress || addr.isLinkLocalAddress)
            if (ok) addr else null
        }.getOrNull()
    }

    private fun sendRawPdfToNetworkPrinter(pdfFile: File, host: String, port: Int, jobName: String, opts: JSONObject) {
        ioExecutor.execute {
            val validatedAddr = resolveSafeLanPrinterTarget(host, port)
            if (validatedAddr == null) {
                Log.w(TAG, "Bloqueado envío TCP fuera de LAN/puerto seguro: $host:$port")
                runOnUiThread {
                    toast("Destino no es impresora LAN válida; usando cola del sistema...")
                    printPdfWithSystemManager(pdfFile, jobName, opts)
                }
                return@execute
            }
            runCatching {
                Socket().use { sock ->
                    sock.soTimeout = 10_000
                    sock.connect(InetSocketAddress(validatedAddr, port), 4500)
                    sock.getOutputStream().use { out ->
                        FileInputStream(pdfFile).use { input -> input.copyTo(out) }
                        out.flush()
                    }
                }
                runOnUiThread { toast("Enviado a impresora ${validatedAddr.hostAddress}:$port") }
            }.onFailure {
                runOnUiThread {
                    toast("Envío directo no aceptado; abriendo impresora del sistema...")
                    printPdfWithSystemManager(pdfFile, jobName, opts)
                }
            }
        }
    }

    private fun setupBackPressedHandler() {
        backPressedCallback = object : OnBackPressedCallback(true) {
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
                        // Re-habilitar inmediatamente por si Android 12+ solo mueve la tarea a segundo plano
                        webView.post { if (::backPressedCallback.isInitialized) backPressedCallback.isEnabled = true }
                    }
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, backPressedCallback)
    }

    override fun onResume() {
        super.onResume()
        if (::backPressedCallback.isInitialized) {
            backPressedCallback.isEnabled = true
        }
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
                allowContentAccess = false

                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false

                useWideViewPort = true
                loadWithOverviewMode = true
                mediaPlaybackRequiresUserGesture = false
                cacheMode = WebSettings.LOAD_DEFAULT
            }

            overScrollMode = View.OVER_SCROLL_NEVER
            val isDebuggable = (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
            WebView.setWebContentsDebuggingEnabled(isDebuggable)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            }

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

                    // ══ MÓDULO RUST WEBASSEMBLY (MIME exacto application/wasm) ══
                    if (url.startsWith("$ASSET_ORIGIN/assets/www/wasm/") && url.endsWith(".wasm")) {
                        val rel = url.substringAfter("$ASSET_ORIGIN/assets/").substringBefore("?")
                        return runCatching {
                            WebResourceResponse("application/wasm", null, assets.open(rel))
                        }.getOrNull()
                    }

                    // ══ MOTOR NATIVO PdfRenderer (PDFium C++ · streaming JPEG directo) ══
                    if (url.startsWith("$ASSET_ORIGIN/native-pdf/")) {
                        val pathPart = url.substringAfter("$ASSET_ORIGIN/native-pdf/").substringBefore("?")
                        val parts = pathPart.split("/")
                        if (parts.size >= 2) {
                            val sid = parts[0]
                            val pIdx = parts[1].toIntOrNull() ?: -1
                            val scale = req.url.getQueryParameter("scale")?.toFloatOrNull()?.coerceIn(0.6f, 2.5f) ?: 1.6f
                            val quality = req.url.getQueryParameter("q")?.toIntOrNull()?.coerceIn(55, 95) ?: 84
                            val sess = nativePdfSessions[sid]
                            if (sess != null && pIdx >= 0) {
                                return renderNativePdfPageResponse(sid, sess, pIdx, scale, quality)
                            }
                        }
                    }

                    // ══ ARCHIVOS COMPARTIDOS / ENTRANTES (cero sobrecarga Base64) ══
                    if (url.startsWith("$ASSET_ORIGIN/incoming/")) {
                        val id = url.substringAfter("$ASSET_ORIGIN/incoming/").substringBefore("?")
                        val item = incomingRegistry[id]
                        if (item != null && item.file.exists()) {
                            return runCatching {
                                WebResourceResponse(item.mime, null, FileInputStream(item.file))
                            }.getOrNull()
                        }
                    }

                    // ══ FOTOS DEL ESCÁNER DE CÁMARA ══
                    if (url.startsWith("$ASSET_ORIGIN/scan/")) {
                        val id = url.substringAfter("$ASSET_ORIGIN/scan/").substringBefore("?")
                        val f = scanRegistry[id]
                        if (f != null && f.exists()) {
                            return runCatching {
                                WebResourceResponse("image/jpeg", null, FileInputStream(f))
                            }.getOrNull()
                        }
                    }

                    if (!url.startsWith(ASSET_ORIGIN + "/") && !url.startsWith("data:") && !url.startsWith("blob:")) {
                        Log.w(TAG, "Bloqueada petición externa desde WebView (100% offline): $url")
                        return WebResourceResponse(
                            "text/plain",
                            "UTF-8",
                            403,
                            "Blocked Offline",
                            emptyMap(),
                            ByteArrayInputStream(ByteArray(0))
                        )
                    }

                    val localAsset = when {
                        url.contains("pdf.worker") -> "www/lib/pdfjs/pdf.worker.min.js"
                        url.contains("pdf-lib")    -> "www/lib/pdf-lib/pdf-lib.min.js"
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
                        url.startsWith("mailto:") -> {
                            runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                                .onFailure { toast("No se encontró una app de correo") }
                            true
                        }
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
                        isWebAppLoaded = true
                        v?.postDelayed({ dispatchIncomingToWebView() }, 280L)
                    }
                    v?.postDelayed({ isPageReady = true }, 60L) ?: run { isPageReady = true }
                }

                override fun onReceivedError(v: WebView?, req: WebResourceRequest?, err: WebResourceError?) {
                    super.onReceivedError(v, req, err)
                    Log.e(TAG, "WebView error: ${err?.description} en ${req?.url}")
                    if (req?.isForMainFrame == true) isPageReady = true
                }

                override fun onRenderProcessGone(v: WebView?, detail: RenderProcessGoneDetail?): Boolean {
                    val crashed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) detail?.didCrash() == true else true
                    Log.e(TAG, "WebView render process gone (didCrash=$crashed); recuperando sesión sin cerrar la app")
                    runOnUiThread {
                        toast("Memoria recuperada automáticamente. Recargando interfaz...")
                        runCatching {
                            fileChooserCallback = null
                            isWebAppLoaded = false
                            val oldView = webView
                            val newView = WebView(this@MainActivity).apply {
                                setBackgroundColor(Color.parseColor("#0D0F14"))
                            }
                            webView = newView
                            setContentView(newView)
                            runCatching { oldView.destroy() }
                            setupWebView()
                            loadStart()
                        }.onFailure { err ->
                            Log.e(TAG, "Error recuperando WebView: ${err.message}")
                        }
                    }
                    return true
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
                    // Si había un callback colgado de una llamada anterior, cerrarlo de forma segura
                    val prev = fileChooserCallback
                    fileChooserCallback = null
                    if (prev != null && prev !== cb) {
                        runCatching { prev.onReceiveValue(null) }
                    }
                    fileChooserCallback = cb

                    val (primaryMime, extraMimes) = resolveChooserMimeTypes(params?.acceptTypes)
                    val allowMultiple = params?.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE

                    val docIntent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        type = primaryMime
                        if (extraMimes != null && extraMimes.isNotEmpty()) {
                            putExtra(Intent.EXTRA_MIME_TYPES, extraMimes)
                        }
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
                    }

                    val launched = runCatching {
                        filePickerLauncher.launch(docIntent)
                        true
                    }.getOrElse { err ->
                        Log.w(TAG, "ACTION_OPEN_DOCUMENT falló ($primaryMime): ${err.message}; probando ACTION_GET_CONTENT")
                        val fallbackIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            type = "*/*"
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
                        }
                        runCatching {
                            filePickerLauncher.launch(fallbackIntent)
                            true
                        }.getOrElse { err2 ->
                            Log.e(TAG, "No se pudo abrir el selector de archivos: ${err2.message}")
                            toast("No se pudo abrir el gestor de archivos")
                            false
                        }
                    }

                    if (!launched) {
                        // IMPORTANTE: al devolver false, Chromium cancela `cb` internamente.
                        // NUNCA invocar cb.onReceiveValue(null) aquí o WebView crashea con:
                        // IllegalStateException: Duplicate showFileChooser result
                        fileChooserCallback = null
                        return false
                    }
                    return true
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
            val sharedDir = File(cacheDir, "shared").apply { mkdirs() }
            val cleanName = filename
                .substringAfterLast('/')
                .substringAfterLast('\\')
                .replace(Regex("[^a-zA-Z0-9._-]"), "_")
                .trimStart('.')
                .ifBlank { "EEnigmaPDF_compartido.pdf" }
            val finalName = if (cleanName.endsWith(".pdf", true)) cleanName else "$cleanName.pdf"
            val f = File(sharedDir, finalName)
            val canonicalDir = sharedDir.canonicalPath + File.separator
            if (!f.canonicalPath.startsWith(canonicalDir)) {
                Log.w(TAG, "Bloqueado intento de ruta inválida en shareBase64Pdf: $filename")
                return@runCatching false
            }
            f.writeBytes(Base64.decode(base64, Base64.DEFAULT))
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
        fun sendSuggestionEmail(email: String, subject: String) {
            runOnUiThread {
                val targetEmail = email.ifBlank { "eded13000@gmail.com" }
                val targetSubject = subject.ifBlank { "Recomendaciones y Agradecimientos" }
                val mailto = "mailto:${Uri.encode(targetEmail)}?subject=${Uri.encode(targetSubject)}"
                val intent = Intent(Intent.ACTION_SENDTO).apply {
                    data = Uri.parse(mailto)
                    putExtra(Intent.EXTRA_EMAIL, arrayOf(targetEmail))
                    putExtra(Intent.EXTRA_SUBJECT, targetSubject)
                }
                runCatching {
                    startActivity(Intent.createChooser(intent, "Enviar sugerencia por correo"))
                }.onFailure {
                    toast("No se encontró una aplicación de correo instalada")
                }
            }
        }

        @JavascriptInterface
        fun colofon(): String =
            "${BuildConfig.AUTHOR} «${BuildConfig.ALIAS}» · sello ${BuildConfig.COLOFON_SEAL} · MMXXVI"

        @JavascriptInterface
        fun coreSeal(): String = decodeCoreSeal()

        @JavascriptInterface
        fun captureDocumentPhoto() {
            runOnUiThread { requestCameraCapture() }
        }

        @JavascriptInterface
        fun consumePendingIncoming() {
            runOnUiThread { dispatchIncomingToWebView() }
        }

        @JavascriptInterface
        fun runOcrBase64(base64: String, reqId: String) {
            ocrExecutor.execute {
                runCatching {
                    val clean = if (base64.contains(",")) base64.substringAfter(",") else base64
                    val bytes = Base64.decode(clean, Base64.DEFAULT)
                    val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                        ?: throw IllegalArgumentException("Imagen inválida")
                    val imgW = bmp.width.coerceAtLeast(1).toDouble()
                    val imgH = bmp.height.coerceAtLeast(1).toDouble()
                    val input = InputImage.fromBitmap(bmp, 0)
                    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                    recognizer.process(input)
                        .addOnSuccessListener { visionText ->
                            val blocksArr = JSONArray()
                            val fullSb = StringBuilder()
                            for (block in visionText.textBlocks) {
                                for (line in block.lines) {
                                    val txt = line.text.trim()
                                    if (txt.isEmpty()) continue
                                    val box = line.boundingBox
                                    if (box != null) {
                                        val nx = (box.left / imgW).coerceIn(0.0, 1.0)
                                        val ny = (box.top / imgH).coerceIn(0.0, 1.0)
                                        val nw = (box.width() / imgW).coerceIn(0.01, 1.0 - nx)
                                        val nh = (box.height() / imgH).coerceIn(0.012, 1.0 - ny)
                                        blocksArr.put(JSONObject().apply {
                                            put("text", txt)
                                            put("x", nx)
                                            put("y", ny)
                                            put("w", nw)
                                            put("h", nh)
                                        })
                                    }
                                    if (fullSb.isNotEmpty()) fullSb.append("\n")
                                    fullSb.append(txt)
                                }
                            }
                            bmp.recycle()
                            recognizer.close()
                            val out = JSONObject().apply {
                                put("ok", true)
                                put("blocks", blocksArr)
                                put("fullText", fullSb.toString())
                            }
                            deliverOcrResult(reqId, out.toString())
                        }
                        .addOnFailureListener { err ->
                            bmp.recycle()
                            recognizer.close()
                            val out = JSONObject().apply {
                                put("ok", false)
                                put("error", err.message ?: "Error OCR")
                            }
                            deliverOcrResult(reqId, out.toString())
                        }
                }.onFailure { err ->
                    val out = JSONObject().apply {
                        put("ok", false)
                        put("error", err.message ?: "Error decodificando imagen")
                    }
                    deliverOcrResult(reqId, out.toString())
                }
            }
        }

        @JavascriptInterface
        fun discoverNetworkPrinters() {
            runOnUiThread { startNetworkPrinterDiscovery() }
        }

        @JavascriptInterface
        fun stopPrinterDiscovery() {
            runOnUiThread { stopNetworkPrinterDiscovery() }
        }

        @JavascriptInterface
        fun printBase64Pdf(base64: String, jobName: String, optionsJson: String) {
            ioExecutor.execute {
                runCatching {
                    val opts = if (optionsJson.isNotBlank()) JSONObject(optionsJson) else JSONObject()
                    val clean = if (base64.contains(",")) base64.substringAfter(",") else base64
                    val bytes = Base64.decode(clean, Base64.DEFAULT)
                    val dir = File(cacheDir, "print_jobs").apply { mkdirs() }
                    val safeJob = jobName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "EEnigmaPDF.pdf" }
                    val outFile = File(dir, "job_${System.currentTimeMillis()}_$safeJob")
                    outFile.writeBytes(bytes)

                    val directRaw = opts.optBoolean("directRaw", false)
                    val host = opts.optString("printerHost", "")
                    val port = opts.optInt("printerPort", 0)
                    runOnUiThread {
                        if (directRaw && host.isNotBlank() && port > 0) {
                            sendRawPdfToNetworkPrinter(outFile, host, port, safeJob, opts)
                        } else {
                            printPdfWithSystemManager(outFile, safeJob, opts)
                        }
                    }
                }.onFailure { err ->
                    runOnUiThread { toast("Error al preparar impresión: ${err.message}") }
                }
            }
        }

        @JavascriptInterface
        fun nativePdfOpenIncoming(incomingId: String): String {
            val item = incomingRegistry[incomingId]
                ?: return JSONObject().apply { put("ok", false); put("error", "Archivo entrante no encontrado") }.toString()
            if (!item.file.exists()) {
                return JSONObject().apply { put("ok", false); put("error", "Archivo no disponible") }.toString()
            }
            val sid = "inc_${System.currentTimeMillis()}_${incomingId.hashCode().toUInt()}"
            return openNativePdfFile(sid, item.file, deleteOnClose = false)
        }

        @JavascriptInterface
        fun nativePdfBeginUpload(uploadId: String): Boolean = runCatching {
            nativePdfUploadStreams.remove(uploadId)?.close()
            nativePdfUploadFiles.remove(uploadId)?.delete()
            val dir = File(cacheDir, "native_pdfs").apply { mkdirs() }
            val safe = uploadId.replace(Regex("[^a-zA-Z0-9_-]"), "_")
            val f = File(dir, "doc_$safe.pdf")
            nativePdfUploadFiles[uploadId] = f
            nativePdfUploadStreams[uploadId] = FileOutputStream(f)
            true
        }.getOrElse { false }

        @JavascriptInterface
        fun nativePdfAppendChunk(uploadId: String, base64Chunk: String): Boolean = runCatching {
            val out = nativePdfUploadStreams[uploadId] ?: return false
            val bytes = Base64.decode(base64Chunk, Base64.DEFAULT)
            out.write(bytes)
            true
        }.getOrElse { false }

        @JavascriptInterface
        fun nativePdfFinishUpload(uploadId: String): String {
            val out = nativePdfUploadStreams.remove(uploadId)
            val f = nativePdfUploadFiles.remove(uploadId)
            runCatching { out?.flush(); out?.close() }
            if (f == null || !f.exists() || f.length() == 0L) {
                runCatching { f?.delete() }
                return JSONObject().apply { put("ok", false); put("error", "Carga incompleta") }.toString()
            }
            return openNativePdfFile(uploadId, f, deleteOnClose = true)
        }

        @JavascriptInterface
        fun nativePdfClose(sessionId: String) {
            nativePdfSessions.remove(sessionId)?.closeQuietly()
            evictNativeCacheForSession(sessionId)
            runCatching { nativePdfUploadStreams.remove(sessionId)?.close() }
            runCatching { nativePdfUploadFiles.remove(sessionId)?.delete() }
        }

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
            filename.endsWith(".svg", true)  -> "image/svg+xml"
            filename.endsWith(".json", true) -> "application/json"
            filename.endsWith(".txt", true)  -> "text/plain"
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

    override fun onPause() {
        runCatching {
            if (::webView.isInitialized && isWebAppLoaded) {
                webView.evaluateJavascript(
                    "window.__EENIGMA_FLUSH_SESSION__ && window.__EENIGMA_FLUSH_SESSION__();",
                    null
                )
            }
        }
        super.onPause()
    }

    private fun purgeStaleCacheAsync(maxAgeMs: Long) {
        ioExecutor.execute {
            runCatching {
                val cutoff = System.currentTimeMillis() - maxAgeMs
                val dirs = listOf("incoming", "scans", "print_jobs", "shared", "native_pdfs")
                for (name in dirs) {
                    val dir = File(cacheDir, name)
                    if (!dir.exists() || !dir.isDirectory) continue
                    dir.listFiles()?.forEach { child ->
                        if (child.lastModified() < cutoff) {
                            runCatching { child.deleteRecursively() }
                        }
                    }
                }
                // Limpiar archivos PDF sueltos antiguos dejados en raíz de cacheDir por versiones previas
                cacheDir.listFiles()?.forEach { child ->
                    if (child.isFile && child.name.endsWith(".pdf", true) && child.lastModified() < cutoff) {
                        runCatching { child.delete() }
                    }
                }
            }
        }
    }

    override fun onDestroy() {
        stopNetworkPrinterDiscovery()
        nativePdfSessions.values.forEach { it.closeQuietly() }
        nativePdfSessions.clear()
        nativePageCache.evictAll()
        nativePdfUploadStreams.values.forEach { runCatching { it.close() } }
        nativePdfUploadStreams.clear()
        nativePdfUploadFiles.values.forEach { runCatching { it.delete() } }
        nativePdfUploadFiles.clear()
        // Purgar temporales expirados (>1 hora) de impresión/compartir antes de cerrar
        runCatching {
            val cutoff = System.currentTimeMillis() - (60L * 60L * 1000L)
            listOf("print_jobs", "shared").forEach { name ->
                File(cacheDir, name).listFiles()?.forEach { f ->
                    if (f.lastModified() < cutoff) runCatching { f.deleteRecursively() }
                }
            }
        }
        ioExecutor.shutdownNow()
        ocrExecutor.shutdownNow()
        webView.stopLoading(); webView.destroy()
        super.onDestroy()
    }
}