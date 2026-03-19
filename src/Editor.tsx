import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Markdown } from "tiptap-markdown";
import Youtube from "@tiptap/extension-youtube";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
// Import KaTeX styles for when we render math
import "katex/dist/katex.min.css";

interface EditorProps {
  initialContent?: string;
  onChange?: (markdown: string) => void;
}

export function Editor({ initialContent = "", onChange }: EditorProps) {
  const editor = useEditor(
    {
      extensions: [
        StarterKit,
        TaskList,
        TaskItem.configure({
          nested: true,
        }),
        // This allows editor.getAttributes('markdown') and handles MD shortcuts
        Markdown,
        Mathematics.configure({
          inlineOptions: {
            // optional options for the inline math node
          },
          blockOptions: {
            // optional options for the block math node
          },
          katexOptions: {
            // optional options for the KaTeX renderer
          },
        }),
        Image,
        Youtube,
        // TODO: Custom Math Extension will go here
      ],
      content: initialContent,
      autofocus: "end",
      editorProps: {
        attributes: {
          // The 'prose' classes handle the styling of the raw text elements.
          // We use prose-invert to ensure it looks good in dark mode.
          class:
            "max-w-none prose prose-sm sm:prose-base lg:prose-lg xl:prose-2xl m-5 prose-headings:mt-2 prose-headings:mb-1 focus:outline-none !dark:prose-invert text-foreground prose-strong:text-foreground prose-h1:text-red-400 prose-h2:text-indigo-400 prose-h3:text-orange-400 prose-h4:text-pink-400 prose-blockquote:text-indigo-300",
        },
      },
      onUpdate: ({ editor }) => {
        // Extract the raw markdown string and pass it up to your auto-saver
        const markdown = editor.storage.markdown.getMarkdown();
        if (onChange) onChange(markdown);
      },
    },
    [initialContent],
  );

  if (!editor) {
    return null;
  }

  return (
    <div className="w-full h-full">
      <EditorContent editor={editor} className="w-full h-full" />
    </div>
  );
}
