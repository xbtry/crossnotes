import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { LiveCodeWrapper } from "../components/LiveCodeWrapper";

// Import the parser and language
import { createLowlight } from "lowlight";
import javascript from "highlight.js/lib/languages/javascript";
import "highlight.js/styles/vs2015.css"; // The syntax theme

const lowlight = createLowlight();
lowlight.register("javascript", javascript);
lowlight.register("js", javascript);

export const InteractiveCodeBlock = CodeBlockLowlight.extend({
  // By keeping the native name, tiptap-markdown handles saving/loading automatically!
  name: "codeBlock",

  addNodeView() {
    return ReactNodeViewRenderer(LiveCodeWrapper);
  },

  addKeyboardShortcuts() {
    return {
      ...this.parent?.(),
      // Add a shortcut to easily spawn a JS block
      "Mod-Shift-x": () => {
        return this.editor.commands.insertContent({
          type: this.name,
          attrs: { language: "javascript" },
        });
      },
      // 🚀 The "Break Out" Shortcut
      "Mod-Enter": () => {
        return this.editor.commands.exitCode();
      },
    };
  },
}).configure({
  lowlight,
  defaultLanguage: "javascript",
});
