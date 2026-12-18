use serde::Serialize;
use base64::Engine;
use tauri::{menu::{Menu,MenuItem},tray::TrayIconBuilder,webview::WebviewWindowBuilder,WebviewUrl,Emitter,Manager,WindowEvent};

#[derive(Clone, Serialize)]
struct DesktopWindow {
    id: u64,
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[cfg(target_os = "windows")]
fn enumerate_desktop_windows() -> Vec<DesktopWindow> {
    use std::mem::size_of;
    use windows_sys::Win32::Foundation::{BOOL, LPARAM, RECT};
    use windows_sys::Win32::Graphics::Dwm::DwmGetWindowAttribute;
    use windows_sys::Win32::System::Threading::GetCurrentProcessId;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowLongW, GetWindowRect, GetWindowThreadProcessId,
        GetWindowTextLengthW, GetWindowTextW, IsIconic, IsWindowVisible,
        GWL_EXSTYLE, WS_EX_TOOLWINDOW,
    };

    unsafe extern "system" fn collect(hwnd: windows_sys::Win32::Foundation::HWND, data: LPARAM) -> BOOL {
        let output = &mut *(data as *mut Vec<DesktopWindow>);
        if IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 {
            return 1;
        }

        let mut process_id = 0u32;
        GetWindowThreadProcessId(hwnd, &mut process_id);
        if process_id == GetCurrentProcessId() {
            return 1;
        }

        let style = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
        if style & WS_EX_TOOLWINDOW != 0 {
            return 1;
        }

        let title_len = GetWindowTextLengthW(hwnd);
        if title_len <= 0 {
            return 1;
        }
        let mut title = vec![0u16; (title_len + 1) as usize];
        let copied = GetWindowTextW(hwnd, title.as_mut_ptr(), title.len() as i32);
        if copied <= 0 {
            return 1;
        }

        let mut rect: RECT = std::mem::zeroed();
        if GetWindowRect(hwnd, &mut rect) == 0 {
            return 1;
        }

        // Prefer DWM's visible frame bounds so invisible resize borders do not collect snow.
        let mut visible_rect: RECT = std::mem::zeroed();
        if DwmGetWindowAttribute(
            hwnd,
            9, // DWMWA_EXTENDED_FRAME_BOUNDS
            &mut visible_rect as *mut RECT as *mut _,
            size_of::<RECT>() as u32,
        ) == 0 {
            rect = visible_rect;
        }

        if rect.right - rect.left < 120 || rect.bottom - rect.top < 70 {
            return 1;
        }

        output.push(DesktopWindow {
            id: hwnd as usize as u64,
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
        });
        1
    }

    let mut windows = Vec::new();
    unsafe {
        EnumWindows(Some(collect), &mut windows as *mut Vec<DesktopWindow> as LPARAM);
    }
    windows
}

#[cfg(not(target_os = "windows"))]
fn enumerate_desktop_windows() -> Vec<DesktopWindow> {
    Vec::new()
}

#[tauri::command]
fn get_visible_windows() -> Vec<DesktopWindow> {
    enumerate_desktop_windows()
}


#[tauri::command]
fn set_desktop_wallpaper(app: tauri::AppHandle, data_url: String) -> Result<String, String> {
    let (header, encoded) = data_url.split_once(',').ok_or("Invalid image data")?;
    let mime = header.strip_prefix("data:").and_then(|value| value.strip_suffix(";base64")).ok_or("Unsupported image data")?;
    let extension = match mime {
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/bmp" => "bmp",
        _ => return Err("Choose a JPG, PNG or BMP image".into()),
    };
    let bytes = base64::engine::general_purpose::STANDARD.decode(encoded).map_err(|_| "Could not read image data")?;
    if bytes.len() > 20 * 1024 * 1024 { return Err("Please choose an image smaller than 20 MB".into()); }
    let directory = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&directory).map_err(|e| e.to_string())?;
    let path = directory.join(format!("winterfall-wallpaper.{}", extension));
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::{OsStrExt, OsStringExt};
        use windows_sys::Win32::UI::WindowsAndMessaging::{SystemParametersInfoW, SPI_GETDESKWALLPAPER, SPI_SETDESKWALLPAPER, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE};
        let original_record = directory.join("winterfall-original-wallpaper.txt");
        if !original_record.exists() {
            let mut buffer = vec![0u16; 32768];
            let ok = unsafe { SystemParametersInfoW(SPI_GETDESKWALLPAPER, buffer.len() as u32, buffer.as_mut_ptr() as *mut _, 0) };
            if ok != 0 {
                let end = buffer.iter().position(|v| *v == 0).unwrap_or(buffer.len());
                let current = std::ffi::OsString::from_wide(&buffer[..end]);
                let _ = std::fs::write(&original_record, std::path::PathBuf::from(current).to_string_lossy().as_bytes());
            }
        }
        let wide: Vec<u16> = path.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
        let result = unsafe { SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, wide.as_ptr() as *mut _, SPIF_UPDATEINIFILE | SPIF_SENDCHANGE) };
        if result == 0 { return Err("Windows could not apply this wallpaper".into()); }
    }
    #[cfg(not(target_os = "windows"))]
    return Err("Desktop wallpaper is supported on Windows only".into());
    #[allow(unreachable_code)]
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn restore_original_wallpaper(app: tauri::AppHandle) -> Result<(), String> {
    let directory = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let record = directory.join("winterfall-original-wallpaper.txt");
    let path = std::fs::read_to_string(&record).map_err(|_| "No previous wallpaper has been recorded yet".to_string())?;
    if !std::path::Path::new(&path).exists() { return Err("The previous wallpaper file is no longer available".into()); }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::UI::WindowsAndMessaging::{SystemParametersInfoW, SPI_SETDESKWALLPAPER, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE};
        let wide: Vec<u16> = std::path::Path::new(&path).as_os_str().encode_wide().chain(std::iter::once(0)).collect();
        let result = unsafe { SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, wide.as_ptr() as *mut _, SPIF_UPDATEINIFILE | SPIF_SENDCHANGE) };
        if result == 0 { return Err("Windows could not restore the previous wallpaper".into()); }
        let _ = std::fs::remove_file(record);
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    Err("Wallpaper restore is supported on Windows only".into())
}

