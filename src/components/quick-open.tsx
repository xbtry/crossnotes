import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";

export function QuickOpen({
  isOpen,
  setIsOpen,
  onSelect,
}: {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  onSelect: (note: string) => void;
}) {
  const [notes, setNotes] = useState<string[]>([]);

  // 1. Fetch notes from Rust when opened
  useEffect(() => {
    if (isOpen) {
      invoke<string[]>("list_notes")
        .then(setNotes)
        .catch((err) => console.error("Could not list notes:", err));
    }
  }, [isOpen]);

  // 2. Handle Escape key to close
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, setIsOpen]);

  // 3. Prevent rendering if closed (to avoid the subscribe error)
  if (!isOpen) return null;

  return (
    // Backdrop for that "Spotlight" feel
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] bg-background/80 backdrop-blur-sm px-4"
      onClick={() => setIsOpen(false)} // Close when clicking outside
    >
      <div
        className="w-full max-w-[500px] shadow-2xl"
        onClick={(e) => e.stopPropagation()} // Prevent closing when clicking inside
      >
        <Command className="rounded-xl border border-border bg-popover text-popover-foreground">
          <CommandInput placeholder="Search notes..." autoFocus />
          <CommandList className="max-h-[300px] overflow-y-auto p-2">
            <CommandEmpty>No notes found.</CommandEmpty>
            <CommandGroup heading="Your Notes">
              {notes.map((note) => (
                <CommandItem
                  key={note}
                  // onSelect is triggered by Enter or Mouse Click
                  onSelect={() => {
                    onSelect(note);
                    setIsOpen(false);
                  }}
                  className="px-3 py-2 cursor-pointer rounded-md hover:bg-accent"
                >
                  <span className="truncate">{note}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </div>
    </div>
  );
}
