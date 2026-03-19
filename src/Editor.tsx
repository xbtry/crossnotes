import { useImperativeHandle, forwardRef } from "react";
import {
  useEditor,
  EditorContent,
  Editor as TiptapEditor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Markdown } from "tiptap-markdown";
import Youtube from "@tiptap/extension-youtube";
import Image from "@tiptap/extension-image";
import { convertFileSrc } from "@tauri-apps/api/core";
import { invoke } from "@tauri-apps/api/core";
import "katex/dist/katex.min.css";
import { InteractiveCodeBlock } from "@/extensions/LiveCode"; // Adjust path as needed
import "highlight.js/styles/vs2015.css";
interface EditorProps {
  initialContent?: string;
  onChange?: (markdown: string) => void;
}

// Define the type for the handle we're exposing to the parent
export interface EditorHandle {
  getEditor: () => TiptapEditor | null;
}

export const Editor = forwardRef<EditorHandle, EditorProps>(
  ({ initialContent = "", onChange }, ref) => {
    const editor = useEditor(
      {
        extensions: [
          StarterKit.configure({
            codeBlock: false, // 👈 CRITICAL: Disable the default code block so ours can take over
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
          // --- 🖼️ EXTENDED IMAGE EXTENSION ---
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
        content: initialContent,
        autofocus: "end",
        editorProps: {
          handleDOMEvents: {
            dblclick: (view, event) => {
              const target = event.target as HTMLElement;

              // We check if the user double-clicked an image
              if (target.tagName === "IMG") {
                const src = target.getAttribute("src");
                if (src) {
                  console.log("Double-clicked drawing:", src); //TODO!
                  // Dispatch custom event to App.tsx
                  window.dispatchEvent(
                    new CustomEvent("edit-drawing", {
                      detail: { src },
                    }),
                  );
                  return true; // Prevent default dblclick behavior
                }
              }
              return false;
            },
          },
          handlePaste: (view, event) => {
            const items = Array.from(event.clipboardData?.items || []);
            const imageItem = items.find((item) =>
              item.type.startsWith("image"),
            );

            if (imageItem) {
              const file = imageItem.getAsFile();
              if (file) {
                const reader = new FileReader();
                reader.onload = async (e) => {
                  const content = e.target?.result as string;
                  const base64 = content.split(",")[1];

                  try {
                    const absolutePath = await invoke<string>(
                      "save_image_asset",
                      {
                        base64Data: base64,
                      },
                    );
                    const assetUrl = convertFileSrc(absolutePath);

                    const { schema } = view.state;
                    const node = schema.nodes.image.create({ src: assetUrl });
                    const transaction =
                      view.state.tr.replaceSelectionWith(node);
                    view.dispatch(transaction);
                  } catch (err) {
                    console.error("Failed to save asset:", err);
                  }
                };
                reader.readAsDataURL(file);
                return true;
              }
            }
            return false;
          },
          attributes: {
            class:
              "max-w-none prose prose-sm sm:prose-base lg:prose-lg xl:prose-2xl m-5 prose-headings:mt-2 prose-headings:mb-1 focus:outline-none dark:prose-invert text-foreground prose-strong:text-foreground prose-h1:text-red-400 prose-h2:text-indigo-400 prose-h3:text-orange-400 prose-h4:text-pink-400 prose-blockquote:text-indigo-300",
          },
        },
        onUpdate: ({ editor }) => {
          const markdown = (editor.storage as any).markdown.getMarkdown();
          if (onChange) onChange(markdown);
        },
      },
      [initialContent],
    );

    // This hook "publishes" the editor instance to the parent ref
    useImperativeHandle(ref, () => ({
      getEditor: () => editor,
    }));

    if (!editor) {
      return null;
    }

    return (
      <div className="w-full h-full">
        <EditorContent editor={editor} className="w-full h-full" />
      </div>
    );
  },
);

// Helpful for debugging in React DevTools
Editor.displayName = "Editor";