#[tauri::command]
fn import_wallpaper(app: tauri::AppHandle, data_url: String) -> Result<String, String> {
    let (header, encoded) = data_url.split_once(',').ok_or("Invalid image data")?;
    let mime = header.strip_prefix("data:").and_then(|v| v.strip_suffix(";base64")).ok_or("Unsupported image data")?;
    let extension = match mime { "image/jpeg"=>"jpg", "image/png"=>"png", "image/bmp"=>"bmp", "image/gif"=>"gif", _=>return Err("Choose JPG, PNG, BMP or GIF".into()) };
    let bytes=base64::engine::general_purpose::STANDARD.decode(encoded).map_err(|_|"Could not decode image")?;
    if bytes.len()>40*1024*1024{return Err("Wallpaper must be smaller than 40 MB".into());}
    let directory=app.path().app_data_dir().map_err(|e|e.to_string())?.join("wallpapers");
    std::fs::create_dir_all(&directory).map_err(|e|e.to_string())?;
    let stamp=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|e|e.to_string())?.as_millis();
    let path=directory.join(format!("winterfall-{stamp}.{extension}"));
    std::fs::write(&path,bytes).map_err(|e|e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn set_wallpaper_from_path(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let root=app.path().app_data_dir().map_err(|e|e.to_string())?.join("wallpapers").canonicalize().map_err(|e|e.to_string())?;
    let file=std::path::PathBuf::from(path).canonicalize().map_err(|e|e.to_string())?;
    if !file.starts_with(&root){return Err("Wallpaper must be inside Winterfall's imported collection".into());}
    #[cfg(target_os = "windows")]
    { use std::os::windows::ffi::OsStrExt; use windows_sys::Win32::UI::WindowsAndMessaging::{SystemParametersInfoW,SPI_SETDESKWALLPAPER,SPIF_SENDCHANGE,SPIF_UPDATEINIFILE};
      let wide:Vec<u16>=file.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
      let result=unsafe{SystemParametersInfoW(SPI_SETDESKWALLPAPER,0,wide.as_ptr() as *mut _,SPIF_UPDATEINIFILE|SPIF_SENDCHANGE)};
      if result==0{return Err("Windows could not apply this wallpaper".into());} Ok(()) }
    #[cfg(not(target_os = "windows"))]
    Err("Wallpaper is supported on Windows only".into())
}

#[tauri::command]
fn open_customization_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("customization") {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }
    WebviewWindowBuilder::new(&app, "customization", WebviewUrl::App("index.html?customize=1".into()))
        .title("Winterfall — Customisation")
        .inner_size(920.0, 820.0)
        .min_inner_size(700.0, 620.0)
        .center()
        .resizable(true)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]

#[derive(Clone, Serialize)]
struct MonitorInfo {
    index: usize,
    name: String,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    scale_factor: f64,
}

