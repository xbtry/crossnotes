import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useState, useRef, useCallback } from "react";
// Inside your SaveDialog file
export function SaveDialog({
  onConfirm,
  open, // Add this
  onOpenChange, // Add this
}: {
  onConfirm: (Filename: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [fileName, setFileName] = useState("");

  const handleConfirm = () => {
    if (fileName.trim()) {
      onConfirm(fileName.trim());
      setFileName("");
    }
  };

  return (
    /* Bind the Radix open state to our props */
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Give a note name</AlertDialogTitle>
          <AlertDialogDescription>
            Enter the filename for this note:
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          placeholder="My New Note"
          autoFocus // Automatically focus the input when it opens
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleConfirm()}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm}>
            Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
