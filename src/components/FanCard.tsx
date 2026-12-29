import { Wind } from 'lucide-react';

interface FanCardProps {
  enabled: boolean;
  speed: number;
  onToggle: (next: boolean) => void;
  onSpeedPreview: (speed: number) => void;
  onSpeedCommit: (speed: number) => void;
}

const SPEED_PRESETS = [25, 50, 75, 100];

export function FanCard({
  enabled,
  speed,
  onToggle,
  onSpeedPreview,
  onSpeedCommit,
}: FanCardProps) {
  // Smooth speed-proportional rotation (faster at 100%, gentler at 25%)
  const spinDuration = enabled ? `${Math.max(0.32, 1.45 - (speed / 100) * 1.1).toFixed(2)}s` : '0s';

  return (
    <section
      aria-label="Fan Controller"
      className="flex flex-col justify-between rounded-3xl border border-slate-800/80 bg-[#101622] p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-50">Ceiling Fan</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {enabled ? `Running at ${speed}% speed` : 'Powered off'}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-colors ${
            enabled
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-slate-800/80 text-slate-400'
          }`}
        >
          <Wind className="h-5 w-5" />
        </div>
      </div>

      {/* Rotary fan blade graphic */}
      <div className="my-6 flex items-center justify-center">
        <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-slate-800 bg-[#0b1019]">
          <div
            className={`absolute inset-2 rounded-full border transition-colors duration-300 ${
              enabled ? 'border-emerald-500/25' : 'border-slate-800/60'
            }`}
          />
          <svg
            viewBox="0 0 100 100"
            className={`h-24 w-24 transition-colors duration-200 ${
              enabled ? 'fan-spin text-emerald-400' : 'text-slate-600'
            }`}
            style={enabled ? { animationDuration: spinDuration } : undefined}
            aria-hidden="true"
          >
            <path d="M50 8 C66 22 64 42 50 50 C36 42 34 22 50 8 Z" fill="currentColor" />
            <path d="M92 50 C78 66 58 64 50 50 C58 36 78 34 92 50 Z" fill="currentColor" />
            <path d="M50 92 C34 78 36 58 50 50 C64 58 66 78 50 92 Z" fill="currentColor" />
            <path d="M8 50 C22 34 42 36 50 50 C42 64 22 66 8 50 Z" fill="currentColor" />
            <circle cx="50" cy="50" r="10" fill="#0b1019" stroke="currentColor" strokeWidth="3" />
            <circle cx="50" cy="50" r="3.5" fill="#f8fafc" />
          </svg>
        </div>
      </div>

      {/* ON / OFF controls */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onToggle(true)}
          className={`min-h-[48px] rounded-2xl text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
            enabled
              ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
              : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
          }`}
        >
          Turn On
        </button>
        <button
          type="button"
          onClick={() => onToggle(false)}
          className={`min-h-[48px] rounded-2xl text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
            !enabled
              ? 'bg-rose-500/90 text-white shadow-lg shadow-rose-500/15'
              : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
          }`}
        >
          Turn Off
        </button>
      </div>

      {/* Speed slider */}
      <div className="mt-6 pt-5 border-t border-slate-800/80">
        <div className="mb-3 flex items-baseline justify-between">
          <label htmlFor="fanSpeedSlider" className="text-xs font-medium text-slate-300">
            Rotation Speed
          </label>
          <span className="font-mono text-lg font-semibold tabular-nums text-slate-50">
            {speed}%
          </span>
        </div>

        <input
          id="fanSpeedSlider"
          type="range"
          min={0}
          max={100}
          value={speed}
          disabled={!enabled}
          onChange={(e) => onSpeedPreview(Number(e.target.value))}
          onMouseUp={(e) => onSpeedCommit(Number((e.target as HTMLInputElement).value))}
          onTouchEnd={(e) => onSpeedCommit(Number((e.target as HTMLInputElement).value))}
          onKeyUp={(e) => onSpeedCommit(Number((e.target as HTMLInputElement).value))}
          className="speed-slider"
        />

        <div className="mt-4 grid grid-cols-4 gap-2">
          {SPEED_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={!enabled}
              onClick={() => onSpeedCommit(preset)}
              className={`min-h-[40px] rounded-xl font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                enabled && speed === preset
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-100 hover:bg-slate-800'
              }`}
            >
              {preset}%
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
