package com.reveltechnologies.filesizeminimizer;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.content.ContextCompat;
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

        Intent intent = new Intent(context, ShrinkForegroundService.class);
        intent.setAction(ShrinkForegroundService.ACTION_START);
        intent.putExtra(ShrinkForegroundService.EXTRA_TITLE, title);
        intent.putExtra(ShrinkForegroundService.EXTRA_STATUS, status);
        intent.putExtra(ShrinkForegroundService.EXTRA_PROGRESS, progress);
        intent.putExtra(ShrinkForegroundService.EXTRA_SHOW_NOTIFICATION, showNotification);
        intent.putExtra(ShrinkForegroundService.EXTRA_SILENT_TEXT, silentText);

        ContextCompat.startForegroundService(context, intent);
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

        ShrinkForegroundService.updateProgress(
            context,
            title,
            status,
            progress,
            showNotification,
            silentText
        );
        call.resolve();
    }

    @PluginMethod
    public void finish(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }

        stopForegroundService(context);

        boolean showNotification = call.getBoolean("showNotification", true);
        if (showNotification) {
            String title = call.getString("title", "");
            String body = call.getString("body", "");
            ShrinkForegroundService.showCompletionNotification(context, title, body);
        }

        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Context context = getContext();
        if (context != null) {
            stopForegroundService(context);
        }
        call.resolve();
    }

    private void stopForegroundService(Context context) {
        Intent stopIntent = new Intent(context, ShrinkForegroundService.class);
        stopIntent.setAction(ShrinkForegroundService.ACTION_STOP);
        context.stopService(stopIntent);
    }
}
