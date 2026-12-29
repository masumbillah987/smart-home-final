import { Check, Copy, Download, Share2, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const CAPACITOR_COMMANDS = `npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android`;

export function ApkGuideCard() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(CAPACITOR_COMMANDS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <section className="rounded-3xl border border-slate-800/80 bg-[#101622] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-50">Install &amp; Android APK</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Install directly on Android or package as a native APK with Capacitor
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
          <Smartphone className="h-5 w-5" />
        </div>
      </div>

      {/* Direct PWA install action */}
      <div className="mt-4">
        {isInstalled ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] px-4 py-3 text-xs font-medium text-emerald-300">
            Installed as a standalone app on this device.
          </div>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={install}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 active:scale-[0.98] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Install App on Phone</span>
          </button>
        ) : isIOS ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowIOSGuide((v) => !v)}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 text-sm font-semibold text-slate-100 cursor-pointer"
            >
              <Share2 className="h-4 w-4 text-sky-400" />
              <span>How to Install on iPhone / iPad</span>
            </button>
            {showIOSGuide && (
              <div className="rounded-2xl border border-slate-800 bg-[#0b1019] p-4 text-xs leading-relaxed text-slate-300">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
                <br />
                3. Tap <strong>Add</strong> to launch full screen.
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-[#0b1019] px-4 py-3 text-xs leading-relaxed text-slate-300">
            On Android Chrome, open the menu (⋮) and tap <strong>Install app</strong> or{' '}
            <strong>Add to Home screen</strong> for app-style standalone launch.
          </div>
        )}
      </div>

      {/* Capacitor APK packaging steps */}
      <div className="mt-5 border-t border-slate-800/80 pt-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">
            Build Signed APK (Capacitor + Android Studio)
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0b1019] p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300">
          {CAPACITOR_COMMANDS}
        </pre>

        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Included <span className="font-mono text-slate-200">capacitor.config.ts</span> enables{' '}
          <span className="font-mono text-slate-200">cleartext: true</span> so your APK can reach{' '}
          <span className="font-mono text-slate-200">http://192.168.4.1</span>. In{' '}
          <span className="font-mono text-slate-200">AndroidManifest.xml</span>, also add{' '}
          <span className="font-mono text-slate-200">android:usesCleartextTraffic=&quot;true&quot;</span>{' '}
          and <span className="font-mono text-slate-200">RECORD_AUDIO</span> permission for voice commands.
        </p>
      </div>
    </section>
  );
}
