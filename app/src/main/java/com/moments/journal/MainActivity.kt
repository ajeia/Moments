package com.moments.journal

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.updatePadding
import androidx.webkit.ServiceWorkerClientCompat
import androidx.webkit.ServiceWorkerControllerCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import java.io.File

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingBackupContent: String? = null

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback ?: return@registerForActivityResult
            filePathCallback = null
            if (result.resultCode != RESULT_OK || result.data == null) {
                callback.onReceiveValue(null)
                return@registerForActivityResult
            }
            val data = result.data!!
            val clipData = data.clipData
            val uris = if (clipData != null && clipData.itemCount > 0) {
                Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
            } else if (data.data != null) {
                arrayOf(data.data!!)
            } else {
                null
            }
            callback.onReceiveValue(uris)
        }

    private val createBackupLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
            val content = pendingBackupContent
            pendingBackupContent = null
            if (uri != null && content != null) {
                try {
                    contentResolver.openOutputStream(uri)?.use { stream ->
                        stream.write(content.toByteArray(Charsets.UTF_8))
                    }
                } catch (_: Exception) {
                }
            }
        }

    private fun guessMimeAndEncoding(path: String): Pair<String, String?> {
        val lower = path.lowercase()
        return when {
            lower.endsWith(".html") || lower.endsWith(".htm") -> "text/html" to "UTF-8"
            lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript" to "UTF-8"
            lower.endsWith(".css") -> "text/css" to "UTF-8"
            lower.endsWith(".svg") -> "image/svg+xml" to "UTF-8"
            lower.endsWith(".json") -> "application/json" to "UTF-8"
            lower.endsWith(".webmanifest") -> "application/manifest+json" to "UTF-8"
            lower.endsWith(".txt") -> "text/plain" to "UTF-8"
            lower.endsWith(".png") -> "image/png" to null
            lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg" to null
            lower.endsWith(".webp") -> "image/webp" to null
            lower.endsWith(".gif") -> "image/gif" to null
            lower.endsWith(".ico") -> "image/x-icon" to null
            lower.endsWith(".woff2") -> "font/woff2" to null
            lower.endsWith(".woff") -> "font/woff" to null
            else -> "application/octet-stream" to null
        }
    }

    private fun interceptAppAsset(url: Uri): WebResourceResponse? {
        if (url.host != "appassets.androidplatform.net") {
            return null
        }

        val noCacheHeaders = mapOf(
            "Cache-Control" to "no-store, no-cache, must-revalidate"
        )
        val rawPath = url.path ?: "/"

        if (rawPath == "/registerSW.js") {
            return WebResourceResponse(
                "application/javascript",
                "UTF-8",
                200,
                "OK",
                noCacheHeaders,
                ByteArrayInputStream("/* ServiceWorker disabled in Android WebView */".toByteArray(Charsets.UTF_8))
            )
        }

        if (rawPath == "/sw.js") {
            val unregisterSw = """
                self.addEventListener('install', () => self.skipWaiting());
                self.addEventListener('activate', (event) => {
                  event.waitUntil(
                    caches.keys()
                      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
                      .then(() => self.registration.unregister())
                      .then(() => self.clients.matchAll({ type: 'window' }))
                      .then((clients) => clients.forEach((client) => client.navigate(client.url)))
                  );
                });
            """.trimIndent()
            return WebResourceResponse(
                "application/javascript",
                "UTF-8",
                200,
                "OK",
                noCacheHeaders,
                ByteArrayInputStream(unregisterSw.toByteArray(Charsets.UTF_8))
            )
        }

        val normalized = rawPath.trimStart('/').ifEmpty { "index.html" }
        val isSpaRoute = !normalized.substringAfterLast('/').contains('.')
        val assetPath = if (isSpaRoute) "index.html" else normalized

        if (assetPath.contains("..")) {
            return WebResourceResponse(
                "text/plain",
                "UTF-8",
                403,
                "Forbidden",
                noCacheHeaders,
                ByteArrayInputStream("Forbidden".toByteArray(Charsets.UTF_8))
            )
        }

        return try {
            val stream = assets.open(assetPath)
            val (mimeType, encoding) = guessMimeAndEncoding(assetPath)
            WebResourceResponse(
                mimeType,
                encoding,
                200,
                "OK",
                noCacheHeaders,
                stream
            )
        } catch (e: Exception) {
            if (assetPath == "index.html") {
                val rootAssets = try {
                    assets.list("")?.joinToString(", ")?.ifBlank { "пусто" } ?: "null"
                } catch (_: Exception) {
                    "ошибка чтения"
                }
                val fallbackHtml = """
                    <!doctype html>
                    <html lang="ru">
                      <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Мой архив</title></head>
                      <body style="font-family:sans-serif;padding:24px;background:#FEFDF9;color:#232642;line-height:1.5;">
                        <h2>Мой архив</h2>
                        <p>Веб-файлы приложения не найдены в <code>app/src/main/assets/</code>.</p>
                        <p style="font-size:13px;color:#5D6182;">Содержимое assets: ${rootAssets}</p>
                        <p style="font-size:13px;color:#5D6182;">Ошибка: ${e.message ?: e.javaClass.simpleName}</p>
                      </body>
                    </html>
                """.trimIndent()
                WebResourceResponse(
                    "text/html",
                    "UTF-8",
                    200,
                    "OK",
                    noCacheHeaders,
                    ByteArrayInputStream(fallbackHtml.toByteArray(Charsets.UTF_8))
                )
            } else {
                WebResourceResponse(
                    "text/plain",
                    "UTF-8",
                    404,
                    "Not Found",
                    noCacheHeaders,
                    ByteArrayInputStream("Not Found".toByteArray(Charsets.UTF_8))
                )
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }

        val container = FrameLayout(this).apply {
            setBackgroundColor(0xFFFEFDF9.toInt())
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            overScrollMode = WebView.OVER_SCROLL_NEVER
        }

        container.addView(webView)
        setContentView(container)

        ViewCompat.setOnApplyWindowInsetsListener(container) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.updatePadding(
                left = insets.left,
                top = insets.top,
                right = insets.right,
                bottom = insets.bottom
            )
            WindowInsetsCompat.CONSUMED
        }

        if (WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE)) {
            ServiceWorkerControllerCompat.getInstance().setServiceWorkerClient(
                object : ServiceWorkerClientCompat() {
                    override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? {
                        return interceptAppAsset(request.url)
                    }
                }
            )
        }

        webView.clearCache(true)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            mediaPlaybackRequiresUserGesture = false
        }

        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return interceptAppAsset(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url
                if (url.host == "appassets.androidplatform.net") {
                    return false
                }
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } catch (_: Exception) {
                    false
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                val intent = try {
                    fileChooserParams?.createIntent()
                } catch (_: Exception) {
                    null
                } ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "image/*"
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){return window.__handleAndroidBack ? window.__handleAndroidBack() === true : false;})()"
                ) { result ->
                    if (result == "true") {
                        return@evaluateJavascript
                    }
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        finish()
                    }
                }
            }
        })

        webView.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun saveBackup(filename: String, jsonContent: String) {
            runOnUiThread {
                pendingBackupContent = jsonContent
                createBackupLauncher.launch(filename)
            }
        }

        @JavascriptInterface
        fun openFile(filename: String, mimeType: String, base64Content: String) {
            runOnUiThread {
                try {
                    val bytes = Base64.decode(base64Content, Base64.DEFAULT)
                    val dir = File(cacheDir, "attachments").apply { mkdirs() }
                    val safeName = filename.replace(Regex("[^a-zA-Z0-9._\\-а-яА-ЯёЁ ]"), "_")
                    val outFile = File(dir, safeName.ifBlank { "attachment" })
                    outFile.writeBytes(bytes)
                    val uri = FileProvider.getUriForFile(
                        this@MainActivity,
                        "${packageName}.fileprovider",
                        outFile
                    )
                    val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(uri, mimeType.ifBlank { "*/*" })
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(viewIntent, filename))
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun shareFile(filename: String, mimeType: String, base64Content: String) {
            runOnUiThread {
                try {
                    val bytes = Base64.decode(base64Content, Base64.DEFAULT)
                    val dir = File(cacheDir, "attachments").apply { mkdirs() }
                    val safeName = filename.replace(Regex("[^a-zA-Z0-9._\\-а-яА-ЯёЁ ]"), "_")
                    val outFile = File(dir, safeName.ifBlank { "export" })
                    outFile.writeBytes(bytes)
                    val uri = FileProvider.getUriForFile(
                        this@MainActivity,
                        "${packageName}.fileprovider",
                        outFile
                    )
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = mimeType.ifBlank { "*/*" }
                        putExtra(Intent.EXTRA_STREAM, uri)
                        putExtra(Intent.EXTRA_SUBJECT, filename)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(shareIntent, filename))
                } catch (_: Exception) {
                }
            }
        }
    }
}
