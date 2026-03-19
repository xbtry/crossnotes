import { useEffect } from "react";

interface ShortcutHandlers {
  onSave: () => void;
  onOpen: () => void;
  onNew: () => void;
  onDraw: () => void;
  onSearch: () => void;
  onGlobalSearch: () => void;
}

export function useShortcuts({
  onSave,
  onOpen,
  onNew,
  onDraw,
  onSearch,
  onGlobalSearch,
}: ShortcutHandlers) {
  // 💾 1. Restore Zoom on Mount
  useEffect(() => {
    const savedZoom = window.localStorage.getItem("zoom") || "1";
    (document.body.style as any).zoom = savedZoom;
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isModifier = e.metaKey || e.ctrlKey;

      // 💾 Ctrl + S (Save)
      if (isModifier && e.key.toLowerCase() === "s") {
        e.preventDefault();
        onSave();
      }

      // 📂 Ctrl + O (Open)
      if (isModifier && e.key.toLowerCase() === "o") {
        e.preventDefault();
        onOpen();
      }

      // 🆕 Ctrl + N (New)
      if (isModifier && e.key.toLowerCase() === "n") {
        e.preventDefault();
        onNew();
      }

      // 🎨 Ctrl + Shift + D (Draw)
      if (isModifier && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        onDraw();
      }

      // 🚀 Ctrl + Shift + . (Run Code)
      if (isModifier && e.shiftKey && e.code === "Period") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("execute-live-code"));
      }

      // 🔍 Ctrl + F (Search / Table of Contents)
      if (isModifier && e.key.toLowerCase() === "f") {
        e.preventDefault();
        onSearch();
      }

      // 🌍 Ctrl + Shift + F (Global Search)
      if (isModifier && e.key.toLowerCase() === "e") {
        e.preventDefault();
        onGlobalSearch();
      }

      // 🔍 Zoom Controls
      if (isModifier && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        const currentZoom = window.localStorage.getItem("zoom") || "1";
        const newZoom = Math.min(parseFloat(currentZoom) + 0.1, 2.0);
        window.localStorage.setItem("zoom", newZoom.toString());
        (document.body.style as any).zoom = newZoom;
      }

      if (isModifier && e.key === "-") {
        e.preventDefault();
        const currentZoom = window.localStorage.getItem("zoom") || "1";
        const newZoom = Math.max(parseFloat(currentZoom) - 0.1, 0.5);
        window.localStorage.setItem("zoom", newZoom.toString());
        (document.body.style as any).zoom = newZoom;
      }

      if (isModifier && e.key === "0") {
        e.preventDefault();
        window.localStorage.setItem("zoom", "1");
        (document.body.style as any).zoom = 1;
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [onSave, onOpen, onNew, onDraw]);
}
