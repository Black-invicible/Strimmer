package org.blackorganization.strimmer;

import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.net.Uri;
import android.provider.Settings;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "StrimmerDeviceControls")
public class StrimmerDeviceControlsPlugin extends Plugin {
    @PluginMethod
    public void openNetworkSettings(PluginCall call) {
        try {
            Intent intent;
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                intent = new Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY);
            } else {
                intent = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
            }
            getActivity().startActivity(intent);
            call.resolve(new JSObject());
        } catch (Exception error) {
            try {
                getActivity().startActivity(new Intent(Settings.ACTION_SETTINGS));
                call.resolve(new JSObject());
            } catch (Exception fallbackError) {
                call.reject("Could not open Android network settings: " + fallbackError.getMessage());
            }
        }
    }

    @PluginMethod
    public void setBrightness(PluginCall call) {
        int value = Math.max(0, Math.min(100, call.getInt("value", 75)));
        if (!Settings.System.canWrite(getContext())) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS,
                Uri.parse("package:" + getContext().getPackageName()));
            startActivityForResult(call, intent, "brightnessPermissionResult");
            return;
        }
        applyBrightness(call, value);
    }

    @ActivityCallback
    private void brightnessPermissionResult(PluginCall call, ActivityResult result) {
        if (!Settings.System.canWrite(getContext())) {
            call.reject("Allow Strimmer to modify system settings to control device brightness, then move the slider again.");
            return;
        }
        applyBrightness(call, Math.max(0, Math.min(100, call.getInt("value", 75))));
    }

    private void applyBrightness(PluginCall call, int value) {
        try {
            int systemValue = Math.round(value * 255.0f / 100.0f);
            boolean saved = Settings.System.putInt(getContext().getContentResolver(),
                Settings.System.SCREEN_BRIGHTNESS, systemValue);
            if (!saved) {
                call.reject("Android did not accept the system brightness setting.");
                return;
            }
            getActivity().runOnUiThread(() -> {
                WindowManager.LayoutParams attributes = getActivity().getWindow().getAttributes();
                attributes.screenBrightness = -1.0f;
                getActivity().getWindow().setAttributes(attributes);
                call.resolve(new JSObject());
            });
        } catch (Exception error) {
            call.reject("Could not change device screen brightness: " + error.getMessage());
        }
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        try {
            int value = Math.max(0, Math.min(100, call.getInt("value", 60)));
            AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (audio == null) {
                call.reject("Android audio service is unavailable.");
                return;
            }
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int target = Math.round(max * value / 100.0f);
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
            call.resolve();
        } catch (SecurityException error) {
            call.reject("Android did not allow changing media volume: " + error.getMessage());
        } catch (Exception error) {
            call.reject("Could not change device media volume: " + error.getMessage());
        }
    }
}
