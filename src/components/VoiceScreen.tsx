import { Mic, MicOff } from 'lucide-react';
import { VOICE_COMMAND_GROUPS } from '../lib/voiceParser';
import { VoiceLang } from '../types/smartHome';

interface VoiceScreenProps {
  supported: boolean;
  isListening: boolean;
  voiceLang: VoiceLang;
  alwaysListening: boolean;
  requireWakeWord: boolean;
  manualStop: boolean;
  isAwake: boolean;
  lastTranscript: string;
  lastAction: string;
  onToggleVoice: () => void;
  onToggleAlwaysListening: () => void;
  onToggleWakeWord: () => void;
  onChangeLang: (lang: VoiceLang) => void;
}

const LANGUAGES: Array<{ code: VoiceLang; label: string }> = [
  { code: 'en-US', label: 'English' },
  { code: 'bn-BD', label: 'বাংলা' },
  { code: 'hi-IN', label: 'हिंदी' },
];

export function VoiceScreen({
  supported,
  isListening,
  voiceLang,
  alwaysListening,
  requireWakeWord,
  manualStop,
  isAwake,
  lastTranscript,
  lastAction,
  onToggleVoice,
  onToggleAlwaysListening,
  onToggleWakeWord,
  onChangeLang,
}: VoiceScreenProps) {
  const statusLabel = !supported
    ? 'Speech recognition unavailable'
    : isListening
    ? requireWakeWord && !isAwake
      ? 'Listening for "Hey Smart"'
      : 'Listening for your command...'
    : alwaysListening && !manualStop
    ? 'Always listening armed'
    : alwaysListening && manualStop
    ? 'Paused — tap mic to resume'
    : 'Tap the microphone to speak';

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Primary Voice Trigger & Options */}
      <section className="rounded-3xl border border-slate-800/80 bg-[#101622] p-6 lg:col-span-5 flex flex-col justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-50">Voice Control</h2>
          <p className="mt-1 text-xs text-slate-400">
            Speak commands in English, Bengali, or Hindi
          </p>

          {/* Language segmented control */}
          <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#0b1019] p-1 border border-slate-800">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => onChangeLang(l.code)}
                className={`min-h-[42px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  voiceLang === l.code
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          {/* Big Microphone Trigger */}
          <div className="my-8 flex flex-col items-center">
            <button
              type="button"
              disabled={!supported}
              onClick={onToggleVoice}
              aria-label={isListening ? 'Stop listening' : 'Start voice command'}
              className={`relative flex h-28 w-28 items-center justify-center rounded-full transition-all active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isListening
                  ? 'bg-rose-500 text-white shadow-xl shadow-rose-500/35'
                  : alwaysListening && !manualStop
                  ? 'bg-emerald-500 text-slate-950 shadow-xl shadow-emerald-500/25'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400 shadow-xl shadow-sky-500/20'
              }`}
            >
              {supported ? <Mic className="h-11 w-11" /> : <MicOff className="h-11 w-11" />}
            </button>

            <div className="mt-5 flex items-center gap-2 text-sm font-medium text-slate-200">
              {isListening && (
                <span className="flex items-end gap-0.5 h-4" aria-hidden="true">
                  <span className="voice-bar w-1 h-full rounded-full bg-rose-400" />
                  <span
                    className="voice-bar w-1 h-full rounded-full bg-rose-400"
                    style={{ animationDelay: '0.18s' }}
                  />
                  <span
                    className="voice-bar w-1 h-full rounded-full bg-rose-400"
                    style={{ animationDelay: '0.36s' }}
                  />
                </span>
              )}
              <span>{statusLabel}</span>
            </div>

            {lastTranscript && (
              <div className="mt-4 w-full rounded-2xl border border-slate-800 bg-[#0b1019] px-4 py-3 text-center">
                <div className="text-xs text-slate-400">Last heard</div>
                <div className="mt-0.5 text-sm font-medium text-slate-100">
                  &ldquo;{lastTranscript}&rdquo;
                </div>
                {lastAction && (
                  <div className="mt-1 text-xs font-medium text-emerald-400">{lastAction}</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Continuous mode toggles */}
        <div className="space-y-2.5 border-t border-slate-800/80 pt-5">
          <button
            type="button"
            onClick={onToggleAlwaysListening}
            className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-800 bg-[#0b1019] px-4 text-left transition-colors hover:bg-slate-900 cursor-pointer"
          >
            <div>
              <div className="text-sm font-semibold text-slate-100">Always Listening</div>
              <div className="text-[11px] text-slate-400">Keep mic active while app is open</div>
            </div>
            <span
              className={`text-xs font-bold ${
                alwaysListening ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {alwaysListening ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleWakeWord}
            className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-800 bg-[#0b1019] px-4 text-left transition-colors hover:bg-slate-900 cursor-pointer"
          >
            <div>
              <div className="text-sm font-semibold text-slate-100">Wake Word</div>
              <div className="text-[11px] text-slate-400">Require &ldquo;Hey Smart&rdquo; first</div>
            </div>
            <span
              className={`text-xs font-bold ${
                requireWakeWord ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {requireWakeWord ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </section>

      {/* Supported Commands Reference */}
      <section className="rounded-3xl border border-slate-800/80 bg-[#101622] p-6 lg:col-span-7">
        <h3 className="text-lg font-bold tracking-tight text-slate-50">Voice Commands</h3>
        <p className="mt-1 text-xs text-slate-400">
          Supports English, Bengali script, Hindi digits, and Banglish keywords
        </p>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {VOICE_COMMAND_GROUPS.map((group) => (
            <div key={group.title}>
              <h4 className="mb-2.5 text-xs font-semibold text-sky-400">{group.title}</h4>
              <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800/80 bg-[#0b1019]">
                {group.items.map((item) => (
                  <div key={item.en} className="px-4 py-3">
                    <div className="text-sm font-semibold text-slate-100">&ldquo;{item.en}&rdquo;</div>
                    <div className="mt-0.5 text-xs text-slate-400">{item.bn}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-5 text-xs leading-relaxed text-slate-400">
          Always Listening keeps the microphone open while this screen stays active and pauses automatically when you switch apps to save battery.
        </p>
      </section>
    </div>
  );
}
