import { useEffect, useState, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { register, unregister } from "@tauri-apps/plugin-global-shortcut";
import { QuickOpen } from "./components/quick-open";
import { Editor } from "@/Editor";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import "./App.css";
import { SaveDialog } from "./components/save-dialog";
import { DrawingCanvas } from "./components/DrawingCanvas";
import { convertFileSrc } from "@tauri-apps/api/core";
// 1. Extract the main content into its own component to safely consume the Theme context
function AppContent() {
  const editorRef = useRef<{ getEditor: () => any }>(null);
  const [activeNote, setActiveNote] = useState<string>("");
  const [content, setContent] = useState<string>("");
  const [isReady, setIsReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const { theme, setTheme } = useTheme();
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  // We use a ref to track the absolute latest text.
  // This allows Ctrl+S to grab the text instantly without triggering React re-renders.
  const latestContentRef = useRef<string>("");

  // 2. Track theme in a ref to prevent stale state inside the global shortcut listener
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const [isDrawingOpen, setIsDrawingOpen] = useState(false);
  const [currentDrawingSession, setCurrentDrawingSession] = useState<any>(null);
  // 3. Register the Global Shortcut for Theme Toggling
  useEffect(() => {
    const shortcut_darkMode = "CommandOrControl+Shift+L";
    const setupShortcut = async () => {
      // Unregister first. This is crucial for Vite's HMR to prevent duplicate registrations.
      await unregister(shortcut_darkMode).catch(() => {});

      await register(shortcut_darkMode, (event) => {
        if (event.state === "Pressed") {
          const currentTheme = themeRef.current;
          setTheme(currentTheme === "light" ? "dark" : "light");
        }
      }).catch((err) => {
        console.error("Failed to register shortcut:", err);
      });
    };

    setupShortcut();

    // Cleanup when the component unmounts
    return () => {
      unregister(shortcut_darkMode).catch((err) => {
        console.error("Failed to unregister shortcut:", err);
      });
    };
  }, [setTheme]);

  // --- 1. LOAD THE NOTE ---
  // Whenever the activeNote changes, fetch its content from Rust
  useEffect(() => {
    if (!activeNote) {
      setIsReady(true); // Just show the empty editor if no note is active
      return;
    }
    setIsReady(false); // Hide the editor while loading

    invoke<string>("load_note", { title: activeNote })
      .then((savedContent) => {
        setContent(savedContent);
      })
      .catch(() => {
        // If the file doesn't exist yet, start with a fresh template
        setContent(`# ${activeNote}\n\nStart typing...`);
      })
      .finally(() => {
        //
      });
  }, [activeNote]);

  useEffect(() => {
    if (!isDrawingOpen && activeNote) {
      // Small timeout ensures the DOM has re-settled after the overlay vanishes
      const timer = setTimeout(() => {
        const tiptap = editorRef.current?.getEditor();
        if (tiptap) {
          tiptap.commands.focus();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isDrawingOpen, activeNote]);

  const saveDialogHandle = (fileName: string) => {
    const cleanName = fileName.trim();
    if (!cleanName) return;

    // 1. Prepare the fresh template
    const newStartingContent = `# ${cleanName}\n\n`;

    // 2. Wipe the old data completely
    latestContentRef.current = newStartingContent;
    setContent(newStartingContent);
    setActiveNote(cleanName);

    setIsSaveDialogOpen(false);

    // 3. Native call to create the physical file immediately
    invoke("save_note", {
      title: cleanName,
      content: newStartingContent,
    }).catch(console.error);
  };

  // --- 2. AUTOSAVE & MANUAL SAVE ---
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Abstract the save logic so we can call it from the autosave timer OR the keyboard shortcut
  const forceSave = useCallback(() => {
    invoke("save_note", {
      title: activeNote,
      content: latestContentRef.current,
    })
      .then(() => {
        console.log(
          `[Saved] ${activeNote} at ${new Date().toLocaleTimeString()}`,
        );
        setSaved(true);
      })
      .catch((err) => console.error("Failed to save:", err));
  }, [activeNote]);

  const handleNoteSelection = useCallback(
    (noteName: string) => {
      if (!noteName) return;

      // 1. Clear the "memory" ref so the old note doesn't bleed into the new one
      latestContentRef.current = "";

      // 2. Set the new note name
      // This will automatically trigger the "LOAD THE NOTE" useEffect
      setActiveNote(noteName);

      // 3. Close the search palette
      setIsQuickOpen(false);
    },
    [activeNote],
  );

  // const handleAutoSave = () => {
  //   if (saveTimeoutRef.current !== null) {
  //     clearTimeout(saveTimeoutRef.current);
  //   }

  //   if (saved) {
  //     forceSave();

  //     saveTimeoutRef.current = setTimeout(() => {
  //       handleAutoSave();
  //     }, 5000);
  //   }
  // };

  // --- 3. LOCAL KEYBOARD SHORTCUTS (Ctrl+S / Ctrl+O) ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Cmd on Mac, or Ctrl on Windows/Linux
      const isModifier = e.metaKey || e.ctrlKey;

      // 💾 Ctrl + S (Save)
      if (isModifier && e.key.toLowerCase() === "s") {
        e.preventDefault(); // Stop the browser's default "Save Webpage" dialog
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); // Cancel pending autosave
        if (activeNote.length < 1) {
          setIsSaveDialogOpen(true);
        } else {
          forceSave();
        }
      }

      // 📂 Ctrl + O (Open/Switch Note)
      if (isModifier && e.key.toLowerCase() === "o") {
        e.preventDefault(); // Stop the browser's default open dialog
        setIsQuickOpen(true);
      }

      // 🆕 Ctrl + N (New Note)
      if (isModifier && e.key.toLowerCase() === "n") {
        e.preventDefault();

        // 1. Optional: Save current note before switching
        if (activeNote) {
          forceSave();
        }

        // 2. Open the naming dialog
        // We pass a flag or just clear the current name so the user knows it's a "New" note
        setIsSaveDialogOpen(true);
      }

      if (isModifier && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        console.log("doyou?");
        setIsDrawingOpen(true);
      }

      // 🚀 Ctrl + Shift + . (Execute Active Code Block)
      if (isModifier && e.shiftKey && e.code === "Period") {
        e.preventDefault();
        console.log("Fire");
        // Dispatch a custom event to the window
        window.dispatchEvent(new CustomEvent("execute-live-code"));
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [activeNote, forceSave]);

  // Inside your AppContent return statement
  return (
    <div className="bg-transparent text-foreground flex flex-col h-screen print:h-auto print:block w-full antialiased selection:bg-primary selection:text-primary-foreground">
      {isDrawingOpen && (
        <DrawingCanvas onClose={() => setIsDrawingOpen(false)} />
      )}
      <QuickOpen
        isOpen={isQuickOpen}
        setIsOpen={setIsQuickOpen}
        onSelect={handleNoteSelection}
      />
      <SaveDialog
        open={isSaveDialogOpen}
        onOpenChange={setIsSaveDialogOpen}
        onConfirm={(fileName) => saveDialogHandle(fileName)}
      />

      {activeNote ? (
        <>
          {/* --- DYNAMIC FILENAME HEADER --- */}
          <header className="flex items-center justify-between px-6 pt-4 pb-2 select-none group print:hidden">
            <div className="flex items-center gap-3">
              <div className="px-2 py-1 rounded bg-secondary/50 text-secondary-foreground text-xs font-mono border border-border/50 backdrop-blur-md">
                {activeNote}.md
              </div>

              {/* SAVED STATUS INDICATOR */}
              <span
                className={`text-[10px] uppercase tracking-widest transition-opacity duration-500 ${saved ? "opacity-40" : "opacity-100 text-indigo-400"}`}
              >
                {saved ? "Synced" : "Unsaved*"}
              </span>
            </div>

            <div className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
              Ctrl + S to manual save
            </div>
          </header>

          <div className="flex-1 overflow-auto print:overflow-visible print:h-auto">
            <Editor
              ref={editorRef}
              key={activeNote}
              initialContent={content}
              onChange={(md) => {
                latestContentRef.current = md;
                setSaved(false); // Reset saved status on every keystroke

                // Standard debounced autosave
                // if (saveTimeoutRef.current)
                //   clearTimeout(saveTimeoutRef.current);
                // saveTimeoutRef.current = setTimeout(() => {
                //   forceSave();
                // }, 2000);
              }}
            />
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground opacity-50">
          <p className="text-xl font-semibold italic">crossnotes</p>
          <p className="text-sm mt-2">
            Press <kbd className="bg-muted px-1 rounded">Ctrl+N</kbd> to begin
          </p>
        </div>
      )}
    </div>
  );
}

// 4. The main App now acts purely as the Provider shell
function App() {
  return (
    <main>
      <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
        <AppContent />
      </ThemeProvider>
    </main>
  );
}

export default App;
