import { useEffect, useState, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { register, unregister } from "@tauri-apps/plugin-global-shortcut";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { QuickOpen } from "./components/quick-open";
import { Editor } from "@/Editor";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import "./App.css";
import { SaveDialog } from "./components/save-dialog";

// 1. Extract the main content into its own component to safely consume the Theme context
function AppContent() {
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
        setIsReady(true); // Reveal the editor
      });
  }, [activeNote]);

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

      // 1. Save current work before leaving
      forceSave();

      // 2. Clear the Ref immediately!
      // This prevents the "old content saving to new file" bug.
      latestContentRef.current = "";
      setContent(""); // Clear local state to trigger a "clean" mount

      // 3. Switch the note
      setActiveNote(noteName);
      setIsQuickOpen(false);
    },
    [activeNote, forceSave],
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
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [activeNote, forceSave]);

  return (
    <div className="bg-transparent text-foreground flex h-screen w-full antialiased selection:bg-primary selection:text-primary-foreground overflow-scroll overflow-y-visible overflow-x-hidden">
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
      <Editor
        key={activeNote}
        onChange={(md) => {
          latestContentRef.current = md;
        }}
      />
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
