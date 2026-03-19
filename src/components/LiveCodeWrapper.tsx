import { NodeViewWrapper, NodeViewContent } from "@tiptap/react";
import { useRef, useState, useEffect } from "react";
import { Play, Copy, Check, TerminalSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LiveCodeWrapper(props: any) {
  const outputRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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
      error: (...args: any[]) => printLog(args, "text-destructive"),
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

  const copyToClipboard = () => {
    navigator.clipboard.writeText(codeRef.current);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const handleGlobalRun = () => {
      const { editor, getPos, node } = propsRef.current;
      if (typeof getPos !== "function") return;

      const pos = getPos();
      const { from, to } = editor.state.selection;

      if (from >= pos && to <= pos + node.nodeSize) {
        runCode();
      }
    };

    window.addEventListener("execute-live-code", handleGlobalRun);
    return () =>
      window.removeEventListener("execute-live-code", handleGlobalRun);
  }, []);

  return (
    <NodeViewWrapper className="my-6 border border-border rounded-lg overflow-hidden bg-background shadow-sm transition-colors">
      <div ref={wrapperRef}>
        {/* HEADER */}
        <div
          contentEditable={false}
          className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b border-border"
        >
          <div className="flex items-center gap-2">
            <TerminalSquare className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-mono text-muted-foreground font-semibold uppercase tracking-wider">
              {isRunnable ? "Interactive JS" : language || "Code"}
            </span>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <Button
              variant="ghost"
              size="sm"
              onClick={copyToClipboard}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              {copied ? (
                <Check className="w-3 h-3 mr-1" />
              ) : (
                <Copy className="w-3 h-3 mr-1" />
              )}
              {copied ? "Copied!" : "Copy"}
            </Button>

            {isRunnable && (
              <Button
                variant="default"
                size="sm"
                onClick={runCode}
                title="Run Code (Ctrl + .)"
                className="h-7 px-3 text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-none"
              >
                <Play className="w-3 h-3 mr-1" />
                Run
              </Button>
            )}
          </div>
        </div>

        {/* CODE EDITOR PANE */}
        {/* Swapped hardcoded hex colors for standard shadcn backgrounds */}
        <NodeViewContent
          as="pre"
          className="p-4 m-0 bg-zinc-100 dark:bg-zinc-950/50 text-foreground font-mono text-sm focus:outline-none min-h-[60px]"
        />

        {/* RENDER OUTPUT PANE */}
        {isRunnable && (
          <div
            contentEditable={false}
            className="border-t border-border bg-muted/20"
          >
            <div
              ref={outputRef}
              className="w-full p-4 flex flex-col overflow-hidden empty:hidden"
            />
            {error && (
              <div className="p-4 text-xs font-mono text-destructive bg-destructive/10">
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
