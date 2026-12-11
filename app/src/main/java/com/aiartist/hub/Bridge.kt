package com.aiartist.hub

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.input.InputManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Environment
import android.os.StatFs
import android.provider.Settings
import android.view.InputDevice
import android.webkit.JavascriptInterface
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class Bridge(private val act: MainActivity) {

    @JavascriptInterface
    fun apps(): String {
        val pm = act.packageManager
        val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val list = pm.queryIntentActivities(i, 0)
        val seen = HashSet<String>()
        val arr = JSONArray()
        list.map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
            .filter { it.first != act.packageName }
            .sortedBy { it.second.lowercase() }
            .forEach { (pkg, label) ->
                if (seen.add(pkg)) arr.put(JSONObject().put("pkg", pkg).put("label", label))
            }
        return arr.toString()
    }

    @JavascriptInterface
    fun launch(pkg: String): Boolean {
        val i = act.packageManager.getLaunchIntentForPackage(pkg) ?: return false
        act.main.post {
            try { act.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
        }
        return true
    }

    @JavascriptInterface
    fun hasApp(pkg: String): Boolean = try {
        act.packageManager.getPackageInfo(pkg, 0); true
    } catch (_: Exception) { false }

    @JavascriptInterface
    fun openIn(pkg: String, url: String): Boolean {
        val i = Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (i.resolveActivity(act.packageManager) == null) return launch(pkg)
        act.main.post { try { act.startActivity(i) } catch (_: Exception) { launch(pkg) } }
        return true
    }

    @JavascriptInterface
    fun appInfo(pkg: String) {
        act.main.post {
            try {
                act.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg"))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: Exception) {}
        }
    }

    @JavascriptInterface
    fun openSettings(which: String) {
        val action = when (which) {
            "home" -> Settings.ACTION_HOME_SETTINGS
            "defaults" -> Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS
            "battery" -> Intent.ACTION_POWER_USAGE_SUMMARY
            "storage" -> Settings.ACTION_INTERNAL_STORAGE_SETTINGS
            "wifi" -> Settings.ACTION_WIFI_SETTINGS
            "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
            "display" -> Settings.ACTION_DISPLAY_SETTINGS
            else -> Settings.ACTION_SETTINGS
        }
        act.main.post {
            try { act.startActivity(Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            catch (_: Exception) {
                val fallback = if (which == "home") Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS else Settings.ACTION_SETTINGS
                try { act.startActivity(Intent(fallback).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                catch (_: Exception) {
                    try { act.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
                }
            }
        }
    }

    @JavascriptInterface
    fun isDefaultHome(): Boolean {
        val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val r = act.packageManager.resolveActivity(i, 0) ?: return false
        return r.activityInfo?.packageName == act.packageName
    }

    private fun memInfo(): ActivityManager.MemoryInfo {
        val am = act.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val mi = ActivityManager.MemoryInfo()
        am.getMemoryInfo(mi)
        return mi
    }

    @JavascriptInterface
    fun stats(): String {
        val mi = memInfo()
        val st = StatFs(Environment.getDataDirectory().path)
        val bat = act.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = bat?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = bat?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val status = bat?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val temp = bat?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
        val health = bat?.getIntExtra(BatteryManager.EXTRA_HEALTH, 0) ?: 0
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
        val healthText = when (health) {
            BatteryManager.BATTERY_HEALTH_GOOD -> "Good"
            BatteryManager.BATTERY_HEALTH_OVERHEAT -> "Overheating"
            BatteryManager.BATTERY_HEALTH_DEAD -> "Worn out"
            BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "Over voltage"
            BatteryManager.BATTERY_HEALTH_COLD -> "Cold"
            else -> "Unknown"
        }
        return JSONObject()
            .put("memTotal", mi.totalMem)
            .put("memAvail", mi.availMem)
            .put("lowMemory", mi.lowMemory)
            .put("storageTotal", st.totalBytes)
            .put("storageFree", st.availableBytes)
            .put("battery", if (level >= 0) level * 100 / scale else -1)
            .put("charging", charging)
            .put("tempC", temp / 10.0)
            .put("health", healthText)
            .put("model", android.os.Build.MODEL)
            .put("android", android.os.Build.VERSION.RELEASE)
            .toString()
    }

    @JavascriptInterface
    fun boost(id: String) {
        act.pool.execute {
            val before = memInfo().availMem
            val am = act.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val pm = act.packageManager
            val pkgs = HashSet<String>()
            pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
                .forEach { pkgs.add(it.activityInfo.packageName) }
            try { am.runningAppProcesses?.forEach { p -> p.pkgList?.forEach { pkgs.add(it) } } } catch (_: Exception) {}
            pkgs.remove(act.packageName)
            var closed = 0
            for (p in pkgs) {
                try { am.killBackgroundProcesses(p); closed++ } catch (_: Exception) {}
            }
            try { act.cacheDir.listFiles()?.filter { it.name != "camera" && it.isFile }?.forEach { it.delete() } } catch (_: Exception) {}
            System.gc()
            Thread.sleep(1500)
            val after = memInfo().availMem
            val freed = ((after - before) / (1024 * 1024)).coerceAtLeast(0)
            act.callback(id, JSONObject().put("freedMB", freed).put("checked", closed).toString())
        }
    }

    @JavascriptInterface
    fun http(id: String, method: String, url: String, headers: String, body: String) {
        act.pool.execute {
            val out = JSONObject()
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                c.requestMethod = method
                val local = url.startsWith("http://")
                c.connectTimeout = if (local) 4000 else 15000
                c.readTimeout = if (local) 6000 else 90000
                val h = if (headers.isNotBlank()) JSONObject(headers) else JSONObject()
                h.keys().forEach { k -> c.setRequestProperty(k, h.getString(k)) }
                if (body.isNotEmpty() && method != "GET") {
                    c.doOutput = true
                    c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                }
                val code = c.responseCode
                val stream = if (code >= 400) c.errorStream else c.inputStream
                val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
                out.put("status", code).put("body", text)
                c.disconnect()
            } catch (e: Exception) {
                out.put("status", 0).put("body", "").put("error", e.message ?: e.javaClass.simpleName)
            }
            act.callback(id, out.toString())
        }
    }

    @JavascriptInterface
    fun healthScan(id: String) {
        act.pool.execute {
            val r = try { Health.scan(act) } catch (e: Exception) { JSONObject().put("error", e.message ?: "Scan failed").toString() }
            act.callback(id, r)
        }
    }

    @JavascriptInterface
    fun openScanner(which: String) { act.main.post { Health.openScanner(act, which) } }

    @JavascriptInterface
    fun clearWebCache() { act.main.post { try { act.web.clearCache(true) } catch (_: Exception) {} } }

    @JavascriptInterface
    fun keepAwake(on: Boolean) = act.keepAwake(on)

    @JavascriptInterface
    fun mediaState(playing: Boolean, title: String, artist: String) {
        act.main.post {
            try {
                val i = Intent(act, MusicService::class.java)
                    .putExtra("playing", playing).putExtra("title", title).putExtra("artist", artist)
                act.startForegroundService(i)
            } catch (_: Exception) {}
        }
    }

    @JavascriptInterface
    fun pick(id: String, purpose: String, camera: Boolean) = act.pick(id, purpose, camera)

    @JavascriptInterface
    fun controllers(): String {
        val arr = JSONArray()
        val im = act.getSystemService(Context.INPUT_SERVICE) as InputManager
        for (devId in im.inputDeviceIds) {
            val d = im.getInputDevice(devId) ?: continue
            val s = d.sources
            val pad = (s and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD ||
                    (s and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
            if (pad && !d.isVirtual) arr.put(d.name)
        }
        return arr.toString()
    }

    @JavascriptInterface
    fun openGame(url: String, orientation: String) = GameActivity.open(act, url, orientation)

    @JavascriptInterface
    fun toast(msg: String) {
        act.main.post { Toast.makeText(act, msg, Toast.LENGTH_SHORT).show() }
    }

    @JavascriptInterface
    fun version(): String = try {
        act.packageManager.getPackageInfo(act.packageName, 0).versionName ?: "1.0"
    } catch (_: Exception) { "1.0" }
}
