import { CheckCircle2, Cloud, Home, Loader2, RefreshCw, Wifi, XCircle } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface SetupScreenProps {
  initialName: string;
  scanStatus: 'scanning' | 'found' | 'not-found';
  hasHomeWifiSaved: boolean;
  onSaveName: (name: string) => void;
  onRescan: () => void;
  onContinueLocal: () => void;
  onSkipToCloud: () => void;
}

export function SetupScreen({
  initialName,
  scanStatus,
  hasHomeWifiSaved,
  onSaveName,
  onRescan,
  onContinueLocal,
  onSkipToCloud,
}: SetupScreenProps) {
  const [nameInput, setNameInput] = useState(initialName);
  const [savedName, setSavedName] = useState(initialName);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    setSavedName(trimmed);
    onSaveName(trimmed);
  };

  const canContinueLocal = Boolean(savedName) && scanStatus === 'found';

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        {/* Brand lockup */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl border border-slate-800 bg-[#101622] text-emerald-400">
            <Home className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-50">
            Smart Home
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Initial setup for local ESP and cloud control
          </p>
        </div>

        {/* Step 1: Name */}
        <section
          className={`mb-4 rounded-3xl border p-5 transition-colors ${
            savedName
              ? 'border-emerald-500/35 bg-emerald-500/[0.04]'
              : 'border-slate-800 bg-[#101622]'
          }`}
        >
          <div className="mb-3 flex items-center gap-2.5">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                savedName
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              1
            </span>
            <h2 className="text-sm font-semibold text-slate-100">Your Name</h2>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (savedName && e.target.value.trim() !== savedName) {
                  setSavedName('');
                }
              }}
              placeholder="Enter your name"
              maxLength={24}
              autoComplete="off"
              className="min-h-[46px] flex-1 rounded-2xl border border-slate-700/80 bg-[#0b1019] px-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[46px] rounded-2xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              Save
            </button>
          </form>

          {savedName && (
            <p className="mt-2.5 text-xs text-emerald-300">
              Welcome, {savedName}.
            </p>
          )}
        </section>

        {/* Step 2: WiFi */}
        <section
          className={`mb-5 rounded-3xl border p-5 transition-colors ${
            scanStatus === 'found'
              ? 'border-emerald-500/35 bg-emerald-500/[0.04]'
              : 'border-slate-800 bg-[#101622]'
          }`}
        >
          <div className="mb-3 flex items-center gap-2.5">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                scanStatus === 'found'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              2
            </span>
            <h2 className="text-sm font-semibold text-slate-100">
              Connect to Device WiFi
            </h2>
          </div>

          <div className="mb-3 flex items-start gap-3 rounded-2xl border border-slate-800 bg-[#0b1019] p-3.5 text-xs leading-relaxed text-slate-300">
            <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <div>
              Open phone WiFi Settings and join:
              <div className="mt-1 font-mono text-[11px] text-slate-200">
                Network: <span className="text-sky-300">Smart Home</span> · Pass:{' '}
                <span className="text-sky-300">12345678</span>
              </div>
            </div>
          </div>

          <div
            className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
              scanStatus === 'scanning'
                ? 'border-amber-500/35 bg-amber-500/[0.06]'
                : scanStatus === 'found'
                ? 'border-emerald-500/40 bg-emerald-500/[0.08]'
                : 'border-rose-500/35 bg-rose-500/[0.06]'
            }`}
          >
            {scanStatus === 'scanning' && (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-amber-400" />
            )}
            {scanStatus === 'found' && (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            )}
            {scanStatus === 'not-found' && (
              <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
            )}

            <div className="min-w-0 flex-1">
              <div
                className={`text-sm font-semibold ${
                  scanStatus === 'scanning'
                    ? 'text-amber-300'
                    : scanStatus === 'found'
                    ? 'text-emerald-300'
                    : 'text-rose-300'
                }`}
              >
                {scanStatus === 'scanning' && 'Searching for device...'}
                {scanStatus === 'found' && 'Device found'}
                {scanStatus === 'not-found' && 'Device not found'}
              </div>
              <div className="text-xs text-slate-400">
                {scanStatus === 'scanning' && 'Probing 192.168.4.1 and smarthome.local'}
                {scanStatus === 'found' && 'Ready for direct local control'}
                {scanStatus === 'not-found' && 'Join "Smart Home" WiFi or use Cloud Mode'}
              </div>
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onRescan}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/90 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700 active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${scanStatus === 'scanning' ? 'animate-spin' : ''}`} />
            <span>Scan for Smart Home</span>
          </button>

          {canContinueLocal && (
            <button
              type="button"
              onClick={onContinueLocal}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-emerald-500 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 active:scale-[0.98] cursor-pointer"
            >
              Continue to Control
            </button>
          )}

          {savedName && (
            <button
              type="button"
              onClick={onSkipToCloud}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-transparent text-sm font-medium text-slate-300 transition-colors hover:bg-slate-900 hover:text-slate-100 active:scale-[0.98] cursor-pointer"
            >
              <Cloud className="h-4 w-4 text-sky-400" />
              <span>{hasHomeWifiSaved ? 'Skip — Use Cloud Mode' : 'Continue via Cloud (MQTT)'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
