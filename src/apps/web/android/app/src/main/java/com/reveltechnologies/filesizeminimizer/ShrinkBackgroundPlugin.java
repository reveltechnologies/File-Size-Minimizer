package com.reveltechnologies.filesizeminimizer;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "ShrinkBackground",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class ShrinkBackgroundPlugin extends Plugin {

    private final Object stateLock = new Object();
    private boolean appInForeground = true;
    private boolean sessionActive = false;
    private String latestTitle = "";
    private String latestStatus = "";
    private int latestProgress = 0;
    private boolean latestShowNotification = true;
    private String latestSilentText = "";

    @Override
    public void load() {
        super.load();
        synchronized (stateLock) {
            appInForeground = isActivityInForeground();
        }
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        synchronized (stateLock) {
            appInForeground = true;
        }
        Context context = getContext();
        if (context != null) {
            stopForegroundService(context);
            ShrinkForegroundService.cancelCompletionNotification(context);
        }
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        boolean shouldStart;
        synchronized (stateLock) {
            appInForeground = false;
            shouldStart = sessionActive;
        }
        Context context = getContext();
        if (context != null && shouldStart) {
            startForegroundService(context);
        }
    }

    private boolean isActivityInForeground() {
        AppCompatActivity activity = getActivity();
        if (activity == null) {
            return appInForeground;
        }
        return activity.getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED);
    }

    @PluginMethod
    public void checkNotificationPermission(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            result.put("granted", true);
            call.resolve(result);
            return;
        }
        result.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }

        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }

        requestPermissionForAlias("notifications", call, "notificationsPermissionCallback");
    }

    @PermissionCallback
    private void notificationsPermissionCallback(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }

        String title = call.getString("title", "");
        String status = call.getString("status", "");
        int progress = call.getInt("progress", 0);
        boolean showNotification = call.getBoolean("showNotification", true);
        String silentText = call.getString("silentText", "");

        boolean inForeground;
        synchronized (stateLock) {
            latestTitle = title;
            latestStatus = status;
            latestProgress = progress;
            latestShowNotification = showNotification;
            latestSilentText = silentText;
            sessionActive = true;
            inForeground = isActivityInForeground();
            appInForeground = inForeground;
        }

        if (!inForeground) {
            startForegroundService(context);
        }
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }

        String title = call.getString("title", "");
        String status = call.getString("status", "");
        int progress = call.getInt("progress", 0);
        boolean showNotification = call.getBoolean("showNotification", true);
        String silentText = call.getString("silentText", "");

        boolean shouldUpdate;
        synchronized (stateLock) {
            latestTitle = title;
            latestStatus = status;
            latestProgress = progress;
            latestShowNotification = showNotification;
            latestSilentText = silentText;
            shouldUpdate = sessionActive && !appInForeground;
        }

        if (shouldUpdate) {
            ShrinkForegroundService.updateProgress(
                context,
                title,
                status,
                progress,
                showNotification,
                silentText
            );
        }
        call.resolve();
    }

    @PluginMethod
    public void finish(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }

        boolean inForeground;
        synchronized (stateLock) {
            sessionActive = false;
            inForeground = isActivityInForeground();
            appInForeground = inForeground;
        }

        stopForegroundService(context);

        boolean showNotification = call.getBoolean("showNotification", true);
        if (showNotification && !inForeground) {
            String title = call.getString("title", "");
            String body = call.getString("body", "");
            ShrinkForegroundService.showCompletionNotification(context, title, body);
        }

        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        synchronized (stateLock) {
            sessionActive = false;
        }
        Context context = getContext();
        if (context != null) {
            stopForegroundService(context);
        }
        call.resolve();
    }

    private void startForegroundService(Context context) {
        String title;
        String status;
        int progress;
        boolean showNotification;
        String silentText;
        synchronized (stateLock) {
            if (!sessionActive || appInForeground) {
                return;
            }
            title = latestTitle;
            status = latestStatus;
            progress = latestProgress;
            showNotification = latestShowNotification;
            silentText = latestSilentText;
        }

        Intent intent = new Intent(context, ShrinkForegroundService.class);
        intent.setAction(ShrinkForegroundService.ACTION_START);
        intent.putExtra(ShrinkForegroundService.EXTRA_TITLE, title);
        intent.putExtra(ShrinkForegroundService.EXTRA_STATUS, status);
        intent.putExtra(ShrinkForegroundService.EXTRA_PROGRESS, progress);
        intent.putExtra(ShrinkForegroundService.EXTRA_SHOW_NOTIFICATION, showNotification);
        intent.putExtra(ShrinkForegroundService.EXTRA_SILENT_TEXT, silentText);

        try {
            ContextCompat.startForegroundService(context, intent);
        } catch (IllegalStateException ignored) {
            // Avoid crashing if background service start is restricted by OS state
        }
    }

    private void stopForegroundService(Context context) {
        Intent stopIntent = new Intent(context, ShrinkForegroundService.class);
        stopIntent.setAction(ShrinkForegroundService.ACTION_STOP);
        context.stopService(stopIntent);
    }
}
