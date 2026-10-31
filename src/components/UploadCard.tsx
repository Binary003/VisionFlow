/**
 * UploadCard — one per lane. File input, tiny preview, and the chosen
 * filename. The actual playback happens in LaneView; the preview here is a
 * muted loop so the user can confirm they picked the right video.
 */
import { useRef } from "react";
import { Upload } from "lucide-react";

import { cn } from "@/lib/utils";
import type { LaneId } from "@/lib/signalLogic";

export interface LaneFile {
  file: File;
  url: string;
  error?: string;
}

interface Props {
  lane: LaneId;
  value: LaneFile | null;
  running: boolean;
  onFile: (file: File | null) => void;
}

const ACCEPT = "video/mp4,video/webm,video/quicktime,video/*";

export function UploadCard({ lane, value, running, onFile }: Props) {
  const previewRef = useRef<HTMLVideoElement | null>(null);

  // Keep the little preview in sync with the global play state.
  if (previewRef.current) {
    if (running && previewRef.current.paused) void previewRef.current.play();
    if (!running && !previewRef.current.paused) previewRef.current.pause();
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{lane} approach</span>
        <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
          Lane {lane[0]}
        </span>
      </div>

      <label
        className={cn(
          "flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/50 px-3 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-ring/60 hover:text-foreground",
          value && "border-solid border-border bg-secondary/60 text-foreground",
        )}
      >
        <Upload className="h-3.5 w-3.5" />
        <span className="truncate">{value ? value.file.name : "Choose traffic video"}</span>
        <input
          type="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            onFile(file);
          }}
        />
      </label>

      {value?.error ? (
        <p className="text-[11px] font-medium text-destructive">{value.error}</p>
      ) : value ? (
        <video
          ref={previewRef}
          src={value.url}
          muted
          loop
          playsInline
          className="aspect-video w-full rounded-lg border border-border object-cover"
        />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-border bg-muted/40 text-[11px] text-muted-foreground">
          No video selected
        </div>
      )}
    </div>
  );
}
