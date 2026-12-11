package com.aiartist.hub

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.util.LruCache
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream

/** Serves app icons at /icon/<package name> so the web interface can show them as normal images. */
class IconHandler(private val ctx: Context) : WebViewAssetLoader.PathHandler {
    private val cache = LruCache<String, ByteArray>(300)

    override fun handle(path: String): WebResourceResponse? {
        val pkg = path.removeSuffix(".png").trim('/')
        if (pkg.isEmpty()) return null
        val bytes = cache.get(pkg) ?: try {
            val d = ctx.packageManager.getApplicationIcon(pkg)
            val size = 144
            val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val c = Canvas(bmp)
            d.setBounds(0, 0, size, size)
            d.draw(c)
            val out = ByteArrayOutputStream()
            bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
            bmp.recycle()
            out.toByteArray().also { cache.put(pkg, it) }
        } catch (_: Exception) {
            return null
        }
        val r = WebResourceResponse("image/png", null, ByteArrayInputStream(bytes))
        r.responseHeaders = mapOf("Cache-Control" to "max-age=86400")
        return r
    }
}

/** Serves files the hub saved itself (like your own background photo) at /files/<name>. */
class FilesHandler(private val ctx: Context) : WebViewAssetLoader.PathHandler {
    override fun handle(path: String): WebResourceResponse? {
        val name = path.substringBefore('?').trim('/')
        if (name.isEmpty() || name.contains("..") || name.contains('/')) return null
        val f = File(ctx.filesDir, name)
        if (!f.exists()) return null
        return WebResourceResponse("image/jpeg", null, FileInputStream(f))
    }
}
