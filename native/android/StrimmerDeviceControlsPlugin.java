package org.blackorganization.strimmer;

import android.content.Context;
import android.media.AudioManager;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "StrimmerDeviceControls")
public class StrimmerDeviceControlsPlugin extends Plugin {
    @PluginMethod
    public void setBrightness(PluginCall call) {
        JSObject result = new JSObject();
        try {
            int value = Math.max(0, Math.min(100, call.getInt("value", 75)));
            getActivity().runOnUiThread(() -> {
                WindowManager.LayoutParams attributes = getActivity().getWindow().getAttributes();
                attributes.screenBrightness = value / 100.0f;
                getActivity().getWindow().setAttributes(attributes);
                call.resolve(result);
            });
        } catch (Exception error) {
            call.reject("Could not change Strimmer screen brightness: " + error.getMessage());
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
