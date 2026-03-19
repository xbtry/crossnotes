import { useEffect, useState, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { register, unregister } from "@tauri-apps/plugin-global-shortcut";
import { QuickOpen } from "./components/quick-open";
import { Editor } from "@/Editor";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import "./App.css";
import { SaveDialog } from "./components/save-dialog";
import { DrawingCanvas } from "./components/DrawingCanvas";
import { useShortcuts } from "./hooks/useShortcuts";
import { TocModal } from "@/components/toc-modal"; // Make sure to import it!
import { GlobalSearchModal } from "@/components/global-search-modal";
function AppContent() {
  // editorRef needs to point to your Editor component that exposes getEditor()
  const editorRef = useRef<{ getEditor: () => any }>(null);
  const [activeNote, setActiveNote] = useState<string>("");
  const [content, setContent] = useState<string>("");
  const [saved, setSaved] = useState(false);
  const { theme, setTheme } = useTheme();
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  const [isDrawingOpen, setIsDrawingOpen] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const latestContentRef = useRef<string>("");
  const themeRef = useRef(theme);
  themeRef.current = theme;

  // --- 🎨 GLOBAL THEME SHORTCUT (Control+Shift+L) ---
  useEffect(() => {
    const shortcut_darkMode = "CommandOrControl+Shift+L";
    const setupShortcut = async () => {
      await unregister(shortcut_darkMode).catch(() => {});
      await register(shortcut_darkMode, (event) => {
        if (event.state === "Pressed") {
          setTheme(themeRef.current === "light" ? "dark" : "light");
        }
      }).catch(console.error);
    };
    setupShortcut();
    return () => {
      unregister(shortcut_darkMode).catch(() => {});
    };
  }, [setTheme]);

  // --- 💾 SAVE LOGIC ---
  const forceSave = useCallback(() => {
    if (!activeNote) return;
    invoke("save_note", {
      title: activeNote,
      content: latestContentRef.current,
    })
      .then(() => {
        console.log(`[Saved] ${activeNote}`);
        setSaved(true);
      })
      .catch(console.error);
  }, [activeNote]);

  const saveDialogHandle = (fileName: string) => {
    const cleanName = fileName.trim();
    if (!cleanName) return;
    const newStartingContent = `# ${cleanName}\n\n`;
    latestContentRef.current = newStartingContent;
    setContent(newStartingContent);
    setActiveNote(cleanName);
    setIsSaveDialogOpen(false);
    invoke("save_note", {
      title: cleanName,
      content: newStartingContent,
    }).catch(console.error);
  };

  const handleNoteSelection = useCallback((noteName: string) => {
    if (!noteName) return;
    latestContentRef.current = "";
    setActiveNote(noteName);
    setIsQuickOpen(false);
  }, []);

  // --- 🎹 ATTACH SHORTCUT HOOK ---
  useShortcuts({
    onSave: () => {
      if (!activeNote) setIsSaveDialogOpen(true);
      else forceSave();
    },
    onOpen: () => setIsQuickOpen(true),
    onNew: () => {
      if (activeNote) forceSave();
      setIsSaveDialogOpen(true);
    },
    onDraw: () => setIsDrawingOpen(true),
    // 🔍 Handle Ctrl+F here
    onSearch: () => {
      if (activeNote) {
        setIsTocOpen(true);
      }
    },
    onGlobalSearch: () => {
      setIsGlobalSearchOpen(true);
    },
  });

  // --- 📥 LOAD NOTE EFFECT ---
  useEffect(() => {
    if (!activeNote) return;
    invoke<string>("load_note", { title: activeNote })
      .then((savedContent) => setContent(savedContent))
      .catch(() => setContent(`# ${activeNote}\n\nStart typing...`));
  }, [activeNote]);

  // Tiptap focus recovery after drawing
  useEffect(() => {
    if (!isDrawingOpen && activeNote) {
      setTimeout(() => editorRef.current?.getEditor()?.commands.focus(), 50);
    }
  }, [isDrawingOpen, activeNote]);

  return (
    <div className="bg-transparent text-foreground flex flex-col h-screen print:h-auto print:block w-full antialiased selection:bg-primary selection:text-primary-foreground">
      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        setIsOpen={setIsGlobalSearchOpen}
      />
      <TocModal
        editor={editorRef.current?.getEditor()}
        isOpen={isTocOpen}
        setIsOpen={setIsTocOpen}
      />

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
        onConfirm={saveDialogHandle}
      />

      {activeNote ? (
        <>
          <header className="flex items-center justify-between px-6 pt-4 pb-2 select-none group print:hidden">
            <div className="flex items-center gap-3">
              <div className="px-2 py-1 rounded bg-secondary/50 text-secondary-foreground text-xs font-mono border border-border/50 backdrop-blur-md">
                {activeNote}.md
              </div>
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
                setSaved(false);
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
