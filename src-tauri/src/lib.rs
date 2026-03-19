// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
// use tauri::Manager;
// use window_vibrancy::{apply_blur, apply_vibrancy, NSVisualEffectMaterial};
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // Get a reference to the main window
            //let window = app.get_webview_window("main").unwrap();

            // Apply macOS specific vibrancy (HudWindow gives a great dark glass look)
            // #[cfg(target_os = "macos")]
            // apply_vibrancy(&window, NSVisualEffectMaterial::HudWindow, None, None)
            //     .expect("Unsupported platform MacOS for window 'apply_blur'!");

            // // Apply Windows specific blur
            // #[cfg(target_os = "windows")]
            // apply_blur(&window, Some((18, 18, 18, 125)))
            //     .expect("Unsupported platform Windows for window 'apply_blur'!");

            Ok(())
        })
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
