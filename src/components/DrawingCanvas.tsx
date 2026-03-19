import { useState, useEffect } from "react";
import {
  Excalidraw,
  exportToBlob,
  serializeAsJSON,
} from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types/types";
import { invoke } from "@tauri-apps/api/core";
import "@excalidraw/excalidraw/index.css";

interface DrawingCanvasProps {
  initialData?: any;
  onClose: () => void;
}

export function DrawingCanvas({ initialData, onClose }: DrawingCanvasProps) {
  const [excalidrawAPI, setExcalidrawAPI] =
    useState<ExcalidrawImperativeAPI | null>(null);

  useEffect(() => {
    if (!excalidrawAPI || !initialData) return;

    // Use a slight delay to ensure the canvas has mounted
    const timer = setTimeout(() => {
      excalidrawAPI.updateScene({
        elements: initialData.elements,
        appState: { ...initialData.appState, theme: "dark" },
        files: initialData.files,
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [excalidrawAPI, initialData]);

  useEffect(() => {
    return () => {
      // When the component UNMOUNTS (or closes),
      // we could save the current state to the parent's 'currentDrawingSession'
      if (excalidrawAPI) {
        const elements = excalidrawAPI.getSceneElements();
        const appState = excalidrawAPI.getAppState();
        const files = excalidrawAPI.getFiles();
        // Call a new prop: onSessionUpdate({elements, appState, files})
      }
    };
  }, [excalidrawAPI]);
  useEffect(() => {
    const handleInternalKeyDown = (e: KeyboardEvent) => {
      // Check for Ctrl + [
      // Note: on some layouts e.key is "[" and on others it might be special
      if ((e.ctrlKey || e.metaKey) && e.key === "[") {
        e.preventDefault();
        onClose();
      }

      // Also common to allow 'Escape' to close
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    // Attach to window so it catches events even if the canvas is focused
    window.addEventListener("keydown", handleInternalKeyDown, {
      capture: true,
    });

    return () => {
      window.removeEventListener("keydown", handleInternalKeyDown, {
        capture: true,
      });
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] bg-[#121212] flex flex-col overflow-hidden">
      <div className="flex-1 relative">
        <Excalidraw
          theme="dark"
          initialData={{
            appState: {
              currentItemStrokeWidth: 1, // 1 is the minimum (Thin)
            },
          }}
          excalidrawAPI={(api) => setExcalidrawAPI(api)}
          // We leave UIOptions empty or very simple to avoid the 'saveFileToDisk' crash
          viewModeEnabled={false}
        />
      </div>
    </div>
  );
}
