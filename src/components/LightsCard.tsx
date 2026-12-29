import { Lightbulb, Power } from 'lucide-react';

interface LightsCardProps {
  light1: boolean;
  light2: boolean;
  onToggleLight1: (next: boolean) => void;
  onToggleLight2: (next: boolean) => void;
  onAllOn: () => void;
  onAllOff: () => void;
}

export function LightsCard({
  light1,
  light2,
  onToggleLight1,
  onToggleLight2,
  onAllOn,
  onAllOff,
}: LightsCardProps) {
  const activeCount = Number(light1) + Number(light2);

  return (
    <section
      aria-label="Lighting Controls"
      className="flex flex-col justify-between rounded-3xl border border-slate-800/80 bg-[#101622] p-5 sm:p-6"
    >
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-50">Lighting</h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {activeCount === 0 ? 'Both lights off' : `${activeCount} of 2 active`}
            </p>
          </div>
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-colors ${
              activeCount > 0
                ? 'bg-amber-500/15 text-amber-400'
                : 'bg-slate-800/80 text-slate-400'
            }`}
          >
            <Lightbulb className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {/* Light 1 */}
          <div
            className={`rounded-2xl border p-4 transition-colors ${
              light1
                ? 'border-amber-500/35 bg-amber-500/[0.06]'
                : 'border-slate-800/90 bg-[#0b1019]'
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    light1 ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Lightbulb className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-100">Light 1</div>
                  <div className={`text-xs ${light1 ? 'text-amber-300' : 'text-slate-500'}`}>
                    {light1 ? 'On' : 'Off'}
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onToggleLight1(true)}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                  light1
                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                }`}
              >
                On
              </button>
              <button
                type="button"
                onClick={() => onToggleLight1(false)}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                  !light1
                    ? 'bg-rose-500/90 text-white'
                    : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Off
              </button>
            </div>
          </div>

          {/* Light 2 */}
          <div
            className={`rounded-2xl border p-4 transition-colors ${
              light2
                ? 'border-amber-500/35 bg-amber-500/[0.06]'
                : 'border-slate-800/90 bg-[#0b1019]'
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    light2 ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Lightbulb className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-100">Light 2</div>
                  <div className={`text-xs ${light2 ? 'text-amber-300' : 'text-slate-500'}`}>
                    {light2 ? 'On' : 'Off'}
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onToggleLight2(true)}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                  light2
                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                }`}
              >
                On
              </button>
              <button
                type="button"
                onClick={() => onToggleLight2(false)}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                  !light2
                    ? 'bg-rose-500/90 text-white'
                    : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Off
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Master scene actions */}
      <div className="mt-6 pt-5 border-t border-slate-800/80">
        <div className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-400">
          <Power className="h-3.5 w-3.5" />
          <span>Master Controls</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onAllOn}
            className="min-h-[46px] rounded-2xl border border-slate-700/80 bg-slate-900 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 active:scale-[0.98] cursor-pointer"
          >
            All On
          </button>
          <button
            type="button"
            onClick={onAllOff}
            className="min-h-[46px] rounded-2xl border border-slate-700/80 bg-slate-900 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 active:scale-[0.98] cursor-pointer"
          >
            All Off
          </button>
        </div>
      </div>
    </section>
  );
}
