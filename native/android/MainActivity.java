package org.blackorganization.strimmer;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public static final String STRIMMER_MESSAGE_CHANNEL = "strimmer_messages";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StrimmerDeviceControlsPlugin.class);
        super.onCreate(savedInstanceState);
        createStrimmerMessageChannel();
    }

    private void createStrimmerMessageChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null || manager.getNotificationChannel(STRIMMER_MESSAGE_CHANNEL) != null) return;
        Uri sound = Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.strimmer_message);
        AudioAttributes audio = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        NotificationChannel channel = new NotificationChannel(
            STRIMMER_MESSAGE_CHANNEL,
            "Strimmer messages",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("New private messages and important Strimmer activity.");
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] {0, 180, 90, 180});
        channel.setSound(sound, audio);
        manager.createNotificationChannel(channel);
    }
}