#[tauri::command]
fn get_monitors(app: tauri::AppHandle) -> Result<Vec<MonitorInfo>, String> {
    let monitors = app.available_monitors().map_err(|e| e.to_string())?;
    Ok(monitors.into_iter().enumerate().map(|(index, monitor)| {
        let position = monitor.position();
        let size = monitor.size();
        MonitorInfo {
            index,
            name: monitor.name().cloned().unwrap_or_else(|| format!("Display {}", index + 1)),
            x: position.x, y: position.y,
            width: size.width, height: size.height,
            scale_factor: monitor.scale_factor(),
        }
    }).collect())
}

#[tauri::command]
fn set_startup_enabled(app: tauri::AppHandle, enabled: bool) -> Result<bool, String> {
    use tauri_plugin_autostart::ManagerExt;
    let manager = app.autolaunch();
    if enabled { manager.enable().map_err(|e| e.to_string())?; }
    else { manager.disable().map_err(|e| e.to_string())?; }
    manager.is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
fn app_ready()->&'static str { "Winterfall desktop service ready" }

#[tauri::command]
fn set_overlay_enabled(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    let overlays: Vec<_> = app.webview_windows().into_iter()
        .filter(|(label, _)| label.starts_with("overlay-"))
        .map(|(_, window)| window).collect();
    if overlays.is_empty() { return Err("Desktop overlays are unavailable".into()); }
    for window in overlays {
        if enabled { window.show().map_err(|e| e.to_string())?; }
        else { window.hide().map_err(|e| e.to_string())?; }
    }
    Ok(())
}

#[cfg_attr(mobile,tauri::mobile_entry_point)]
pub fn run(){
 tauri::Builder::default()
 .plugin(tauri_plugin_opener::init())
 .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None::<Vec<&str>>))
 .plugin(tauri_plugin_global_shortcut::Builder::new().with_handler(|app, shortcut, event| {
   use tauri_plugin_global_shortcut::{Code, Modifiers, ShortcutState};
   if event.state() == ShortcutState::Pressed {
     if shortcut.matches(Modifiers::CONTROL | Modifiers::ALT, Code::KeyW) { let _ = app.emit("winterfall://shortcut-toggle-overlay", ()); }
     if shortcut.matches(Modifiers::CONTROL | Modifiers::ALT, Code::KeyP) { let _ = app.emit("winterfall://toggle-pause", ()); }
   }
 }).build())
 .invoke_handler(tauri::generate_handler![app_ready,set_overlay_enabled,get_visible_windows,set_desktop_wallpaper,restore_original_wallpaper,import_wallpaper,set_wallpaper_from_path,open_customization_window,get_monitors,set_startup_enabled])
 .on_window_event(|window,event|{
   if window.label()=="main" || window.label()=="customization" {
     if let WindowEvent::CloseRequested{api,..}=event { api.prevent_close();let _=window.hide(); }
   }
 })
 .setup(|app|{
  use tauri_plugin_global_shortcut::GlobalShortcutExt;
  app.global_shortcut().register("ctrl+alt+w")?;
  app.global_shortcut().register("ctrl+alt+p")?;
  let monitors = app.available_monitors()?;
  for (index, monitor) in monitors.iter().enumerate() {
   let position = monitor.position(); let size = monitor.size(); let scale = monitor.scale_factor();
   let overlay = WebviewWindowBuilder::new(app, format!("overlay-{index}"), WebviewUrl::App(format!("index.html?overlay=1&monitor={index}").into()))
    .title("Winterfall Atmosphere")
    .position(position.x as f64 / scale, position.y as f64 / scale)
    .inner_size(size.width as f64 / scale, size.height as f64 / scale)
    .transparent(true).no_redirection_bitmap(true).decorations(false).shadow(false)
    .always_on_top(true).skip_taskbar(true).focused(false).visible(false).resizable(false).build()?;
   overlay.set_ignore_cursor_events(true)?;
  }

  let show=MenuItem::with_id(app,"show","Open Winterfall",true,None::<&str>)?;
  let pause=MenuItem::with_id(app,"pause","Pause atmosphere",true,None::<&str>)?;
  let sep=tauri::menu::PredefinedMenuItem::separator(app)?;
  let quit=MenuItem::with_id(app,"quit","Quit Winterfall",true,None::<&str>)?;
  let menu=Menu::with_items(app,&[&show,&pause,&sep,&quit])?;
  let _tray=TrayIconBuilder::new().menu(&menu).tooltip("Winterfall").on_menu_event(|app,event|match event.id().as_ref(){
   "show"=>{if let Some(w)=app.get_webview_window("main"){let _=w.show();let _=w.set_focus();}},
   "pause"=>{if let Some(w)=app.get_webview_window("main"){let _=w.emit("winterfall://toggle-pause",());}},
   "quit"=>app.exit(0),_=>{}
  }).build(app)?;
  Ok(())
 })
 .run(tauri::generate_context!()).expect("error while running Winterfall");
}
