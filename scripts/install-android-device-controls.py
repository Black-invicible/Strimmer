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
manifest = root / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
text = manifest.read_text(encoding="utf-8")
permission = '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />'
if permission not in text:
    text = text.replace("<manifest", "<manifest", 1)
    insert_at = text.find(">", text.find("<manifest")) + 1
    text = text[:insert_at] + "\n    " + permission + text[insert_at:]
    manifest.write_text(text, encoding="utf-8")
print("Installed Strimmer Android brightness and media-volume controls.")
