import { useEditor, EditorContent } from "@tiptap/react";
import { useEffect } from "react";

// --- Import the exact same extensions as the main editor ---
import StarterKit from "@tiptap/starter-kit";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Markdown } from "tiptap-markdown";
import Youtube from "@tiptap/extension-youtube";
import Image from "@tiptap/extension-image";
import { convertFileSrc } from "@tauri-apps/api/core";
import "katex/dist/katex.min.css";
import { InteractiveCodeBlock } from "@/extensions/LiveCode";
import "highlight.js/styles/vs2015.css";

export function ReadOnlyPreview({ content }: { content: string }) {
  const editor = useEditor({
    editable: false, // 🔒 Read-only mode
    extensions: [
      StarterKit.configure({
        codeBlock: false, // Disable default to let LiveCode take over
      }),
      InteractiveCodeBlock,
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Markdown.configure({
        html: true,
      }),
      Mathematics.configure({
        katexOptions: {
          throwOnError: false,
        },
      }),
      // --- Use the same Image parser, but skip the upload/paste logic ---
      Image.configure({
        HTMLAttributes: {
          class: "rounded-lg border border-border max-w-full h-auto my-4",
        },
      }).extend({
        addAttributes() {
          return {
            ...this.parent?.(),
            src: {
              default: null,
              parseHTML: (element) => {
                const rawSrc = element.getAttribute("src");
                // Only convert local Tauri asset paths
                if (
                  rawSrc &&
                  !rawSrc.startsWith("http") &&
                  !rawSrc.startsWith("asset") &&
                  !rawSrc.startsWith("data:")
                ) {
                  return convertFileSrc(rawSrc);
                }
                return rawSrc;
              },
            },
          };
        },
      }),
      Youtube.configure({
        controls: true,
        nocookie: true,
        HTMLAttributes: {
          class: "rounded-lg aspect-video w-full my-4",
        },
      }),
    ],
    content: content,
    editorProps: {
      attributes: {
        // 🎨 EXACT match to your main editor's styling classes
        class:
          "max-w-none prose prose-sm sm:prose-base lg:prose-lg xl:prose-2xl m-5 prose-headings:mt-2 prose-headings:mb-1 focus:outline-none dark:prose-invert text-foreground prose-strong:text-foreground prose-h1:text-red-400 prose-h2:text-indigo-400 prose-h3:text-orange-400 prose-h4:text-pink-400 prose-blockquote:text-indigo-300",
      },
    },
  });

  // Update content dynamically when a new section is selected
  useEffect(() => {
    if (editor && content) {
      // Use setTextSelection to prevent the editor from jumping around
      // when content is swapped rapidly
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

  if (!editor) return null;

  return (
    <div className="w-full h-full">
      <EditorContent editor={editor} className="w-full h-full" />
    </div>
  );
}
