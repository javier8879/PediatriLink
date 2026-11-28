package es.medicitas.paciente;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Servicio en primer plano que consulta la API cada 30 s y publica en la
 * barra de Android los mensajes de chat nuevos. Permite recibir avisos con
 * la app en segundo plano o cerrada sin depender de FCM.
 */
public class MessagePollService extends Service {
    private static final String TAG = "MediCitasPoll";
    private static final String CHANNEL_MESSAGES = "medicitas_messages_v1";
    private static final String CHANNEL_SERVICE = "medicitas_service_v1";
    private static final int SERVICE_NOTIFICATION_ID = 900001;
    private static final int POLL_SECONDS = 30;
    private static final String COLOR = "#4F8CFF";

    private ScheduledExecutorService executor;
    private final Set<Integer> seen = new HashSet<>();
    private boolean initialized = false;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannels();
        try {
            startForeground(SERVICE_NOTIFICATION_ID, serviceNotification());
        } catch (Exception e) {
            Log.w(TAG, "startForeground", e);
        }
        executor = Executors.newSingleThreadScheduledExecutor();
        executor.scheduleWithFixedDelay(this::poll, 2, POLL_SECONDS, TimeUnit.SECONDS);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (executor != null) executor.shutdownNow();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("CapacitorStorage", MODE_PRIVATE);
    }

    private void createChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;

        NotificationChannel messages = new NotificationChannel(
                CHANNEL_MESSAGES, "Mensajes", NotificationManager.IMPORTANCE_HIGH);
        messages.setDescription("Mensajes de tus consultas");
        messages.enableVibration(true);
        messages.enableLights(true);
        messages.setLightColor(Color.parseColor(COLOR));
        try {
            Uri sound = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://"
                    + getPackageName() + "/raw/medicitas_notification");
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            messages.setSound(sound, attrs);
        } catch (Exception ignored) {
        }
        manager.createNotificationChannel(messages);

        NotificationChannel service = new NotificationChannel(
                CHANNEL_SERVICE, "Servicio de avisos", NotificationManager.IMPORTANCE_LOW);
        service.setDescription("Mantiene activos los avisos de mensajes");
        service.setShowBadge(false);
        manager.createNotificationChannel(service);
    }

    private PendingIntent openApp(int requestCode) {
        Intent intent = new Intent(this, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(this, requestCode, intent, flags);
    }

    private Notification serviceNotification() {
        return new NotificationCompat.Builder(this, CHANNEL_SERVICE)
                .setSmallIcon(R.drawable.ic_stat_medicitas)
                .setColor(Color.parseColor(COLOR))
                .setContentTitle("MediCitas")
                .setContentText("Avisos de mensajes activos")
                .setContentIntent(openApp(0))
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build();
    }

    private void poll() {
        try {
            SharedPreferences preferences = prefs();
            String token = preferences.getString("medicitas.native.token", null);
            String apiBase = preferences.getString("medicitas.native.apiBase", null);
            if (token == null || token.isEmpty() || apiBase == null || apiBase.isEmpty()) return;

            String base = apiBase.endsWith("/") ? apiBase.substring(0, apiBase.length() - 1) : apiBase;
            HttpURLConnection connection =
                    (HttpURLConnection) new URL(base + "/notifications").openConnection();
            connection.setRequestMethod("GET");
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("Authorization", "Bearer " + token);
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);

            int code = connection.getResponseCode();
            if (code == 401 || code == 403) {
                connection.disconnect();
                preferences.edit()
                        .remove("medicitas.native.token")
                        .remove("medicitas.native.apiBase")
                        .apply();
                return;
            }
            if (code != 200) {
                connection.disconnect();
                return;
            }

            InputStream input = connection.getInputStream();
            BufferedReader reader = new BufferedReader(new InputStreamReader(input));
            StringBuilder builder = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) builder.append(line);
            reader.close();
            connection.disconnect();

            JSONObject root = new JSONObject(builder.toString());
            JSONArray list = root.optJSONArray("notifications");
            if (list == null) return;

            Set<Integer> current = new HashSet<>();
            for (int i = 0; i < list.length(); i++) {
                JSONObject item = list.optJSONObject(i);
                if (item == null) continue;
                int id = item.optInt("id", 0);
                if (id == 0) continue;
                if (item.optBoolean("read", false)) continue;
                if (!"message".equals(item.optString("type", ""))) continue;
                current.add(id);
                if (initialized && !seen.contains(id)) {
                    showMessage(item.optString("title", "Nuevo mensaje"),
                            item.optString("body", ""), id);
                }
            }
            seen.clear();
            seen.addAll(current);
            initialized = true;
        } catch (Exception e) {
            Log.w(TAG, "poll", e);
        }
    }

    private void showMessage(String title, String body, int id) {
        // Si la app esta en primer plano, el WebView ya muestra su aviso.
        if (MainActivity.visible) return;
        Notification notification = new NotificationCompat.Builder(this, CHANNEL_MESSAGES)
                .setSmallIcon(R.drawable.ic_stat_medicitas)
                .setColor(Color.parseColor(COLOR))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setContentIntent(openApp(id))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .build();
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(id, notification);
    }
}
