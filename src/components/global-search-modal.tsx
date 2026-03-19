import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { FileText, Hash } from "lucide-react";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { ReadOnlyPreview } from "./ReadOnlyPreview";

interface GlobalHeading {
  note: string;
  heading: string;
}

export function GlobalSearchModal({
  isOpen,
  setIsOpen,
}: {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}) {
  const [headings, setHeadings] = useState<GlobalHeading[]>([]);
  const [activePreview, setActivePreview] = useState<string>("");
  const [selectedItem, setSelectedItem] = useState<GlobalHeading | null>(null);

  // 1. Fetch all headings when opened
  useEffect(() => {
    if (isOpen) {
      invoke<GlobalHeading[]>("get_global_headings")
        .then(setHeadings)
        .catch(console.error);
    } else {
      setActivePreview("");
      setSelectedItem(null);
    }
  }, [isOpen]);

  // 2. Fetch section content when selectedItem changes
  useEffect(() => {
    if (selectedItem) {
      invoke<string>("get_section_content", {
        note: selectedItem.note,
        heading: selectedItem.heading,
      })
        .then(setActivePreview)
        .catch(console.error);
    }
  }, [selectedItem]);

  // Handle Escape
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) setIsOpen(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, setIsOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:items-start sm:pt-[10vh] bg-background/80 backdrop-blur-sm"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-5xl h-[70vh] flex bg-popover border border-border rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* LEFT PANE: Search List */}
        <div className="w-1/2 flex flex-col border-r border-border bg-background">
          <Command
            className="h-full rounded-none bg-transparent"
            onValueChange={(val) => {
              const target = headings.find(
                (h, index) =>
                  `${h.note}-${h.heading}-${index}`.toLowerCase() === val,
              );
              if (target) setSelectedItem(target);
            }}
          >
            <CommandInput placeholder="Search all notes..." autoFocus />
            <CommandList className="flex-1 max-h-none overflow-y-auto p-2">
              <CommandEmpty>No results found.</CommandEmpty>
              <CommandGroup heading="Global References">
                {headings.map((item, index) => {
                  // Create a safe, unique, lowercase string for cmdk's internal search
                  const itemValue =
                    `${item.note}-${item.heading}-${index}`.toLowerCase();

                  return (
                    <CommandItem
                      key={itemValue}
                      value={itemValue}
                      onSelect={() => {
                        // Action to take when ENTER or CLICK is pressed
                        setSelectedItem(item);
                      }}
                      // 👇 2. THIS HANDLES MOUSE HOVER
                      onMouseEnter={() => setSelectedItem(item)}
                      className="flex flex-col items-start px-3 py-2 cursor-pointer rounded-md hover:bg-accent"
                    >
                      <div className="flex items-center text-foreground font-medium">
                        <Hash className="w-3.5 h-3.5 mr-2 opacity-50" />
                        {item.heading}
                      </div>
                      <div className="flex items-center text-xs text-muted-foreground mt-1 ml-5">
                        <FileText className="w-3 h-3 mr-1" />
                        {item.note}.md
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </div>

        {/* RIGHT PANE: Read-Only Preview */}
        <div className="w-1/2 bg-muted/20 p-6 overflow-y-auto">
          {activePreview ? (
            <ReadOnlyPreview content={activePreview} />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50">
              <Hash className="w-8 h-8 mb-2 opacity-20" />
              <p className="text-sm">Search and navigate to preview content</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
