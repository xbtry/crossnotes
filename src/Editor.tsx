import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Markdown } from "tiptap-markdown";

// Import KaTeX styles for when we render math
import "katex/dist/katex.min.css";

interface EditorProps {
  initialContent?: string;
  onChange?: (markdown: string) => void;
}

export function Editor({ initialContent = "", onChange }: EditorProps) {
  const editor = useEditor({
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

      // TODO: Custom Math Extension will go here
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        // The 'prose' classes handle the styling of the raw text elements.
        // We use prose-invert to ensure it looks good in dark mode.
        class:
          "prose prose-sm sm:prose-base lg:prose-lg xl:prose-2xl m-5 focus:outline-none",
      },
    },
    onUpdate: ({ editor }) => {
      // Extract the raw markdown string and pass it up to your auto-saver
      if (onChange) {
        const markdown = editor.storage.markdown.getMarkdown();
        onChange(markdown);
      }
    },
  });

  if (!editor) {
    return null;
  }

  return (
    <div className="w-full h-full">
      <EditorContent editor={editor} className="h-full" />
    </div>
  );
}
