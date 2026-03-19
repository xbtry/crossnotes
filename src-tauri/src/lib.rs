// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

use tauri::LogicalSize;
use tauri::{AppHandle, Manager};
//use window_vibrancy::{apply_blur, apply_vibrancy, NSVisualEffectMaterial};
#[tauri::command]
fn save_note(app: AppHandle, title: String, content: String) -> Result<(), String> {
    // Get the path to the user's Documents folder
    let mut path = app.path().document_dir().map_err(|e| e.to_string())?;

    // Append our app folder and ensure it exists
    path.push("crossnotes");
    if !path.exists() {
        std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    }
    // Append the file name (e.g., "QuickNote.md") and write the content
    path.push(format!("{}.md", title));
    //println!("from rust content: {} and title {}", content, title);
    std::fs::write(path, content).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_note(app: AppHandle, title: String) -> Result<String, String> {
    let mut path = app
        .path()
        .document_dir()
        .map_err(|e| format!("Could not find Documents folder: {}", e))?;

    path.push("crossnotes");
    path.push(format!("{}.md", title));

    // 1. Use '?' to extract the String if successful, or return the Error early
    let content = std::fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read file at {:?}: {}", path, e))?;

    // 2. Now 'content' is a raw String, so println! works
    //println!("from rust content_load: {} and title {}", content, title);

    // 3. Wrap the final string in Ok() to match the return type Result<String, String>
    Ok(content)
}

#[tauri::command]
fn list_notes(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let mut path = app.path().document_dir().map_err(|e| e.to_string())?;
    path.push("crossnotes");

    if !path.exists() {
        return Ok(vec![]);
    }

    let mut notes = Vec::new();
    if let Ok(entries) = std::fs::read_dir(path) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path.extension().and_then(|s| s.to_str()) == Some("md") {
                if let Some(name) = path.file_stem().and_then(|s| s.to_str()) {
                    notes.push(name.to_string());
                }
            }
        }
    }
    notes.sort();
    Ok(notes)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            // Get a reference to the main window
            let window = app.get_webview_window("main").unwrap();

            // Apply macOS specific vibrancy (HudWindow gives a great dark glass look)
            // #[cfg(target_os = "macos")]
            // apply_vibrancy(&window, NSVisualEffectMaterial::HudWindow, None, None)
            //     .expect("Unsupported platform MacOS for window 'apply_blur'!");

            // // Apply Windows specific blur
            // #[cfg(target_os = "windows")]
            // apply_blur(&window, Some((18, 18, 18, 125)))
            //     .expect("Unsupported platform Windows for window 'apply_blur'!");
            if let Ok(Some(monitor)) = window.current_monitor() {
                let monitor_size = monitor.size();
                let scale_factor = monitor.scale_factor();

                // Convert physical pixels to logical pixels (handles high-DPI scaling)
                let screen_width = monitor_size.width as f64 / scale_factor;
                let screen_height = monitor_size.height as f64 / scale_factor;

                // Calculate desired size.
                // Example: 60% of screen width (but capped at 800px max)
                // and 60% of screen height (capped at 600px max)
                let app_width = (screen_width * 0.3).min(800.0);
                let app_height = (screen_height * 0.4).min(600.0);

                // Apply the new size and perfectly center the window
                window
                    .set_size(LogicalSize::new(app_width, app_height))
                    .unwrap();
                window.center().unwrap();
            }
            window.show().unwrap();
            Ok(())
        })
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_note, load_note, list_notes])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
