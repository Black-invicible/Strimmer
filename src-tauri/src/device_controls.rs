#[tauri::command]
pub fn set_device_brightness(value: u8) -> Result<(), String> {
    let value = value.min(100);
    #[cfg(target_os = "windows")]
    {
        let script = format!(
            "$targets = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop; if (-not $targets) {{ throw 'No brightness-capable built-in display was found.' }}; $targets | ForEach-Object {{ Invoke-CimMethod -InputObject $_ -MethodName WmiSetBrightness -Arguments @{{Timeout=1; Brightness={}}} -ErrorAction Stop | Out-Null }}",
            value
        );
        run_powershell(&script)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = value;
        Err("Native screen brightness control is currently implemented for Windows desktop and Android.".into())
    }
}

#[tauri::command]
pub fn set_device_volume(value: u8) -> Result<(), String> {
    let value = value.min(100);
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Media::Audio::{eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
        use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
        use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED};

        unsafe {
            CoInitializeEx(None, COINIT_MULTITHREADED)
                .ok()
                .map_err(|error| format!("Could not initialise Windows audio: {error}"))?;
            let result = (|| {
                let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|error| format!("Could not access Windows audio devices: {error}"))?;
                let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia)
                    .map_err(|error| format!("Could not find the default audio output: {error}"))?;
                let endpoint: IAudioEndpointVolume = device.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)
                    .map_err(|error| format!("Could not access the master volume control: {error}"))?;
                endpoint.SetMasterVolumeLevelScalar(value as f32 / 100.0, std::ptr::null())
                    .map_err(|error| format!("Windows rejected the master volume change: {error}"))?;
                Ok(())
            })();
            CoUninitialize();
            result
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = value;
        Err("Native master-volume control is currently implemented for Windows desktop and Android.".into())
    }
}

#[cfg(target_os = "windows")]
fn run_powershell(script: &str) -> Result<(), String> {
    use std::process::Command;
    let output = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script])
        .output()
        .map_err(|error| format!("Could not start Windows display control: {error}"))?;
    if output.status.success() {
        Ok(())
    } else {
        let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if detail.is_empty() {
            "Windows could not change display brightness. This display may not expose a brightness control.".into()
        } else {
            detail
        })
    }
}


#[tauri::command]
pub fn open_network_settings() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        Command::new("cmd")
            .args(["/C", "start", "", "ms-settings:network"])
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("Could not open Windows network settings: {error}"))
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Opening the native network settings panel is currently supported on Windows desktop and Android.".into())
    }
}


#[tauri::command]
pub fn open_system_settings(panel: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        let target = match panel.as_str() {
            "internet" => "ms-settings:network",
            "bluetooth" => "ms-settings:bluetooth",
            "airplane" => "ms-settings:network-airplanemode",
            "hotspot" => "ms-settings:network-mobilehotspot",
            "battery" => "ms-settings:batterysaver",
            "display" => "ms-settings:display",
            "sound" => "ms-settings:sound",
            _ => "ms-settings:",
        };
        Command::new("cmd")
            .args(["/C", "start", "", target])
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("Could not open Windows settings: {error}"))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = panel;
        Err("Native system settings shortcuts are currently supported on Windows desktop and Android.".into())
    }
}
