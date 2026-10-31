/**
 * SettingsDrawer — right-side sheet with signal timing parameters, detection
 * settings and the detector mode selector ("Browser demo" / "ML API").
 */
import * as Dialog from "@radix-ui/react-dialog";
import { Settings, X } from "lucide-react";

import type { AppSettings } from "@/lib/settings";
import { sanitizeSettings } from "@/lib/settings";
import type { DetectorMode } from "@/lib/detectors";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
  mode: DetectorMode;
  onModeChange: (mode: DetectorMode) => void;
  mlApiAvailable: boolean;
}

function NumberField({
  label,
  hint,
  value,
  suffix,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  suffix: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="text-sm">
        {label}
        {hint ? <span className="block text-[11px] text-muted-foreground">{hint}</span> : null}
      </span>
      <span className="flex items-center gap-1.5">
        <input
          type="number"
          value={value}
          step="1"
          min="0"
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-20 rounded-md border border-input bg-background px-2 py-1 text-right text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <span className="w-6 text-[11px] text-muted-foreground">{suffix}</span>
      </span>
    </label>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-sm">
        {label}
        <span className="text-xs tabular-nums text-muted-foreground">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-secondary accent-[var(--color-primary)]"
      />
    </label>
  );
}

export function SettingsDrawer({
  open,
  onOpenChange,
  settings,
  onChange,
  mode,
  onModeChange,
  mlApiAvailable,
}: Props) {
  const set = (patch: Partial<AppSettings>) => onChange(sanitizeSettings({ ...settings, ...patch }));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:border-ring/50"
        >
          <Settings className="h-3.5 w-3.5" />
          Settings
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in" />
        <Dialog.Content className="fixed right-0 top-0 z-50 flex h-full w-full max-w-sm flex-col gap-5 overflow-y-auto border-l border-border bg-card p-6 shadow-xl data-[state=open]:animate-in data-[state=open]:slide-in-from-right">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold">Settings</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close settings"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Signal timing, detection settings and detector mode.
          </Dialog.Description>

          <section className="flex flex-col gap-3.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Signal timing
            </h4>
            <NumberField
              label="Total cycle time"
              hint="Greens plus four yellow intervals"
              value={settings.cycleTime}
              suffix="s"
              onChange={(v) => set({ cycleTime: v })}
            />
            <NumberField
              label="Minimum green"
              value={settings.minGreen}
              suffix="s"
              onChange={(v) => set({ minGreen: v })}
            />
            <NumberField
              label="Maximum green"
              value={settings.maxGreen}
              suffix="s"
              onChange={(v) => set({ maxGreen: v })}
            />
            <NumberField
              label="Yellow time"
              value={settings.yellowTime}
              suffix="s"
              onChange={(v) => set({ yellowTime: v })}
            />
          </section>

          <section className="flex flex-col gap-3.5 border-t border-border pt-4">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Detection
            </h4>
            <SliderField
              label="Confidence threshold"
              value={settings.confidenceThreshold}
              min={0.05}
              max={0.9}
              step={0.05}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set({ confidenceThreshold: v })}
            />
            <SliderField
              label="Detection rate"
              value={settings.detectionFps}
              min={0.5}
              max={5}
              step={0.5}
              format={(v) => `${v} fps / lane`}
              onChange={(v) => set({ detectionFps: v })}
            />
          </section>

          <section className="flex flex-col gap-2.5 border-t border-border pt-4">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Detector
            </h4>
            {(
              [
                { value: "browser", label: "Browser demo", hint: "Pretrained COCO-SSD, runs locally" },
                { value: "api", label: "ML API", hint: "External FastAPI + fine-tuned YOLOv8" },
              ] as const
            ).map((option) => {
              const disabled = option.value === "api" && !mlApiAvailable;
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => onModeChange(option.value)}
                  className={cn(
                    "flex flex-col items-start gap-0.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors",
                    mode === option.value
                      ? "border-primary bg-secondary"
                      : "border-border bg-background hover:border-ring/50",
                    disabled && "cursor-not-allowed opacity-50 hover:border-border",
                  )}
                >
                  <span className="text-sm font-medium">{option.label}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {disabled ? "Set VITE_ML_API_URL to enable" : option.hint}
                  </span>
                </button>
              );
            })}
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
