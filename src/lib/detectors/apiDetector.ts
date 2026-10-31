/**
 * ApiDetector — talks to the external FastAPI service that runs the
 * fine-tuned YOLOv8 model. Base URL comes from VITE_ML_API_URL.
 *
 * Contract (see .env.example):
 *   GET  {url}/health  -> { status: "ok", model, version }
 *   POST {url}/detect  -> multipart form: "lane" (string), "frame" (JPEG blob)
 *                         response JSON:
 *                         { lane, counts: {car, motorcycle, bus, truck}, total,
 *                           boxes: [{x, y, width, height, label, confidence}],
 *                           inference_ms, model: {name, version} }
 *   Box coordinates are pixels relative to the frame that was sent.
 *
 * Guarantees: request timeout, graceful errors, and never more than one
 * in-flight request per lane (extra frames are skipped with PendingRequestError).
 */
import { canvasToBlob, captureFrame } from "../frameCapture";
import {
  emptyCounts,
  PendingRequestError,
  type Detection,
  type DetectionResult,
  type DetectorHealth,
  type VehicleClass,
  type VehicleDetector,
} from "./types";

const VALID_LABELS: ReadonlySet<string> = new Set<string>([
  "car",
  "motorcycle",
  "bus",
  "truck",
]);

export class ApiDetector implements VehicleDetector {
  name = "ML API";
  private pendingLanes = new Set<string>();

  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs = 8000,
  ) {}

  /** Nothing to warm up client-side; health() is used for the status badge. */
  async init(): Promise<void> {
    /* no-op */
  }

  private async fetchWithTimeout(
    input: string,
    init?: RequestInit,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async health(): Promise<DetectorHealth> {
    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/health`);
      if (!res.ok) return { ok: false, model: "unknown", version: "unknown" };
      const data = (await res.json()) as {
        status?: string;
        model?: string;
        version?: string;
      };
      return {
        ok: data.status === "ok",
        model: data.model ?? "unknown",
        version: data.version ?? "unknown",
      };
    } catch {
      return { ok: false, model: "unknown", version: "unknown" };
    }
  }

  async detect(
    frame: HTMLVideoElement | HTMLCanvasElement,
    lane: string,
  ): Promise<DetectionResult> {
    if (this.pendingLanes.has(lane)) throw new PendingRequestError(lane);

    // Build the JPEG payload from either a live video or a captured canvas.
    let blobPromise: Promise<Blob | null>;
    if (frame instanceof HTMLVideoElement) {
      const captured = captureFrame(frame);
      if (!captured) throw new Error(`no video frame available for lane "${lane}"`);
      blobPromise = captured.blob;
    } else {
      blobPromise = canvasToBlob(frame);
    }

    const blob = await blobPromise;
    if (!blob) throw new Error("could not encode frame to JPEG");

    const form = new FormData();
    form.append("lane", lane);
    form.append("frame", blob, "frame.jpg");

    this.pendingLanes.add(lane);
    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/detect`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error(`ML API responded ${res.status}`);
      return this.parseResponse(await res.json(), lane);
    } finally {
      this.pendingLanes.delete(lane);
    }
  }

  private parseResponse(raw: unknown, lane: string): DetectionResult {
    const data = raw as {
      lane?: string;
      counts?: Partial<Record<VehicleClass, number>>;
      total?: number;
      boxes?: Array<{
        x: number;
        y: number;
        width: number;
        height: number;
        label: string;
        confidence: number;
      }>;
      inference_ms?: number;
      model?: { name?: string; version?: string };
    };

    const detections: Detection[] = (data.boxes ?? [])
      .filter((b) => VALID_LABELS.has(b.label))
      .map((b) => ({
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        label: b.label as VehicleClass,
        confidence: b.confidence,
      }));

    // Prefer the server's own counts, but stay consistent with the boxes we show.
    const counts = emptyCounts();
    for (const d of detections) counts[d.label] += 1;

    return {
      lane: data.lane ?? lane,
      detections,
      counts,
      total: data.total ?? detections.length,
      inferenceMs: Math.round(data.inference_ms ?? 0),
      model: {
        name: data.model?.name ?? "yolov8",
        version: data.model?.version ?? "unknown",
      },
    };
  }
}
