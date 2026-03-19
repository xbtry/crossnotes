// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use base64::{engine::general_purpose, Engine as _};
use std::time::{SystemTime, UNIX_EPOCH};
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
fn save_excalidraw_asset(app: tauri::AppHandle, json_data: String) -> Result<String, String> {
    let mut path = app.path().document_dir().map_err(|e| e.to_string())?;
    path.push("crossnotes/assets");

    if !path.exists() {
        std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    }

    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis();
    let base_name = format!("draw_{}", timestamp);

    // 1. Save the JSON (for future editing)
    let json_path = path.join(format!("{}.excalidraw", base_name));
    std::fs::write(&json_path, json_data).map_err(|e| e.to_string())?;
    // Return the PNG path to show in the editor
    Ok(json_path.to_string_lossy().into_owned())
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

#[tauri::command]
fn save_image_asset(app: tauri::AppHandle, base64_data: String) -> Result<String, String> {
    // 1. Get the path to Documents/crossnotes/assets
    // We use the 'app' handle to safely resolve the system Documents folder
    let mut path = app.path().document_dir().map_err(|e| e.to_string())?;
    path.push("crossnotes");
    path.push("assets");

    // 2. Ensure the directory exists (Recursive create)
    if !path.exists() {
        std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    }

    // 3. Create a unique filename using a timestamp
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis();

    let file_name = format!("img_{}.png", timestamp);
    path.push(&file_name);

    // 4. Decode the Base64 string to raw bytes
    // Note: This expects the "data:image/png;base64," prefix to be stripped in JS
    let bytes = general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|e| format!("Base64 decoding failed: {}", e))?;

    // 5. Write the bytes to the filesystem
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;

    // 6. Return the absolute path as a string so the frontend can use convertFileSrc
    Ok(path.to_string_lossy().into_owned())
}

// maybe todo
#[tauri::command]
fn load_excalidraw_asset(path: String) -> Result<String, String> {
    // Simply read the text file from the provided path
    std::fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_plugin_path(app: tauri::AppHandle, plugin_name: String) -> Result<String, String> {
    // 1. Resolve to: Documents/crossnotes/plugins/
    let mut path = app.path().document_dir().map_err(|e| e.to_string())?;

    path.push("crossnotes");
    path.push("plugins");

    // 2. Ensure the plugins directory exists
    if !path.exists() {
        std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    }

    path.push(format!("{}.js", plugin_name));

    // 3. Normalize for Windows WebView2
    // We convert to a string, strip the UNC prefix (\\?\), and swap \ for /
    let path_str = path.to_string_lossy().to_string();
    let normalized_path = path_str
        .replace("\\\\?\\", "") // Remove the Windows UNC long-path prefix
        .replace("\\", "/"); // Convert backslashes to forward slashes

    // Optional: Keep the print for debugging
    // println!("[RUST DEBUG] Final Normalized Path: {}", normalized_path);

    Ok(normalized_path)
}

#[derive(serde::Serialize)]
struct GlobalHeading {
    note: String,
    heading: String,
}

#[tauri::command]
fn get_global_headings(app: tauri::AppHandle) -> Result<Vec<GlobalHeading>, String> {
    let mut path = app.path().document_dir().map_err(|e| e.to_string())?;
    path.push("crossnotes");

    let mut headings = Vec::new();
    // Scan all files in the directory
    if let Ok(entries) = std::fs::read_dir(&path) {
        for entry in entries.flatten() {
            let file_path = entry.path();
            if file_path.is_file() && file_path.extension().and_then(|s| s.to_str()) == Some("md") {
                if let Some(note_name) = file_path.file_stem().and_then(|s| s.to_str()) {
                    // Read file and find '## ' lines
                    if let Ok(content) = std::fs::read_to_string(&file_path) {
                        for line in content.lines() {
                            if line.starts_with("## ") {
                                headings.push(GlobalHeading {
                                    note: note_name.to_string(),
                                    heading: line[3..].trim().to_string(),
                                });
                            }
                        }
                    }
                }
            }
        }
    }
    Ok(headings)
}

#[tauri::command]
fn get_section_content(
    app: tauri::AppHandle,
    note: String,
    heading: String,
) -> Result<String, String> {
    let mut path = app.path().document_dir().map_err(|e| e.to_string())?;
    path.push("crossnotes");
    path.push(format!("{}.md", note));

    let content = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let mut section_content = String::new();
    let mut in_section = false;

    // Extract everything under the specific ## header until the next ## or #
    for line in content.lines() {
        if line.starts_with("## ") {
            let current_heading = line[3..].trim();
            if in_section {
                break;
            } // Reached the next section, stop reading
            if current_heading == heading {
                in_section = true;
                section_content.push_str(line);
                section_content.push('\n');
                continue;
            }
        } else if line.starts_with("# ") && in_section {
            break; // Reached a top-level header, stop reading
        }

        if in_section {
            section_content.push_str(line);
            section_content.push('\n');
        }
    }

    Ok(section_content)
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
        .invoke_handler(tauri::generate_handler![
            save_note,
            load_note,
            list_notes,
            save_image_asset,
            save_excalidraw_asset,
            load_excalidraw_asset,
            get_plugin_path,
            get_global_headings,
            get_section_content
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
