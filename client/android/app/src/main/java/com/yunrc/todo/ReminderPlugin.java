package com.yunrc.todo;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "ReminderPlugin")
public class ReminderPlugin extends Plugin {

    public static final String PREFS = "yunrc_prefs";
    public static final String WORK_NAME = "yunrc_reminders";

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void storeToken(PluginCall call) {
        String token = call.getString("token", "");
        prefs(getContext()).edit().putString("token", token).apply();
        call.resolve();
    }

    @PluginMethod
    public void start(PluginCall call) {
        prefs(getContext()).edit().putBoolean("bg_enabled", true).apply();
        schedule(getContext());
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        prefs(getContext()).edit().putBoolean("bg_enabled", false).apply();
        WorkManager.getInstance(getContext()).cancelUniqueWork(WORK_NAME);
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        boolean enabled = prefs(getContext()).getBoolean("bg_enabled", true);
        JSObject ret = new JSObject();
        ret.put("enabled", enabled);
        ret.put("platform", "android");
        call.resolve(ret);
    }

    @PluginMethod
    public void getVersion(PluginCall call) {
        try {
            PackageInfo pi = getContext().getPackageManager()
                    .getPackageInfo(getContext().getPackageName(), 0);
            JSObject ret = new JSObject();
            ret.put("version", pi.versionName);
            ret.put("code", (int) pi.getLongVersionCode());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("无法获取版本号", e);
        }
    }

    public static void schedule(Context ctx) {
        if (!prefs(ctx).getBoolean("bg_enabled", true)) return;
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(ReminderWorker.class, 15, TimeUnit.MINUTES)
                .setInitialDelay(1, TimeUnit.MINUTES)
                .build();
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(
                WORK_NAME, ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE, req);
    }
}
