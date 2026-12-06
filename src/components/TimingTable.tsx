/**
 * TimingTable — per-lane vehicle count, assigned green time, current signal
 * status, plus the current cycle number and actual cycle length.
 */
import { LANES, type LaneId, type SignalPlan } from "@/lib/signalLogic";
import type { LaneSignalState } from "@/hooks/useSignalController";
import { cn } from "@/lib/utils";

interface Props {
  counts: Record<LaneId, number | null>;
  plan: SignalPlan | null;
  laneStates: Record<LaneId, LaneSignalState>;
  activeLane: LaneId | null;
  phase: "green" | "yellow" | "idle";
  cycle: number;
  cycleLength: number;
}

function StatusChip({ state, active }: { state: LaneSignalState; active: boolean }) {
  if (state === "green")
    return (
      <span className="rounded-md bg-signal-green/15 px-2 py-0.5 text-[11px] font-semibold text-signal-green">
        Green
      </span>
    );
  if (state === "yellow")
    return (
      <span className="rounded-md bg-signal-yellow/20 px-2 py-0.5 text-[11px] font-semibold text-signal-yellow">
        Yellow
      </span>
    );
  return (
    <span
      className={cn(
        "rounded-md px-2 py-0.5 text-[11px] font-medium",
        active ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground",
      )}
    >
      {active ? "Waiting" : "Red"}
    </span>
  );
}

export function TimingTable({
  counts,
  plan,
  laneStates,
  activeLane,
  phase,
  cycle,
  cycleLength,
}: Props) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h3 className="text-sm font-semibold">Timing plan</h3>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
            <th className="pb-2 font-medium">Lane</th>
            <th className="pb-2 font-medium">Vehicles</th>
            <th className="pb-2 font-medium">Green (s)</th>
            <th className="pb-2 text-right font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {LANES.map((lane) => (
            <tr key={lane} className="border-t border-border">
              <td className="py-2 font-medium">{lane}</td>
              <td className="py-2 tabular-nums text-muted-foreground">
                {counts[lane] ?? "—"}
              </td>
              <td className="py-2 tabular-nums">
                {plan ? plan.greens[lane].toFixed(1) : "—"}
              </td>
              <td className="py-2 text-right">
                <StatusChip state={laneStates[lane]} active={lane === activeLane} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-border text-xs text-muted-foreground">
            <td className="pt-2" colSpan={2}>
              Cycle #{cycle}
              {phase === "idle" ? " (stopped)" : ""}
            </td>
            <td className="pt-2 tabular-nums" colSpan={2}>
              {cycleLength > 0 ? `cycle length ${cycleLength.toFixed(1)}s` : ""}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
