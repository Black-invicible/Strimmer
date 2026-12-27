from pathlib import Path

root = Path(__file__).resolve().parents[1]
package_dir = root / "android" / "app" / "src" / "main" / "java" / "org" / "blackorganization" / "strimmer"
package_dir.mkdir(parents=True, exist_ok=True)
(package_dir / "StrimmerDeviceControlsPlugin.java").write_text(
    (root / "native" / "android" / "StrimmerDeviceControlsPlugin.java").read_text(encoding="utf-8"),
    encoding="utf-8",
)
(package_dir / "MainActivity.java").write_text(
    (root / "native" / "android" / "MainActivity.java").read_text(encoding="utf-8"),
    encoding="utf-8",
)
raw_dir = root / "android" / "app" / "src" / "main" / "res" / "raw"
raw_dir.mkdir(parents=True, exist_ok=True)
tone_source = root / "native" / "android" / "strimmer_message.wav"
if not tone_source.exists():
    raise SystemExit("Strimmer Android notification tone is missing from native/android.")
(raw_dir / "strimmer_message.wav").write_bytes(tone_source.read_bytes())

manifest = root / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
text = manifest.read_text(encoding="utf-8")
permissions = [
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-permission android:name="android.permission.WRITE_SETTINGS" />',
]
changed = False
for permission in permissions:
    if permission not in text:
        if not changed:
            insert_at = text.find(">", text.find("<manifest")) + 1
            text = text[:insert_at] + "\n    " + permission + text[insert_at:]
            changed = True
        else:
            text = text.replace("</manifest>", "    " + permission + "\n</manifest>")
default_channel = '<meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="strimmer_messages" />'
if default_channel not in text:
    text = text.replace("</application>", "        " + default_channel + "\n    </application>")
    changed = True
if changed:
    manifest.write_text(text, encoding="utf-8")
print("Installed Strimmer Android device controls and message notification channel.")
