import { useEffect, useState, useRef } from "react";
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
import { Editor } from "@/Editor";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import "./App.css";

// 1. Extract the main content into its own component to safely consume the Theme context
function AppContent() {
  const [activeNote, setActiveNote] = useState<string | null>(null);
  const { theme, setTheme } = useTheme();

  // 2. Track theme in a ref to prevent stale state inside the global shortcut listener
  const themeRef = useRef(theme);
  themeRef.current = theme;

  // 3. Register the Global Shortcut for Theme Toggling
  useEffect(() => {
    const shortcut_darkMode = "CommandOrControl+Shift+D";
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

  // A simple listener to clear the active note when pressing Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveNote(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="bg-transparent text-foreground flex h-screen w-full antialiased selection:bg-primary selection:text-primary-foreground overflow-scroll overflow-y-visible overflow-x-hidden">
      <Editor
        initialContent={`# Note ID: ${activeNote}\n\nStart typing here...`}
        onChange={(md) => console.log("Auto-saving:", md)}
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
