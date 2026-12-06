/**
 * useSignalController — the cycle state machine.
 *
 * At the START of every cycle it recomputes the adaptive green plan from the
 * latest counts, smoothed with a short moving average (last 3 samples) to
 * avoid jitter. Phases then run in fixed rotation North → East → South → West,
 * each lane getting green then yellow while every other lane is red.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import {
  computeAdaptivePlan,
  LANES,
  movingAverage,
  type LaneId,
  type SignalPlan,
  type SignalSettings,
} from "@/lib/signalLogic";

export type LaneSignalState = "green" | "yellow" | "red";

export interface SignalControllerState {
  cycle: number;
  activeLane: LaneId | null;
  phase: "green" | "yellow" | "idle";
  secondsLeft: number;
  laneStates: Record<LaneId, LaneSignalState>;
  plan: SignalPlan | null;
}

interface Segment {
  lane: LaneId;
  phase: "green" | "yellow";
  start: number;
  duration: number;
}

const TICK_MS = 200;
const COUNT_WINDOW = 3; // moving-average window (samples)

export function useSignalController(
  counts: Record<LaneId, number>,
  settings: SignalSettings,
  running: boolean,
): SignalControllerState {
  const [elapsed, setElapsed] = useState(0); // seconds inside the current cycle

  // Recent count samples per lane, for the moving average.
  const historyRef = useRef<Record<LaneId, number[]>>({
    North: [],
    East: [],
    South: [],
    West: [],
  });

  // Append the latest counts to each lane's history window.
  useEffect(() => {
    for (const lane of LANES) {
      const previous = historyRef.current[lane] ?? [];
      historyRef.current[lane] = [...previous, counts[lane] ?? 0].slice(-COUNT_WINDOW);
    }
  }, [counts]);

  // Plan is recomputed at the start of each cycle; cached between ticks.
  const planRef = useRef<{
    cycle: number;
    plan: SignalPlan;
    settings: SignalSettings;
  } | null>(null);

  const getPlan = useMemo(
    () => (): SignalPlan => {
      const smoothed = {} as Record<LaneId, number>;
      for (const lane of LANES) {
        smoothed[lane] = movingAverage(historyRef.current[lane] ?? [], COUNT_WINDOW);
      }
      return computeAdaptivePlan(smoothed, settings);
    },
    [settings],
  );

  useEffect(() => {
    if (!running) {
      setElapsed(0);
      planRef.current = null;
      return;
    }

    const startedAt = performance.now();
    const id = setInterval(() => {
      const seconds = (performance.now() - startedAt) / 1000;
      setElapsed(seconds % 1e9); // grows monotonically; modulo handled below
    }, TICK_MS);
    return () => clearInterval(id);
  }, [running]);

  // Derive the visible state from the elapsed clock.
  const state = useMemo<SignalControllerState>(() => {
    if (!running) {
      return {
        cycle: 0,
        activeLane: null,
        phase: "idle",
        secondsLeft: 0,
        laneStates: { North: "red", East: "red", South: "red", West: "red" },
        plan: null,
      };
    }

    const existingPlan = planRef.current;
    const candidatePlan =
      existingPlan && existingPlan.settings === settings
        ? existingPlan.plan
        : getPlan();
    const candidateCycleLength =
      LANES.reduce((total, lane) => total + candidatePlan.greens[lane], 0) +
      settings.yellowTime * LANES.length;
    const cycleLength = Math.max(candidateCycleLength, 1);
    const cycleNumber = Math.floor(elapsed / cycleLength);
    const cachedCycle = planRef.current;
    if (
      cachedCycle === null ||
      cachedCycle.settings !== settings ||
      cachedCycle.cycle !== cycleNumber
    ) {
      planRef.current = { cycle: cycleNumber, plan: getPlan(), settings };
    }
    const plan = planRef.current?.plan ?? getPlan();
    const segments: Segment[] = [];
    let cursor = 0;
    for (const lane of LANES) {
      segments.push({ lane, phase: "green", start: cursor, duration: plan.greens[lane] });
      cursor += plan.greens[lane];
      segments.push({ lane, phase: "yellow", start: cursor, duration: settings.yellowTime });
      cursor += settings.yellowTime;
    }
    const actualCycleLength = Math.max(cursor, 1);
    const offset = elapsed % actualCycleLength;

    const active =
      segments.find((s) => offset >= s.start && offset < s.start + s.duration) ??
      segments[segments.length - 1];
    if (!active) {
      return {
        cycle: 0,
        activeLane: null,
        phase: "idle",
        secondsLeft: 0,
        laneStates: { North: "red", East: "red", South: "red", West: "red" },
        plan,
      };
    }

    const laneStates = {} as Record<LaneId, LaneSignalState>;
    for (const lane of LANES) laneStates[lane] = "red";
    laneStates[active.lane] = active.phase;

    const secondsLeft = Math.max(
      0,
      Math.ceil(active.start + active.duration - offset),
    );

    return {
      cycle: cycleNumber + 1,
      activeLane: active.lane,
      phase: active.phase,
      secondsLeft,
      laneStates,
      plan,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, running, getPlan, settings]);

  return state;
}
