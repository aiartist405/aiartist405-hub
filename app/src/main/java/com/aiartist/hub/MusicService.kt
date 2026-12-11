package com.aiartist.hub

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.net.wifi.WifiManager
import android.os.IBinder
import android.os.PowerManager

/** Keeps Hub alive while music plays with the screen off, and shows play/pause/skip in the notification bar. */
class MusicService : Service() {
    private var wake: PowerManager.WakeLock? = null
    private var wifi: WifiManager.WifiLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_TOGGLE -> { MainActivity.current?.js("window.hubMedia && window.hubMedia('toggle')"); return START_NOT_STICKY }
            ACTION_NEXT -> { MainActivity.current?.js("window.hubMedia && window.hubMedia('next')"); return START_NOT_STICKY }
            ACTION_PREV -> { MainActivity.current?.js("window.hubMedia && window.hubMedia('prev')"); return START_NOT_STICKY }
            ACTION_STOP -> {
                MainActivity.current?.js("window.hubMedia && window.hubMedia('pause')")
                stopSelf(); return START_NOT_STICKY
            }
        }
        val playing = intent?.getBooleanExtra("playing", false) ?: false
        val title = intent?.getStringExtra("title") ?: "Hub music"
        val artist = intent?.getStringExtra("artist") ?: ""
        startForeground(NOTE_ID, build(playing, title, artist))
        if (playing) hold() else release()
        return START_NOT_STICKY
    }

    private fun pi(action: String, code: Int): PendingIntent =
        PendingIntent.getService(this, code, Intent(this, MusicService::class.java).setAction(action),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun build(playing: Boolean, title: String, artist: String): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(CHANNEL) == null) {
            val ch = NotificationChannel(CHANNEL, "Music", NotificationManager.IMPORTANCE_LOW)
            ch.setShowBadge(false)
            nm.createNotificationChannel(ch)
        }
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        fun action(icon: Int, label: String, p: PendingIntent) =
            Notification.Action.Builder(Icon.createWithResource(this, icon), label, p).build()
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_note)
            .setContentTitle(title)
            .setContentText(artist)
            .setContentIntent(open)
            .setOngoing(playing)
            .setShowWhen(false)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setDeleteIntent(pi(ACTION_STOP, 4))
            .addAction(action(R.drawable.ic_prev, "Previous", pi(ACTION_PREV, 1)))
            .addAction(action(if (playing) R.drawable.ic_pause else R.drawable.ic_play, if (playing) "Pause" else "Play", pi(ACTION_TOGGLE, 2)))
            .addAction(action(R.drawable.ic_next, "Next", pi(ACTION_NEXT, 3)))
            .setStyle(Notification.MediaStyle().setShowActionsInCompactView(0, 1, 2))
            .build()
    }

    @Suppress("DEPRECATION")
    private fun hold() {
        if (wake == null) {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hub:music").apply { setReferenceCounted(false) }
        }
        if (wifi == null) {
            val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            wifi = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "hub:music").apply { setReferenceCounted(false) }
        }
        try { wake?.acquire(4 * 60 * 60 * 1000L) } catch (_: Exception) {}
        try { wifi?.acquire() } catch (_: Exception) {}
    }

    private fun release() {
        try { if (wake?.isHeld == true) wake?.release() } catch (_: Exception) {}
        try { if (wifi?.isHeld == true) wifi?.release() } catch (_: Exception) {}
    }

    override fun onDestroy() {
        release()
        super.onDestroy()
    }

    companion object {
        const val CHANNEL = "hub_music"
        const val NOTE_ID = 7
        const val ACTION_TOGGLE = "hub.toggle"
        const val ACTION_NEXT = "hub.next"
        const val ACTION_PREV = "hub.prev"
        const val ACTION_STOP = "hub.stop"
    }
}
