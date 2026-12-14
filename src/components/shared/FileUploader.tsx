"use client";

import { UploadCloud, X } from "lucide-react";
import { useId, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface FileUploaderProps {
  label: string;
  accept: string;
  maxSizeBytes: number;
  multiple?: boolean;
  onFilesSelected: (files: File[]) => void;
  className?: string;
}

export function FileUploader({
  label,
  accept,
  maxSizeBytes,
  multiple = false,
  onFilesSelected,
  className,
}: FileUploaderProps) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);
  const [selectedNames, setSelectedNames] = useState<string[]>([]);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const oversized = files.find((f) => f.size > maxSizeBytes);
    if (oversized) {
      const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(1);
      setError(`"${oversized.name}" exceeds the ${maxMb} MB limit.`);
      return;
    }

    setError(null);
    setSelectedNames(files.map((f) => f.name));
    onFilesSelected(files);
  }

  return (
    <div className={cn("space-y-2", className)}>
      <label
        htmlFor={inputId}
        className="border-border bg-surface-muted/40 hover:border-primary flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors"
      >
        <UploadCloud className="text-primary h-7 w-7" aria-hidden="true" />
        <span className="text-fg text-sm font-semibold">{label}</span>
        <span className="text-fg-muted text-xs">
          Max {(maxSizeBytes / (1024 * 1024)).toFixed(1)} MB ({accept})
        </span>
        <input
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleChange}
          className="sr-only"
        />
      </label>
      {error ? (
        <p role="alert" className="text-danger text-xs font-medium">
          {error}
        </p>
      ) : null}
      {selectedNames.length > 0 ? (
        <ul className="text-fg-muted space-y-1 text-xs">
          {selectedNames.map((name) => (
            <li key={name} className="flex items-center justify-between gap-2">
              <span className="truncate">{name}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedNames([]);
                  onFilesSelected([]);
                }}
                aria-label={`Clear ${name}`}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
