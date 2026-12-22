package com.yunrc.todo;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public class ReminderWorker extends Worker {

    private static final String API_URL = "http://42.121.218.229/api/reminders/due?since=1200000";
    private static final String CHANNEL_ID = "yunrc_reminders";

    public ReminderWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            SharedPreferences prefs = ReminderPlugin.prefs(getApplicationContext());
            if (!prefs.getBoolean("bg_enabled", true)) return Result.success();
            String token = prefs.getString("token", "");
            if (token.isEmpty()) return Result.success();

            JSONArray items = fetchDue(token);
            if (items == null) return Result.retry();

            ensureChannel();
            Set<String> notified = new HashSet<>(prefs.getStringSet("notified", new HashSet<>()));
            boolean changed = false;
            for (int i = 0; i < items.length(); i++) {
                JSONObject t = items.getJSONObject(i);
                String key = t.getLong("id") + ":" + t.getLong("dueAt");
                if (notified.contains(key)) continue;
                notified.add(key);
                changed = true;
                postNotification(t.getString("title"), fmtTime(t.getLong("dueAt")), (int) t.getLong("id"));
            }
            if (changed) {
                if (notified.size() > 200) {
                    Set<String> keep = new HashSet<>();
                    int skip = notified.size() - 200;
                    int idx = 0;
                    for (String k : notified) {
                        if (idx++ >= skip) keep.add(k);
                    }
                    notified = keep;
                }
                prefs.edit().putStringSet("notified", notified).apply();
            }
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    private JSONArray fetchDue(String token) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(API_URL);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Authorization", "Bearer " + token);
            int code = conn.getResponseCode();
            if (code == 401) return new JSONArray();
            if (code != 200) return null;
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            reader.close();
            return new JSONArray(sb.toString());
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID, "日程提醒", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("云日程到期提醒");
            NotificationManager nm = (NotificationManager) getApplicationContext()
                    .getSystemService(Context.NOTIFICATION_SERVICE);
            nm.createNotificationChannel(ch);
        }
    }

    private void postNotification(String title, String when, int id) {
        Context ctx = getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33
                && ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                        != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notify)
                .setContentTitle("日程提醒")
                .setContentText(title + " · " + when)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(title + "（" + when + "）"))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true);
        try {
            NotificationManagerCompat.from(ctx).notify(id % 100000, b.build());
        } catch (SecurityException ignored) {
        }
    }

    private String fmtTime(long ms) {
        return new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date(ms));
    }
}
