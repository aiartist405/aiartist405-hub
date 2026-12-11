package com.aiartist.hub

import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** Looks for the usual causes of a slow or misbehaving tablet. Read-only: it never changes anything. */
object Health {
    private val trustedInstallers = setOf(
        "com.android.vending", "com.google.android.feedback", "com.huawei.appmarket",
        "org.fdroid.fdroid", "org.fdroid.basic", "com.aurora.store"
    )

    @Suppress("DEPRECATION")
    fun scan(ctx: Context): String {
        val pm = ctx.packageManager
        val out = JSONObject()
        out.put("uptimeHours", SystemClock.elapsedRealtime() / 3600000.0)
        out.put("patch", if (Build.VERSION.SDK_INT >= 23) Build.VERSION.SECURITY_PATCH ?: "" else "")
        out.put("android", Build.VERSION.RELEASE)

        val secure = { key: String -> try { Settings.Secure.getString(ctx.contentResolver, key) ?: "" } catch (_: Exception) { "" } }
        val pkgsIn = { s: String -> s.split(':').mapNotNull { it.substringBefore('/').takeIf { p -> p.isNotBlank() } }.toSet() }
        val access = pkgsIn(secure("enabled_accessibility_services"))
        val listeners = pkgsIn(secure("enabled_notification_listeners"))
        val imeId = secure(Settings.Secure.DEFAULT_INPUT_METHOD)
        val imePkg = imeId.substringBefore('/')
        val admins = try {
            (ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager).activeAdmins?.map { it.packageName }?.toSet() ?: emptySet()
        } catch (_: Exception) { emptySet<String>() }

        val apps = JSONArray()
        val list = try { pm.getInstalledPackages(PackageManager.GET_PERMISSIONS) } catch (_: Exception) { emptyList() }
        var userApps = 0
        var bootApps = 0
        for (p in list) {
            val ai = p.applicationInfo ?: continue
            val system = (ai.flags and (ApplicationInfo.FLAG_SYSTEM or ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0
            val pkg = p.packageName
            val perms = p.requestedPermissions?.toSet() ?: emptySet()
            val boots = "android.permission.RECEIVE_BOOT_COMPLETED" in perms
            val overlay = "android.permission.SYSTEM_ALERT_WINDOW" in perms
            val installer = try { pm.getInstallerPackageName(pkg) ?: "" } catch (_: Exception) { "" }
            val outside = !system && installer !in trustedInstallers
            val inAccess = pkg in access
            val inAdmin = pkg in admins
            val inListen = pkg in listeners
            val isIme = pkg == imePkg
            if (!system) { userApps++; if (boots) bootApps++ }
            if (system && !inAccess && !inAdmin && !inListen) continue
            val apkMB = try { File(ai.sourceDir).length() / 1048576.0 } catch (_: Exception) { 0.0 }
            apps.put(JSONObject()
                .put("pkg", pkg)
                .put("label", ai.loadLabel(pm).toString())
                .put("system", system)
                .put("installer", installer)
                .put("outside", outside)
                .put("boots", boots)
                .put("overlay", overlay)
                .put("accessibility", inAccess)
                .put("admin", inAdmin)
                .put("notifications", inListen)
                .put("keyboard", isIme)
                .put("apkMB", apkMB)
                .put("installed", p.firstInstallTime))
        }
        out.put("apps", apps)
        out.put("userApps", userApps)
        out.put("bootApps", bootApps)
        out.put("keyboard", imePkg)
        out.put("huaweiManager", pm.getLaunchIntentForPackage("com.huawei.systemmanager") != null)
        return out.toString()
    }

    fun openScanner(ctx: Context, which: String): Boolean {
        val intents = when (which) {
            "playprotect" -> listOf(
                Intent().setClassName("com.google.android.gms", "com.google.android.gms.security.settings.VerifyAppsSettingsActivity"),
                Intent("com.google.android.gms.security.settings.VERIFY_APPS_SETTINGS"),
                ctx.packageManager.getLaunchIntentForPackage("com.android.vending"))
            "huawei" -> listOf(ctx.packageManager.getLaunchIntentForPackage("com.huawei.systemmanager"))
            "accessibility" -> listOf(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            "admins" -> listOf(Intent().setClassName("com.android.settings", "com.android.settings.DeviceAdminSettings"), Intent(Settings.ACTION_SECURITY_SETTINGS))
            "notifications" -> listOf(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"))
            "keyboard" -> listOf(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
            else -> listOf(Intent(Settings.ACTION_SETTINGS))
        }
        for (i in intents) {
            if (i == null) continue
            try { ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true } catch (_: Exception) {}
        }
        return false
    }
}
