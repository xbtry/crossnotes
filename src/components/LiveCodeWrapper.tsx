import { NodeViewWrapper, NodeViewContent } from "@tiptap/react";
import { useRef, useState, useEffect } from "react";
import { Play, Copy, Check, TerminalSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { invoke } from "@tauri-apps/api/core";
import { convertFileSrc } from "@tauri-apps/api/core";

export function LiveCodeWrapper(props: any) {
  const outputRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const language = props.node.attrs.language;
  const isRunnable = language === "javascript" || language === "js";

  const codeRef = useRef(props.node.textContent);
  codeRef.current = props.node.textContent;

  const runCode = async () => {
    if (!outputRef.current || !isRunnable) return;

    outputRef.current.innerHTML = "";
    setError(null);
    const code = codeRef.current;

    // --- 🧩 1. PLUGIN LOADER (With Hot-Reload Support) ---
    try {
      const pluginRegex = /^\/\/\s*@plugin\s+([a-zA-Z0-9_-]+)/gm;
      const plugins = [];
      let match;
      while ((match = pluginRegex.exec(code)) !== null) {
        plugins.push(match[1]);
      }

      for (const pluginName of plugins) {
        const existingScript = document.querySelector(
          `script[data-plugin="${pluginName}"]`,
        );

        // ⚡ Optimization: Don't re-inject heavy libraries like Plotly
        // but DO re-inject your custom math/physics plugins for live updates.
        const isHeavyLibrary = ["plotly", "mathjs", "three"].includes(
          pluginName.toLowerCase(),
        );

        if (existingScript) {
          if (isHeavyLibrary) continue; // Keep the library as is
          existingScript.remove(); // Remove local plugin to force refresh
        }

        const rawPath = await invoke<string>("get_plugin_path", { pluginName });
        // 2. PRINT IT!
        console.log(`[DEBUG] Plugin: ${pluginName} | Path: ${rawPath}`);
        const assetUrl = convertFileSrc(rawPath);
        console.log("assetURL: ");
        console.log(assetUrl);
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          // Add a timestamp (?t=) to bypass browser cache for local plugins
          script.src = isHeavyLibrary
            ? assetUrl
            : `${assetUrl}?t=${Date.now()}`;
          script.setAttribute("data-plugin", pluginName);
          script.onload = resolve;
          script.onerror = () =>
            reject(
              `Failed to load plugin: ${pluginName}.js. Check your plugins folder.`,
            );
          document.head.appendChild(script);
        });
      }
    } catch (pluginErr: any) {
      setError(pluginErr.toString());
      return;
    }

    // --- 🖨️ 2. FAKE CONSOLE ---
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

    // --- ⚡ 3. EXECUTE CODE (Async Sandbox) ---
    try {
      let finalCode = code;
      // Simple expression helper (e.g., typing '1+1' works)
      if (
        !code.includes("\n") &&
        !code.includes("let ") &&
        !code.includes("const ") &&
        !code.includes("return")
      ) {
        finalCode = `console.log(${code})`;
      }

      // Wrap in an async IIFE to allow top-level await in your notes
      const execute = new Function(
        "container",
        "console",
        `return (async () => {
          try {
            ${finalCode}
          } catch (e) {
            console.error(e);
          }
        })();`,
      );

      await execute(outputRef.current, fakeConsole);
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

      // Ensure shortcut only triggers for the block where the cursor is active
      if (from >= pos && to <= pos + node.nodeSize) {
        runCode();
      }
    };

    window.addEventListener("execute-live-code", handleGlobalRun);
    return () =>
      window.removeEventListener("execute-live-code", handleGlobalRun);
  }, []);

  return (
    <NodeViewWrapper className="my-6 border border-border rounded-lg overflow-hidden bg-background shadow-sm transition-colors print:break-inside-avoid whitespace-pre-wrap">
      <div ref={wrapperRef}>
        {/* HEADER */}
        <div
          contentEditable={false}
          className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b border-border select-none"
        >
          <div className="flex items-center gap-2">
            <TerminalSquare className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-mono text-muted-foreground font-semibold uppercase tracking-wider">
              {isRunnable ? "Interactive JS" : language || "Code"}
            </span>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <Button
              tabIndex={-1}
              variant="ghost"
              size="sm"
              onClick={copyToClipboard}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground transition-all"
            >
              {copied ? (
                <Check className="w-3 h-3 mr-1 text-green-500" />
              ) : (
                <Copy className="w-3 h-3 mr-1" />
              )}
              {copied ? "Copied!" : "Copy"}
            </Button>

            {isRunnable && (
              <Button
                tabIndex={-1}
                variant="default"
                size="sm"
                onClick={runCode}
                className="h-7 px-3 text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-none"
              >
                <Play className="w-3 h-3 mr-1 fill-current" />
                Run
              </Button>
            )}
          </div>
        </div>

        {/* EDITOR AREA */}
        <NodeViewContent
          as={"div" as any}
          className="p-4 m-0 bg-zinc-100 dark:bg-zinc-950/50 text-foreground font-mono text-sm focus:outline-none min-h-[60px] leading-relaxed"
        />

        {/* OUTPUT AREA */}
        {isRunnable && (
          <div
            contentEditable={false}
            className="border-t border-border bg-muted/10 print:bg-transparent"
          >
            <div
              ref={outputRef}
              className="w-full p-4 flex flex-col overflow-hidden empty:hidden space-y-1"
            />
            {error && (
              <div className="p-4 text-xs font-mono text-destructive bg-destructive/10 border-t border-destructive/20">
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
