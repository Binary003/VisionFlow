/**
 * useLaneDetection — sampling loop for one lane. Captures a frame from the
 * lane's <video> at the configured rate and runs it through the VehicleDetector.
 * Never lets two requests for the same lane race: a frame is skipped while the
 * previous one is still being processed.
 */
import { useEffect, useRef, useState } from "react";

import {
  filterByConfidence,
  PendingRequestError,
  type DetectionResult,
  type VehicleDetector,
} from "@/lib/detectors";
import { captureFrame } from "@/lib/frameCapture";

export interface LaneDetectionState {
  result: DetectionResult | null;
  /** Human-friendly error for the banner, null when fine. */
  error: string | null;
}

export function useLaneDetection(
  lane: string,
  detector: VehicleDetector | null,
  videoRef: React.RefObject<HTMLVideoElement | null>,
  running: boolean,
  fps: number,
  confidenceThreshold: number,
): LaneDetectionState {
  const [state, setState] = useState<LaneDetectionState>({
    result: null,
    error: null,
  });
  const inFlight = useRef(false);
  const thresholdRef = useRef(confidenceThreshold);
  thresholdRef.current = confidenceThreshold;

  useEffect(() => {
    if (!running || !detector) return;

    let cancelled = false;
    const intervalMs = Math.max(250, Math.round(1000 / fps));

    const sample = async () => {
      const video = videoRef.current;
      if (!video || inFlight.current || video.readyState < 2) return;
      const captured = captureFrame(video);
      if (!captured) return;

      inFlight.current = true;
      try {
        const raw = await detector.detect(captured.canvas, lane);
        if (cancelled) return;
        setState({
          result: filterByConfidence(raw, thresholdRef.current),
          error: null,
        });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof PendingRequestError) return; // skipped frame, not an error
        setState((prev) => ({
          result: prev.result,
          error: err instanceof Error ? err.message : "Detection failed",
        }));
      } finally {
        inFlight.current = false;
      }
    };

    const id = setInterval(() => void sample(), intervalMs);
    void sample(); // first sample immediately
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [running, detector, fps, lane, videoRef]);

  // Reset local state when the lane stops.
  useEffect(() => {
    if (!running) setState({ result: null, error: null });
  }, [running]);

  return state;
}
