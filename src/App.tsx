import {
  CheckCircle2,
  Download,
  Home,
  Loader2,
  Mic,
  Settings,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FanCard } from './components/FanCard';
import { LightsCard } from './components/LightsCard';
import { SettingsScreen } from './components/SettingsScreen';
import { SetupScreen } from './components/SetupScreen';
import { VoiceScreen } from './components/VoiceScreen';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { useVoiceControl } from './hooks/useVoiceControl';
import {
  fetchEspSettings,
  fetchLocalStatus,
  probeLocalEsp,
  sendLocalEspCommand,
} from './lib/espApi';
import { SmartHomeMqttService } from './lib/mqttClient';
import {
  AppScreen,
  ConnectionMode,
  DEFAULT_DEVICE_STATE,
  DEFAULT_IR_CODES,
  DEFAULT_MQTT_CONFIG,
  DeviceState,
  IrCodes,
  MqttConfig,
  POLL_FAILURE_LIMIT,
  POLL_INTERVAL_MS,
  ToastMessage,
  WifiInfo,
} from './types/smartHome';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<T>) } : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [bootText, setBootText] = useState('Connecting to Smart Home...');
  const [screen, setScreen] = useState<AppScreen>('dashboard');

  const [userName, setUserName] = useState(() => localStorage.getItem('smartHomeUserName') || '');
  const [savedSsid, setSavedSsid] = useState(() => localStorage.getItem('espWifiSsid') || '');

  const [currentMode, setCurrentMode] = useState<ConnectionMode>(null);
  const [localBase, setLocalBase] = useState<string | null>(null);
  const [mqttConnected, setMqttConnected] = useState(false);

  const [deviceState, setDeviceState] = useState<DeviceState>(() =>
    loadJson<DeviceState>('deviceState', DEFAULT_DEVICE_STATE)
  );
  const [wifiInfo, setWifiInfo] = useState<WifiInfo>({});
  const [irCodes, setIrCodes] = useState<IrCodes>(DEFAULT_IR_CODES);
  const [memEnabled, setMemEnabled] = useState(false);
  const [wifiSafeEnabled, setWifiSafeEnabled] = useState(false);
  const [mqttConfig, setMqttConfig] = useState<MqttConfig>(() =>
    loadJson<MqttConfig>('mqttConfig', DEFAULT_MQTT_CONFIG)
  );

  // Setup state
  const [scanStatus, setScanStatus] = useState<'scanning' | 'found' | 'not-found'>('scanning');
  const [setupEsp, setSetupEsp] = useState<{ base: string; data: Partial<DeviceState> } | null>(
    null
  );

  // Modals & toasts
  const [wifiSuccessSsid, setWifiSuccessSsid] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const mqttRef = useRef<SmartHomeMqttService | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollFailuresRef = useRef(0);
  const toastIdRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const notify = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'info') => {
      const id = ++toastIdRef.current;
      setToast({ id, text, tone });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 2600);
    },
    []
  );

  const applyDeviceState = useCallback((patch: Partial<DeviceState>) => {
    setDeviceState((prev) => {
      const next: DeviceState = {
        fanEnabled: typeof patch.fanEnabled === 'boolean' ? patch.fanEnabled : prev.fanEnabled,
        fanSpeed: typeof patch.fanSpeed === 'number' ? patch.fanSpeed : prev.fanSpeed,
        light1State: typeof patch.light1State === 'boolean' ? patch.light1State : prev.light1State,
        light2State: typeof patch.light2State === 'boolean' ? patch.light2State : prev.light2State,
      };
      if (
        next.fanEnabled !== prev.fanEnabled ||
        next.fanSpeed !== prev.fanSpeed ||
        next.light1State !== prev.light1State ||
        next.light2State !== prev.light2State
      ) {
        try {
          localStorage.setItem('deviceState', JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      }
      return prev;
    });
  }, []);

  const stopLocalPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollFailuresRef.current = 0;
  }, []);

  const stopMqtt = useCallback(() => {
    mqttRef.current?.disconnect();
    setMqttConnected(false);
  }, []);

  const connectMqtt = useCallback(
    (cfg: MqttConfig) => {
      if (!mqttRef.current) {
        mqttRef.current = new SmartHomeMqttService();
      }
      mqttRef.current.connect(cfg, {
        onConnect: () => setMqttConnected(true),
        onDisconnect: () => setMqttConnected(false),
        onStateMessage: (state) => applyDeviceState(state),
        onError: () => setMqttConnected(false),
      });
    },
    [applyDeviceState]
  );

  const refreshLocalSettings = useCallback(async (base: string) => {
    const info = await fetchEspSettings(base);
    if (info.wifi) setWifiInfo(info.wifi);
    if (info.irCodes) setIrCodes(info.irCodes);
    if (typeof info.memEnabled === 'boolean') setMemEnabled(info.memEnabled);
    if (typeof info.wifiSafeEnabled === 'boolean') setWifiSafeEnabled(info.wifiSafeEnabled);
  }, []);

  const enterRemoteMode = useCallback(
    (cfg: MqttConfig) => {
      stopLocalPolling();
      setCurrentMode('remote');
      setLocalBase(null);
      connectMqtt(cfg);
    },
    [connectMqtt, stopLocalPolling]
  );

  const enterLocalMode = useCallback(
    (base: string, data: Partial<DeviceState>, cfg: MqttConfig) => {
      stopMqtt();
      setCurrentMode('local');
      setLocalBase(base);
      applyDeviceState(data);
      refreshLocalSettings(base);

      stopLocalPolling();
      pollFailuresRef.current = 0;
      pollTimerRef.current = setInterval(async () => {
        const status = await fetchLocalStatus(base);
        if (status) {
          applyDeviceState(status);
          pollFailuresRef.current = 0;
        } else {
          pollFailuresRef.current += 1;
          if (pollFailuresRef.current >= POLL_FAILURE_LIMIT) {
            notify('Local connection lost — switching to cloud', 'info');
            enterRemoteMode(cfg);
          }
        }
      }, POLL_INTERVAL_MS);
    },
    [applyDeviceState, enterRemoteMode, notify, refreshLocalSettings, stopLocalPolling, stopMqtt]
  );

  const sendCommand = useCallback(
    async (cmd: string): Promise<boolean> => {
      if (currentMode === 'local' && localBase) {
        try {
          const data = await sendLocalEspCommand(localBase, cmd);
          if (data) {
            applyDeviceState(data);
            return true;
          }
        } catch {
          pollFailuresRef.current += 1;
          if (pollFailuresRef.current >= POLL_FAILURE_LIMIT) {
            enterRemoteMode(mqttConfig);
          }
        }
        return false;
      }

      if (currentMode === 'remote') {
        const ok = mqttRef.current?.publish(cmd) ?? false;
        if (!ok) {
          notify('Cloud connection not ready', 'error');
        }
        return ok;
      }

      notify('Not connected to device', 'error');
      return false;
    },
    [applyDeviceState, currentMode, enterRemoteMode, localBase, mqttConfig, notify]
  );

  const executeVoiceCommands = useCallback(
    (commands: string[], newSpeed?: number) => {
      if (typeof newSpeed === 'number') {
        applyDeviceState({ fanSpeed: newSpeed });
      }
      commands.forEach((cmd) => {
        void sendCommand(cmd);
      });
    },
    [applyDeviceState, sendCommand]
  );

  const voice = useVoiceControl({
    currentMode,
    fanSpeed: deviceState.fanSpeed,
    onExecuteCommands: executeVoiceCommands,
    onNotify: notify,
  });

  const scanForSetup = useCallback(async () => {
    setScanStatus('scanning');
    setSetupEsp(null);
    const found = await probeLocalEsp();
    if (found) {
      setSetupEsp(found);
      applyDeviceState(found.data);
      setScanStatus('found');
    } else {
      setScanStatus('not-found');
    }
  }, [applyDeviceState]);

  // Initial boot sequence
  useEffect(() => {
    let active = true;

    async function boot() {
      const savedName = localStorage.getItem('smartHomeUserName') || '';
      const setupCompleted = localStorage.getItem('setupCompleted') === 'true';

      if (!savedName || !setupCompleted) {
        if (!active) return;
        setScreen('setup');
        setBooting(false);
        void scanForSetup();
        return;
      }

      setBootText('Scanning local Smart Home network...');
      const found = await probeLocalEsp();
      if (!active) return;

      if (found) {
        enterLocalMode(found.base, found.data, mqttConfig);
        setScreen('dashboard');
        setBooting(false);
        return;
      }

      setBootText('Connecting via cloud...');
      enterRemoteMode(mqttConfig);
      setScreen('dashboard');
      setBooting(false);
    }

    void boot();

    return () => {
      active = false;
      stopLocalPolling();
      stopMqtt();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
    // Run boot once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh settings when entering settings screen in local mode
  useEffect(() => {
    if (screen === 'settings' && currentMode === 'local' && localBase) {
      void refreshLocalSettings(localBase);
    }
  }, [screen, currentMode, localBase, refreshLocalSettings]);

  const handleSaveName = (name: string) => {
    setUserName(name);
    localStorage.setItem('smartHomeUserName', name);
    notify('Name saved', 'success');
  };

  const handleContinueLocal = () => {
    if (!userName || !setupEsp) return;
    localStorage.setItem('setupCompleted', 'true');
    enterLocalMode(setupEsp.base, setupEsp.data, mqttConfig);
    setScreen('dashboard');
  };

  const handleSkipToCloud = () => {
    if (!userName) return;
    localStorage.setItem('setupCompleted', 'true');
    enterRemoteMode(mqttConfig);
    setScreen('dashboard');
  };

  const handleSaveMqttConfig = (next: MqttConfig) => {
    setMqttConfig(next);
    localStorage.setItem('mqttConfig', JSON.stringify(next));
    if (currentMode === 'remote') {
      connectMqtt(next);
    }
  };

  const handleMasterResetDone = () => {
    localStorage.removeItem('setupCompleted');
    localStorage.removeItem('deviceState');
    localStorage.removeItem('espWifiSsid');
    setSavedSsid('');
    setDeviceState(DEFAULT_DEVICE_STATE);
    stopLocalPolling();
    stopMqtt();
    setCurrentMode(null);
    setLocalBase(null);
    setScreen('setup');
    void scanForSetup();
  };

  const connectionLabel =
    currentMode === 'local'
      ? 'Local'
      : currentMode === 'remote' && mqttConnected
      ? 'Cloud'
      : currentMode === 'remote'
      ? 'Connecting'
      : 'Offline';

  const connectionDotClass =
    currentMode === 'local'
      ? 'bg-emerald-400'
      : currentMode === 'remote' && mqttConnected
      ? 'bg-sky-400'
      : currentMode === 'remote'
      ? 'bg-amber-400 animate-pulse'
      : 'bg-rose-400';

  if (booting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-3xl border border-slate-800 bg-[#101622] text-emerald-400">
          <Home className="h-8 w-8" />
        </div>
        <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
        <p className="mt-4 text-sm text-slate-400">{bootText}</p>
      </div>
    );
  }

  if (screen === 'setup') {
    return (
      <>
        <SetupScreen
          initialName={userName}
          scanStatus={scanStatus}
          hasHomeWifiSaved={Boolean(savedSsid)}
          onSaveName={handleSaveName}
          onRescan={() => void scanForSetup()}
          onContinueLocal={handleContinueLocal}
          onSkipToCloud={handleSkipToCloud}
        />
        {toast && (
          <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl border border-slate-700 bg-slate-900/95 px-5 py-2.5 text-xs font-medium text-slate-100 shadow-xl backdrop-blur-md">
            {toast.text}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#090d14] text-slate-100 pb-24 lg:pb-12">
      {/* Top Navigation Bar (Desktop 3-zone contract + Compact Mobile Bar) */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d14]/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setScreen('dashboard')}
            className="text-base font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Smart Home
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setScreen('dashboard')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                screen === 'dashboard'
                  ? 'text-slate-50 underline underline-offset-8 decoration-emerald-400 decoration-2'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Control
            </button>
            <button
              type="button"
              onClick={() => setScreen('voice')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                screen === 'voice'
                  ? 'text-slate-50 underline underline-offset-8 decoration-sky-400 decoration-2'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Voice
            </button>
            <button
              type="button"
              onClick={() => setScreen('settings')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                screen === 'settings'
                  ? 'text-slate-50 underline underline-offset-8 decoration-sky-400 decoration-2'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Settings
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isInstallable && !isInstalled ? (
              <button
                type="button"
                onClick={() => void install()}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={voice.toggleVoice}
                aria-label="Voice command"
                className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  voice.isListening
                    ? 'bg-rose-500 text-white'
                    : voice.alwaysListening && !voice.manualStop
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Mic className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        {/* Clean live connection summary row */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-50 sm:text-3xl">
              {screen === 'dashboard' && (userName ? `Hello, ${userName}` : 'Home Control')}
              {screen === 'voice' && 'Voice Commands'}
              {screen === 'settings' && 'Settings & APK'}
            </h1>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span className={`h-2 w-2 rounded-full ${connectionDotClass}`} />
              <span className="font-medium text-slate-300">{connectionLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {currentMode === 'local'
                  ? 'Direct to ESP device'
                  : currentMode === 'remote' && mqttConnected
                  ? 'Connected via MQTT'
                  : currentMode === 'remote'
                  ? 'Reconnecting to broker...'
                  : 'Not connected'}
              </span>
            </div>
          </div>

          {screen === 'dashboard' && voice.alwaysListening && (
            <div className="text-xs font-medium text-emerald-400">
              Always Listening {voice.manualStop ? 'paused' : 'active'}
              {voice.requireWakeWord ? ' · Wake word on' : ''}
            </div>
          )}
        </div>

        {/* Dashboard View */}
        {screen === 'dashboard' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <FanCard
              enabled={deviceState.fanEnabled}
              speed={deviceState.fanSpeed}
              onToggle={(next) => {
                void sendCommand(next ? 'FAN_ON' : 'FAN_OFF');
                notify(next ? 'Fan ON' : 'Fan OFF', 'success');
              }}
              onSpeedPreview={(speed) => applyDeviceState({ fanSpeed: speed })}
              onSpeedCommit={(speed) => {
                applyDeviceState({ fanSpeed: speed });
                void sendCommand(`SPEED_${speed}`);
                notify(`Fan speed ${speed}%`, 'info');
              }}
            />

            <LightsCard
              light1={deviceState.light1State}
              light2={deviceState.light2State}
              onToggleLight1={(next) => {
                void sendCommand(next ? 'L1_ON' : 'L1_OFF');
                notify(next ? 'Light 1 ON' : 'Light 1 OFF', 'success');
              }}
              onToggleLight2={(next) => {
                void sendCommand(next ? 'L2_ON' : 'L2_OFF');
                notify(next ? 'Light 2 ON' : 'Light 2 OFF', 'success');
              }}
              onAllOn={() => {
                void sendCommand('FAN_ON');
                void sendCommand('L1_ON');
                void sendCommand('L2_ON');
                notify('Turning all devices ON', 'success');
              }}
              onAllOff={() => {
                void sendCommand('FAN_OFF');
                void sendCommand('L1_OFF');
                void sendCommand('L2_OFF');
                notify('Turning all devices OFF', 'info');
              }}
            />
          </div>
        )}

        {/* Voice View */}
        {screen === 'voice' && (
          <VoiceScreen
            supported={voice.supported}
            isListening={voice.isListening}
            voiceLang={voice.voiceLang}
            alwaysListening={voice.alwaysListening}
            requireWakeWord={voice.requireWakeWord}
            manualStop={voice.manualStop}
            isAwake={voice.isAwake}
            lastTranscript={voice.lastTranscript}
            lastAction={voice.lastAction}
            onToggleVoice={voice.toggleVoice}
            onToggleAlwaysListening={voice.toggleAlwaysListening}
            onToggleWakeWord={voice.toggleWakeWord}
            onChangeLang={voice.setLanguage}
          />
        )}

        {/* Settings View */}
        {screen === 'settings' && (
          <SettingsScreen
            currentMode={currentMode}
            localBase={localBase}
            wifiInfo={wifiInfo}
            savedSsid={savedSsid}
            irCodes={irCodes}
            memEnabled={memEnabled}
            wifiSafeEnabled={wifiSafeEnabled}
            mqttConfig={mqttConfig}
            userName={userName}
            onUpdateIrCodes={setIrCodes}
            onUpdateMemory={setMemEnabled}
            onUpdateWifiSafe={setWifiSafeEnabled}
            onHomeWifiConnected={(ssid) => {
              setSavedSsid(ssid);
              localStorage.setItem('espWifiSsid', ssid);
              localStorage.setItem('setupCompleted', 'true');
              setWifiSuccessSsid(ssid);
            }}
            onSaveMqttConfig={handleSaveMqttConfig}
            onMasterResetDone={handleMasterResetDone}
            onSwitchToSetup={() => {
              setScreen('setup');
              void scanForSetup();
            }}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (Thumb Zone) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800/90 bg-[#090d14]/95 backdrop-blur-md lg:hidden pb-safe"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-3 items-center">
          <button
            type="button"
            onClick={() => setScreen('dashboard')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              screen === 'dashboard' ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span className="text-[11px] font-medium tracking-tight">Control</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('voice')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              screen === 'voice' ? 'text-sky-400' : 'text-slate-400'
            }`}
          >
            <Mic className="h-5 w-5" />
            <span className="text-[11px] font-medium tracking-tight">Voice</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('settings')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              screen === 'settings' ? 'text-sky-400' : 'text-slate-400'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span className="text-[11px] font-medium tracking-tight">Settings</span>
          </button>
        </div>
      </nav>

      {/* Live Voice Listening Pill (only shown during active mic capture) */}
      {voice.isListening && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-rose-500/40 bg-slate-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md lg:bottom-8">
          <span className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
            <span className="voice-bar h-full w-1 rounded-full bg-rose-400" />
            <span
              className="voice-bar h-full w-1 rounded-full bg-rose-400"
              style={{ animationDelay: '0.18s' }}
            />
            <span
              className="voice-bar h-full w-1 rounded-full bg-rose-400"
              style={{ animationDelay: '0.36s' }}
            />
          </span>
          <span>
            {voice.requireWakeWord && !voice.isAwake
              ? 'Say "Hey Smart"...'
              : 'Listening for command...'}
          </span>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && currentMode !== 'local' && (
        <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 backdrop-blur-md lg:bottom-6">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline — local AP control only</span>
        </div>
      )}

      {/* Toast Notification */}
      {toast && !voice.isListening && (
        <div
          className={`fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-2xl border px-4 py-2.5 text-center text-xs font-medium shadow-xl backdrop-blur-md lg:bottom-8 ${
            toast.tone === 'error'
              ? 'border-rose-500/40 bg-slate-900/95 text-rose-200'
              : toast.tone === 'success'
              ? 'border-emerald-500/40 bg-slate-900/95 text-emerald-200'
              : 'border-slate-700 bg-slate-900/95 text-slate-100'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Home WiFi Connected Success Modal */}
      {wifiSuccessSsid && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl border border-emerald-500/35 bg-[#101622] p-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-50">Home WiFi Connected</h2>
            <p className="mt-2 text-sm text-slate-300">
              Your Smart Home device joined <strong>{wifiSuccessSsid}</strong>.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Switch your phone back to home WiFi and reopen the app to control appliances from anywhere.
            </p>
            <button
              type="button"
              onClick={() => setWifiSuccessSsid(null)}
              className="mt-5 min-h-[46px] w-full rounded-2xl bg-emerald-500 text-sm font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
