import { useState, useEffect } from "react";
import { Hash } from "lucide-react";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";

export function TocModal({
  editor,
  isOpen,
  setIsOpen,
}: {
  editor: any;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}) {
  const [headings, setHeadings] = useState<
    { title: string; level: number; pos: number }[]
  >([]);

  // 1. Extract headings when the modal is opened
  useEffect(() => {
    if (isOpen && editor) {
      const currentHeadings: any[] = [];
      editor.state.doc.descendants((node: any, pos: number) => {
        if (node.type.name === "heading") {
          currentHeadings.push({
            title: node.textContent,
            level: node.attrs.level,
            pos: pos,
          });
        }
      });
      setHeadings(currentHeadings);
    }
  }, [isOpen, editor]);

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

  // 3. The Jump Action
  const jumpToHeading = (pos: number) => {
    setIsOpen(false);

    // 1. Set cursor position and focus FIRST using a chain
    editor.chain().setTextSelection(pos).focus().run();

    // 2. Wait for Tiptap's internal hard-scroll to finish, THEN smooth scroll
    setTimeout(() => {
      const dom = editor.view.nodeDOM(pos) as HTMLElement;
      if (dom) {
        // 'center' puts the header right in the middle of your screen
        dom.scrollIntoView({ behavior: "smooth", block: "center" });

        // Add a quick highlight flash
        dom.style.transition = "background-color 0.5s ease";
        dom.style.backgroundColor = "rgba(99, 102, 241, 0.2)"; // Indigo flash

        setTimeout(() => {
          dom.style.backgroundColor = "transparent";
        }, 500);
      }
    }, 50); // 50ms is completely invisible to the user but fixes the race condition
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] bg-background/80 backdrop-blur-sm px-4"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-[600px] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="rounded-xl border border-border bg-popover text-popover-foreground">
          <CommandInput
            placeholder="Search headers in current file..."
            autoFocus
          />
          <CommandList className="max-h-[min(400px,60vh)] overflow-y-auto p-2">
            <CommandEmpty>No headers found.</CommandEmpty>
            <CommandGroup heading="Table of Contents">
              {headings.map((heading) => (
                <CommandItem
                  key={heading.pos}
                  value={heading.title}
                  onSelect={() => jumpToHeading(heading.pos)}
                  className="flex items-center px-3 py-2 cursor-pointer rounded-md hover:bg-accent"
                  style={{
                    paddingLeft: `${(heading.level - 1) * 1 + 0.75}rem`,
                  }}
                >
                  <Hash className="w-3.5 h-3.5 mr-2 opacity-50" />
                  <span className="truncate">{heading.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </div>
    </div>
  );
}
