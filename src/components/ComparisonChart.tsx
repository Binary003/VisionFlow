/**
 * ComparisonChart — estimated average waiting time per lane under the
 * fixed-time (equal green) plan versus the adaptive plan. Values are
 * ESTIMATES from the uniform-arrival model in signalLogic.ts.
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  estimateWaitsForPlan,
  computeAdaptivePlan,
  fixedTimePlan,
  LANES,
  type LaneId,
  type SignalSettings,
} from "@/lib/signalLogic";

interface Props {
  counts: Record<LaneId, number | null>;
  settings: SignalSettings;
}

function hasAllCounts(
  counts: Props["counts"],
): counts is Record<LaneId, number> {
  return LANES.every((lane) => counts[lane] !== null);
}

export function ComparisonChart({ counts, settings }: Props) {
  if (!hasAllCounts(counts)) {
    return (
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h3 className="text-sm font-semibold">Fixed-time vs adaptive</h3>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Waiting for a detector result from each lane.
        </p>
      </div>
    );
  }

  const adaptive = computeAdaptivePlan(counts, settings);
  const fixed = fixedTimePlan(settings);
  const adaptiveWaits = estimateWaitsForPlan(adaptive);
  const fixedWaits = estimateWaitsForPlan(fixed);

  const data = ["North", "East", "South", "West"].map((lane) => ({
    lane,
    Fixed: Number(fixedWaits[lane as LaneId].toFixed(1)),
    Adaptive: Number(adaptiveWaits[lane as LaneId].toFixed(1)),
  }));

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold">Fixed-time vs adaptive</h3>
        <span className="text-[11px] font-medium text-muted-foreground">
          Estimated average wait (s)
        </span>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Estimated from current vehicle counts assuming uniform arrivals — a first-order
        comparison, not a measured result.
      </p>
      <div className="mt-4 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis dataKey="lane" tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} unit="s" />
            <Tooltip
              cursor={{ fill: "var(--color-muted) / 40%" }}
              contentStyle={{
                borderRadius: 10,
                border: "1px solid var(--color-border)",
                fontSize: 12,
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="Fixed" fill="oklch(0.55 0.04 255)" radius={[6, 6, 0, 0]} maxBarSize={36} />
            <Bar dataKey="Adaptive" fill="oklch(0.66 0.19 150)" radius={[6, 6, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
