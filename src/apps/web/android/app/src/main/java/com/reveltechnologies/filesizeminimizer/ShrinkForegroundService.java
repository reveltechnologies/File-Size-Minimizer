package com.reveltechnologies.filesizeminimizer;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

public class ShrinkForegroundService extends Service {

    public static final String CHANNEL_PROGRESS_ID = "fsm_shrink_progress";
    public static final String CHANNEL_SILENT_ID = "fsm_shrink_silent";
    public static final String CHANNEL_COMPLETE_ID = "fsm_shrink_complete";

    public static final int PROGRESS_NOTIFICATION_ID = 1001;
    public static final int COMPLETE_NOTIFICATION_ID = 1002;

    public static final String ACTION_START =
        "com.reveltechnologies.filesizeminimizer.ACTION_SHRINK_START";
    public static final String ACTION_STOP =
        "com.reveltechnologies.filesizeminimizer.ACTION_SHRINK_STOP";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_STATUS = "status";
    public static final String EXTRA_PROGRESS = "progress";
    public static final String EXTRA_SHOW_NOTIFICATION = "showNotification";
    public static final String EXTRA_SILENT_TEXT = "silentText";

    private static final long WAKELOCK_TIMEOUT_MS = 30L * 60L * 1000L;
    private static volatile boolean running = false;

    private PowerManager.WakeLock wakeLock;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopServiceAndRelease();
            return START_NOT_STICKY;
        }

        String title = intent != null ? intent.getStringExtra(EXTRA_TITLE) : null;
        String status = intent != null ? intent.getStringExtra(EXTRA_STATUS) : null;
        int progress = intent != null ? intent.getIntExtra(EXTRA_PROGRESS, 0) : 0;
        boolean showNotification =
            intent == null || intent.getBooleanExtra(EXTRA_SHOW_NOTIFICATION, true);
        String silentText = intent != null ? intent.getStringExtra(EXTRA_SILENT_TEXT) : null;

        ensureChannels(this);
        Notification notification = buildProgressNotification(
            this,
            title,
            status,
            progress,
            showNotification,
            silentText
        );

        int serviceType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            : 0;
        ServiceCompat.startForeground(this, PROGRESS_NOTIFICATION_ID, notification, serviceType);
        running = true;
        acquireWakeLock();

        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        releaseWakeLock();
        super.onDestroy();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopServiceAndRelease();
        super.onTaskRemoved(rootIntent);
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void stopServiceAndRelease() {
        running = false;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        releaseWakeLock();
        stopSelf();
    }

    private void acquireWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            return;
        }
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm == null) {
            return;
        }
        wakeLock = pm.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "FileSizeMinimizer:ShrinkWakeLock"
        );
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire(WAKELOCK_TIMEOUT_MS);
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (RuntimeException ignored) {
                // Ignore if already released after timeout
            }
        }
        wakeLock = null;
    }

    public static void updateProgress(
        Context context,
        String title,
        String status,
        int progress,
        boolean showNotification,
        String silentText
    ) {
        if (!running || !showNotification) {
            return;
        }
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) {
            return;
        }
        ensureChannels(context);
        Notification notification = buildProgressNotification(
            context,
            title,
            status,
            progress,
            true,
            silentText
        );
        nm.notify(PROGRESS_NOTIFICATION_ID, notification);
    }

    public static void showCompletionNotification(
        Context context,
        String title,
        String body
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            int perm = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            );
            if (perm != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) {
            return;
        }
        ensureChannels(context);
        PendingIntent contentIntent = createLaunchIntent(context);
        int iconRes = resolveSmallIcon(context);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(
            context,
            CHANNEL_COMPLETE_ID
        )
            .setSmallIcon(iconRes)
            .setContentTitle(title != null && !title.isEmpty() ? title : context.getString(R.string.app_name))
            .setContentText(body != null ? body : "")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
            .setAutoCancel(true)
            .setContentIntent(contentIntent)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);

        nm.notify(COMPLETE_NOTIFICATION_ID, builder.build());
    }

    public static void cancelCompletionNotification(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm != null) {
            nm.cancel(COMPLETE_NOTIFICATION_ID);
        }
    }

    public static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) {
            return;
        }

        if (nm.getNotificationChannel(CHANNEL_PROGRESS_ID) == null) {
            NotificationChannel progressChannel = new NotificationChannel(
                CHANNEL_PROGRESS_ID,
                "Shrink progress",
                NotificationManager.IMPORTANCE_LOW
            );
            progressChannel.setShowBadge(false);
            progressChannel.setSound(null, null);
            progressChannel.enableVibration(false);
            nm.createNotificationChannel(progressChannel);
        }

        if (nm.getNotificationChannel(CHANNEL_SILENT_ID) == null) {
            NotificationChannel silentChannel = new NotificationChannel(
                CHANNEL_SILENT_ID,
                "Background processing",
                NotificationManager.IMPORTANCE_MIN
            );
            silentChannel.setShowBadge(false);
            silentChannel.setSound(null, null);
            silentChannel.enableVibration(false);
            nm.createNotificationChannel(silentChannel);
        }

        if (nm.getNotificationChannel(CHANNEL_COMPLETE_ID) == null) {
            NotificationChannel completeChannel = new NotificationChannel(
                CHANNEL_COMPLETE_ID,
                "Shrink complete",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            nm.createNotificationChannel(completeChannel);
        }
    }

    private static Notification buildProgressNotification(
        Context context,
        String title,
        String status,
        int progress,
        boolean showNotification,
        String silentText
    ) {
        PendingIntent contentIntent = createLaunchIntent(context);
        int iconRes = resolveSmallIcon(context);

        if (!showNotification) {
            String fallback = silentText != null && !silentText.isEmpty()
                ? silentText
                : "Running in background";
            return new NotificationCompat.Builder(context, CHANNEL_SILENT_ID)
                .setSmallIcon(iconRes)
                .setContentTitle(context.getString(R.string.app_name))
                .setContentText(fallback)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .setContentIntent(contentIntent)
                .build();
        }

        boolean indeterminate = progress < 0;
        int clamped = Math.max(0, Math.min(100, progress));
        String safeTitle = title != null && !title.isEmpty()
            ? title
            : context.getString(R.string.app_name);
        String safeStatus = status != null ? status.trim() : "";

        String contentText;
        if (indeterminate) {
            contentText = safeStatus;
        } else if (!safeStatus.isEmpty()) {
            contentText = clamped + "% · " + safeStatus;
        } else {
            contentText = clamped + "%";
        }

        return new NotificationCompat.Builder(context, CHANNEL_PROGRESS_ID)
            .setSmallIcon(iconRes)
            .setContentTitle(safeTitle)
            .setContentText(contentText)
            .setProgress(100, clamped, indeterminate)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(contentIntent)
            .build();
    }

    private static PendingIntent createLaunchIntent(Context context) {
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(context, 0, launchIntent, flags);
    }

    private static int resolveSmallIcon(Context context) {
        int icon = context.getApplicationInfo().icon;
        return icon != 0 ? icon : R.mipmap.ic_launcher;
    }
}
