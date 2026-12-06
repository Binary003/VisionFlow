import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";

import { DetectorStatusBadge } from "@/components/DetectorStatusBadge";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { UploadCard, type LaneFile } from "@/components/UploadCard";
import { LaneView } from "@/components/LaneView";
import { IntersectionSimulator } from "@/components/IntersectionSimulator";
import { TimingTable } from "@/components/TimingTable";
import { ComparisonChart } from "@/components/ComparisonChart";
import { useDetector } from "@/hooks/useDetector";
import { useLaneDetection } from "@/hooks/useLaneDetection";
import { useSignalController } from "@/hooks/useSignalController";
import { LANES, type LaneId } from "@/lib/signalLogic";
import { DEFAULT_SETTINGS, type AppSettings } from "@/lib/settings";
import type { DetectorMode } from "@/lib/detectors";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Smart Traffic Signal Control" },
      {
        name: "description",
        content:
          "Adaptive signal timing based on real-time vehicle density — upload four approach videos, count vehicles per lane and simulate the four-way junction.",
      },
      { property: "og:title", content: "Smart Traffic Signal Control" },
      {
        property: "og:description",
        content:
          "Adaptive signal timing based on real-time vehicle density — live lane counts, green-time allocation and an intersection simulation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type LaneFiles = Record<LaneId, LaneFile | null>;

const EMPTY_FILES: LaneFiles = { North: null, East: null, South: null, West: null };

function Index() {
  const [mode, setMode] = useState<DetectorMode>("browser");
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [laneFiles, setLaneFiles] = useState<LaneFiles>(EMPTY_FILES);
  const [running, setRunning] = useState(false);

  const detector = useDetector(mode);

  // One stable ref per lane (the live view); previews manage themselves.
  const northVideoRef = useRef<HTMLVideoElement | null>(null);
  const eastVideoRef = useRef<HTMLVideoElement | null>(null);
  const southVideoRef = useRef<HTMLVideoElement | null>(null);
  const westVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRefs: Record<LaneId, React.RefObject<HTMLVideoElement | null>> = {
    North: northVideoRef,
    East: eastVideoRef,
    South: southVideoRef,
    West: westVideoRef,
  };

  // Play / pause every lane video with the global control.
  useEffect(() => {
    for (const lane of LANES) {
      const el = videoRefs[lane].current;
      if (!el) continue;
      if (running && el.paused) void el.play().catch(() => undefined);
      if (!running && !el.paused) el.pause();
    }
  }, [running, laneFiles]);

  // Per-lane detection loops (one hook per lane, always mounted).
  const north = useLaneDetection(
    "North",
    detector.detector,
    videoRefs.North,
    running,
    settings.detectionFps,
    settings.confidenceThreshold,
  );
  const east = useLaneDetection(
    "East",
    detector.detector,
    videoRefs.East,
    running,
    settings.detectionFps,
    settings.confidenceThreshold,
  );
  const south = useLaneDetection(
    "South",
    detector.detector,
    videoRefs.South,
    running,
    settings.detectionFps,
    settings.confidenceThreshold,
  );
  const west = useLaneDetection(
    "West",
    detector.detector,
    videoRefs.West,
    running,
    settings.detectionFps,
    settings.confidenceThreshold,
  );
  const laneResults = { North: north, East: east, South: south, West: west };

  // Latest vehicle totals feed the signal controller.
  const counts = useMemo(() => {
    const out = {} as Record<LaneId, number>;
    for (const lane of LANES) out[lane] = laneResults[lane].result?.total ?? 0;
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [north.result, east.result, south.result, west.result]);

  const displayedCounts = useMemo(() => {
    const out = {} as Record<LaneId, number | null>;
    for (const lane of LANES) out[lane] = laneResults[lane].result?.total ?? null;
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [north.result, east.result, south.result, west.result]);

  const signal = useSignalController(counts, settings, running);

  const hasAnyVideo = LANES.some((lane) => laneFiles[lane]);
  const canStart = hasAnyVideo && detector.status === "ready";

  function handleFile(lane: LaneId, file: File | null) {
    setLaneFiles((prev) => {
      const next = { ...prev };
      if (prev[lane]?.url) URL.revokeObjectURL(prev[lane]!.url);
      if (!file) {
        next[lane] = null;
        return next;
      }
      if (!file.type.startsWith("video/")) {
        next[lane] = {
          file,
          url: "",
          error: "Unsupported file — please choose an MP4 or WebM video.",
        };
        return next;
      }
      next[lane] = { file, url: URL.createObjectURL(file) };
      return next;
    });
  }

  function handleReset() {
    setRunning(false);
    setLaneFiles((prev) => {
      for (const lane of LANES) if (prev[lane]?.url) URL.revokeObjectURL(prev[lane]!.url);
      return EMPTY_FILES;
    });
  }

  // Show a banner when the detector itself failed, or the ML API is unreachable.
  const apiUnreachable =
    mode === "api" && detector.status === "ready" && detector.health?.ok === false;
  const banner =
    detector.status === "error"
      ? detector.error
      : apiUnreachable
        ? "ML API is not reachable — check that the FastAPI service is running."
        : null;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-6 py-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Smart Traffic Signal Control
            </h1>
            <p className="text-sm text-muted-foreground">
              Adaptive signal timing based on real-time vehicle density
            </p>
          </div>
          <div className="flex items-center gap-2">
            <DetectorStatusBadge
              mode={mode}
              status={detector.status}
              health={detector.health}
              mlApiAvailable={detector.mlApiAvailable}
              onOpenSettings={() => setSettingsOpen(true)}
            />
            <SettingsDrawer
              open={settingsOpen}
              onOpenChange={setSettingsOpen}
              settings={settings}
              onChange={setSettings}
              mode={mode}
              onModeChange={setMode}
              mlApiAvailable={detector.mlApiAvailable}
            />
          </div>
        </header>

        {banner ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <span>{banner}</span>
            {mode === "api" ? (
              <button
                type="button"
                onClick={() => setMode("browser")}
                className="rounded-md border border-destructive/40 px-2.5 py-1 text-xs font-medium hover:bg-destructive/10"
              >
                Switch back to Browser demo
              </button>
            ) : null}
          </div>
        ) : null}

        {/* 1. Upload section */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Lane videos
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canStart}
                onClick={() => setRunning(true)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90",
                  (!canStart || running) && "cursor-not-allowed opacity-40 hover:bg-primary",
                )}
              >
                <Play className="h-3.5 w-3.5" /> Start
              </button>
              <button
                type="button"
                disabled={!running}
                onClick={() => setRunning(false)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:border-ring/50",
                  !running && "cursor-not-allowed opacity-40",
                )}
              >
                <Pause className="h-3.5 w-3.5" /> Pause
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:border-ring/50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {LANES.map((lane) => (
              <UploadCard
                key={lane}
                lane={lane}
                value={laneFiles[lane]}
                running={running}
                onFile={(file) => handleFile(lane, file)}
              />
            ))}
          </div>
          {detector.status === "loading" ? (
            <p className="text-xs text-muted-foreground">
              Initialising {mode === "api" ? "ML API connection" : "browser model"}…
            </p>
          ) : null}
        </section>

        {/* 2. Live detection */}
        <section className="mt-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Live detection
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {LANES.map((lane) => {
              const r = laneResults[lane];
              return (
                <LaneView
                  key={lane}
                  lane={lane}
                  videoUrl={laneFiles[lane]?.url || null}
                  videoRef={videoRefs[lane]}
                  running={running}
                  detections={r.result?.detections ?? []}
                  counts={r.result?.counts ?? null}
                  total={r.result?.total ?? null}
                  inferenceMs={r.result?.inferenceMs ?? null}
                  modelName={r.result?.model.name ?? null}
                  frameWidth={r.result?.frameWidth ?? null}
                  frameHeight={r.result?.frameHeight ?? null}
                  error={r.error}
                  detectorLoading={detector.status === "loading"}
                />
              );
            })}
          </div>
        </section>

        {/* 3. Simulation + 4. Timing table */}
        <section className="mt-6 grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          <IntersectionSimulator
            laneStates={signal.laneStates}
            activeLane={signal.activeLane}
            phase={signal.phase}
            secondsLeft={signal.secondsLeft}
            running={running}
          />
          <TimingTable
            counts={displayedCounts}
            plan={signal.plan}
            laneStates={signal.laneStates}
            activeLane={signal.activeLane}
            phase={signal.phase}
            cycle={signal.cycle}
            cycleLength={signal.plan?.cycleLength ?? 0}
          />
        </section>

        {/* 5. Comparison chart */}
        <section className="mt-6">
          <ComparisonChart counts={displayedCounts} settings={settings} />
        </section>

        <footer className="py-8 text-center text-xs text-muted-foreground">
          Prototype v0.1
        </footer>
      </div>
    </div>
  );
}
