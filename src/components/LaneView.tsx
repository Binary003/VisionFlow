/**
 * LaneView — the lane's live feed with a canvas overlay drawing bounding
 * boxes + class labels, per-class counts, total and the last inference time.
 */
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import { VEHICLE_CLASSES, type Detection, type VehicleClass } from "@/lib/detectors";
import type { LaneId } from "@/lib/signalLogic";

interface Props {
  lane: LaneId;
  videoUrl: string | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  running: boolean;
  detections: Detection[];
  counts: Record<VehicleClass, number> | null;
  total: number;
  inferenceMs: number | null;
  modelName: string | null;
  error: string | null;
  detectorLoading: boolean;
}

/** Box stroke colors per class (plain hex is fine on canvas — not CSS theming). */
const CLASS_COLORS: Record<VehicleClass, string> = {
  car: "#2563eb",
  motorcycle: "#d97706",
  bus: "#16a34a",
  truck: "#dc2626",
};

export function LaneView({
  lane,
  videoUrl,
  videoRef,
  running,
  detections,
  counts,
  total,
  inferenceMs,
  modelName,
  error,
  detectorLoading,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw the overlay: sized to the video's intrinsic resolution so the
  // detection coordinates (pixels in the analysed frame) line up 1:1.
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;
    if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width = vw;
      canvas.height = vh;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const d of detections) {
      ctx.strokeStyle = CLASS_COLORS[d.label];
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x, d.y, d.width, d.height);

      const label = `${d.label} ${(d.confidence * 100).toFixed(0)}%`;
      ctx.font = "12px 'IBM Plex Sans', sans-serif";
      const tw = ctx.measureText(label).width + 8;
      const ty = d.y > 20 ? d.y - 16 : d.y + 2;
      ctx.fillStyle = CLASS_COLORS[d.label];
      ctx.fillRect(d.x, ty, tw, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, d.x + 4, ty + 12);
    }
  }, [detections, videoRef]);

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{lane}</span>
        <span className="text-[11px] text-muted-foreground">
          {inferenceMs !== null ? `${modelName ?? "detector"} · ${inferenceMs} ms` : "—"}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-lg border border-border bg-foreground/5">
        {videoUrl ? (
          <>
            <video
              ref={videoRef}
              src={videoUrl}
              muted
              loop
              playsInline
              className="aspect-video w-full object-cover"
            />
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          </>
        ) : (
          <div className="flex aspect-video w-full items-center justify-center text-xs text-muted-foreground">
            Upload a {lane} video to start
          </div>
        )}
      </div>

      {error ? (
        <p className="text-[11px] font-medium text-destructive">{error}</p>
      ) : detectorLoading ? (
        <p className="text-[11px] text-muted-foreground">Initialising detector…</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        {VEHICLE_CLASSES.map((cls) => (
          <span
            key={cls}
            className={cn(
              "rounded-md px-2 py-0.5 text-[11px] font-medium",
              counts && counts[cls] > 0
                ? "bg-secondary text-secondary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            {cls}: {counts ? counts[cls] : 0}
          </span>
        ))}
        <span className="ml-auto rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
          total: {total}
        </span>
      </div>
    </div>
  );
}
