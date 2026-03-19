import { NodeViewWrapper, NodeViewContent } from "@tiptap/react";
import { useRef, useState, useEffect } from "react";

export function LiveCodeWrapper(props: any) {
  const outputRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  const language = props.node.attrs.language;
  const isRunnable = language === "javascript" || language === "js";

  const codeRef = useRef(props.node.textContent);
  codeRef.current = props.node.textContent;

  const runCode = () => {
    if (!outputRef.current || !isRunnable) return;

    outputRef.current.innerHTML = "";
    setError(null);
    const code = codeRef.current;

    const printLog = (args: any[], colorClass: string) => {
      if (!outputRef.current) return;
      const msg = args
        .map((a) =>
          typeof a === "object" ? JSON.stringify(a, null, 2) : String(a),
        )
        .join(" ");
      const logEl = document.createElement("div");
      logEl.className = `font-mono text-sm mb-1 whitespace-pre-wrap ${colorClass}`;
      logEl.textContent = `> ${msg}`;
      outputRef.current.appendChild(logEl);
    };

    const fakeConsole = {
      log: (...args: any[]) => printLog(args, "text-muted-foreground"),
      warn: (...args: any[]) => printLog(args, "text-yellow-500"),
      error: (...args: any[]) => printLog(args, "text-red-500"),
    };

    try {
      let finalCode = code;
      if (
        !code.includes("\n") &&
        !code.includes("let ") &&
        !code.includes("const ") &&
        !code.includes("return")
      ) {
        finalCode = `console.log(${code})`;
      }

      const execute = new Function("container", "console", finalCode);
      execute(outputRef.current, fakeConsole);
    } catch (err: any) {
      console.error(err);
      setError(err.toString());
    }
  };

  const propsRef = useRef(props);
  propsRef.current = props;
  // --- 📡 LISTEN FOR THE APP-LEVEL EXECUTE EVENT ---
  useEffect(() => {
    const handleGlobalRun = () => {
      // 2. Grab the editor state and this block's position
      const { editor, getPos, node } = propsRef.current;

      // getPos is a function Tiptap injects to tell us where this component is
      if (typeof getPos !== "function") return;

      const pos = getPos();
      const { from, to } = editor.state.selection;

      // 3. The Sniper Check: Is the cursor inside THIS specific block?
      // from >= pos (cursor is after the start of the block)
      // to <= pos + node.nodeSize (cursor is before the end of the block)
      if (from >= pos && to <= pos + node.nodeSize) {
        console.log("Firing code for active block!");
        runCode();
      }
    };

    window.addEventListener("execute-live-code", handleGlobalRun);
    return () =>
      window.removeEventListener("execute-live-code", handleGlobalRun);
  }, []);

  return (
    <NodeViewWrapper className="my-6 border border-border rounded-lg overflow-hidden bg-background shadow-sm">
      <div ref={wrapperRef}>
        {/* HEADER - Tell Tiptap to keep the cursor out of here */}
        <div
          contentEditable={false}
          className="flex items-center justify-between px-4 py-2 bg-muted/50 border-b border-border"
        >
          <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
            {isRunnable ? "Interactive JS" : language || "Code"}
          </span>
          {isRunnable && (
            <button
              onClick={runCode}
              title="Run Code (Ctrl + .)"
              className="px-3 py-1 bg-primary/10 hover:bg-primary/20 text-primary text-xs rounded transition-colors"
            >
              ▶ Run
            </button>
          )}
        </div>

        {/* CODE EDITOR PANE - This is naturally editable */}
        <NodeViewContent
          as="pre"
          className="p-4 m-0 bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm focus:outline-none min-h-[60px]"
        />

        {/* RENDER OUTPUT PANE - Tell Tiptap to keep the cursor out of here */}
        {isRunnable && (
          <div
            contentEditable={false}
            className="border-t border-border bg-black/5"
          >
            <div
              ref={outputRef}
              className="w-full p-4 flex flex-col overflow-hidden empty:hidden"
            />
            {error && (
              <div className="p-4 text-xs font-mono text-red-400 bg-red-950/30">
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
