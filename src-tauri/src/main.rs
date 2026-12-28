#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod device_controls;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            device_controls::set_device_brightness,
            device_controls::set_device_volume,
            device_controls::open_network_settings,\n            device_controls::open_system_settings
        ])
        .run(tauri::generate_context!())
        .expect("error while running Strimmer");
}
