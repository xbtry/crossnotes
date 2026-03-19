import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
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
import "./App.css";

function App() {
  const [activeNote, setActiveNote] = useState<string | null>(null);

  // A simple listener to clear the active note when pressing Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveNote(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <main>
      <div className="flex h-screen w-screen bg-background text-foreground antialiased selection:bg-primary selection:text-primary-foreground">
        {/* The Command component is perfect for that Spotlight/Raycast feel.
          We remove the default borders and roundness to make it fill the window.
        */}
        <Command className="rounded-none border-none shadow-none">
          <CommandInput
            placeholder="Search notes or type a command..."
            className="text-lg"
          />
          <Separator />

          <div className="flex flex-1 overflow-hidden">
            {/* Sidebar / List of Notes */}
            <div
              className={`${activeNote ? "hidden md:block md:w-1/3" : "w-full"} border-r`}
            >
              <CommandList className="max-h-full h-full">
                <CommandEmpty>No results found.</CommandEmpty>
                <CommandGroup heading="Recent Notes">
                  <CommandItem onSelect={() => setActiveNote("1")}>
                    Ideas for Rust Backend
                  </CommandItem>
                  <CommandItem onSelect={() => setActiveNote("2")}>
                    Tiptap LaTeX configuration
                  </CommandItem>
                  <CommandItem onSelect={() => setActiveNote("3")}>
                    Groceries
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </div>

            {/* Main Editor Area */}
            <div
              className={`${activeNote ? "flex" : "hidden md:flex"} flex-1 flex-col`}
            >
              {activeNote ? (
                <ScrollArea className="flex-1 p-6">
                  <Editor
                    initialContent={`# Note ID: ${activeNote}\n\nStart typing here...`}
                    onChange={(md) => console.log("Auto-saving:", md)}
                  />
                </ScrollArea>
              ) : (
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                  Select a note or press Cmd/Ctrl+N to create a new one.
                </div>
              )}
            </div>
          </div>
        </Command>
      </div>
    </main>
  );
}

export default App;
