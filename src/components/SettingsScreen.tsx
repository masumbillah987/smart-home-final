import {
  AlertTriangle,
  Cpu,
  Globe,
  Loader2,
  Radio,
  RotateCcw,
  Save,
  Wifi,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  provisionHomeWifi,
  saveIrCodesToEsp,
  setEspMemory,
  setEspWifiSafe,
  startIrCapture,
  triggerEspMasterReset,
} from '../lib/espApi';
import {
  ConnectionMode,
  DEFAULT_MQTT_CONFIG,
  IR_ITEMS,
  IrCodes,
  MqttConfig,
  WifiInfo,
} from '../types/smartHome';
import { ApkGuideCard } from './ApkGuideCard';

interface SettingsScreenProps {
  currentMode: ConnectionMode;
  localBase: string | null;
  wifiInfo: WifiInfo;
  savedSsid: string;
  irCodes: IrCodes;
  memEnabled: boolean;
  wifiSafeEnabled: boolean;
  mqttConfig: MqttConfig;
  userName: string;
  onUpdateIrCodes: (codes: IrCodes) => void;
  onUpdateMemory: (enabled: boolean) => void;
  onUpdateWifiSafe: (enabled: boolean) => void;
  onHomeWifiConnected: (ssid: string) => void;
  onSaveMqttConfig: (config: MqttConfig) => void;
  onMasterResetDone: () => void;
  onSwitchToSetup: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export function SettingsScreen({
  currentMode,
  localBase,
  wifiInfo,
  savedSsid,
  irCodes,
  memEnabled,
  wifiSafeEnabled,
  mqttConfig,
  userName,
  onUpdateIrCodes,
  onUpdateMemory,
  onUpdateWifiSafe,
  onHomeWifiConnected,
  onSaveMqttConfig,
  onMasterResetDone,
  onSwitchToSetup,
  onNotify,
}: SettingsScreenProps) {
  const isLocal = currentMode === 'local' && Boolean(localBase);

  // Home WiFi provisioning state
  const [showWifiForm, setShowWifiForm] = useState(false);
  const [ssidInput, setSsidInput] = useState(wifiInfo.ssid || savedSsid || '');
  const [passInput, setPassInput] = useState('');
  const [wifiSubmitting, setWifiSubmitting] = useState(false);
  const [wifiStatusMsg, setWifiStatusMsg] = useState<{
    text: string;
    tone: 'info' | 'success' | 'error';
  } | null>(null);

  // IR learning state
  const [learningKey, setLearningKey] = useState<keyof IrCodes | null>(null);
  const irAbortRef = useRef<AbortController | null>(null);

  // MQTT editor state
  const [showMqttEditor, setShowMqttEditor] = useState(false);
  const [mqttDraft, setMqttDraft] = useState<MqttConfig>(mqttConfig);

  // Confirm reset modal state (no window.confirm)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    setMqttDraft(mqttConfig);
  }, [mqttConfig]);

  useEffect(() => {
    if (wifiInfo.ssid && !ssidInput) setSsidInput(wifiInfo.ssid);
  }, [wifiInfo.ssid, ssidInput]);

  useEffect(() => {
    return () => {
      irAbortRef.current?.abort();
    };
  }, []);

  const handleSaveHomeWifi = async () => {
    const ssid = ssidInput.trim();
    const pass = passInput.trim();
    if (!ssid) {
      onNotify('Enter WiFi name (SSID)', 'error');
      return;
    }
    if (pass.length > 0 && pass.length < 8) {
      onNotify('Password must be 8+ characters', 'error');
      return;
    }
    if (!localBase || !isLocal) {
      onNotify('Connect to "Smart Home" WiFi first', 'error');
      return;
    }

    setWifiSubmitting(true);
    const ok = await provisionHomeWifi(localBase, ssid, pass, (text, tone) => {
      setWifiStatusMsg({ text, tone });
    });
    setWifiSubmitting(false);

    if (ok) {
      setPassInput('');
      setShowWifiForm(false);
      onHomeWifiConnected(ssid);
    } else {
      onNotify(`Could not connect to ${ssid}`, 'error');
    }
  };

  const handleLearnIr = async (key: keyof IrCodes) => {
    if (!isLocal || !localBase) {
      onNotify('Local connection required', 'error');
      return;
    }
    if (learningKey) {
      irAbortRef.current?.abort();
      setLearningKey(null);
      return;
    }

    const ctrl = new AbortController();
    irAbortRef.current = ctrl;
    setLearningKey(key);

    try {
      const code = await startIrCapture(localBase, ctrl.signal);
      if (code) {
        onUpdateIrCodes({ ...irCodes, [key]: code });
        onNotify(`Captured: ${code}`, 'success');
      } else if (!ctrl.signal.aborted) {
        onNotify('No IR code detected (timeout)', 'error');
      }
    } catch {
      onNotify('ESP unreachable', 'error');
    } finally {
      setLearningKey(null);
      irAbortRef.current = null;
    }
  };

  const handleSaveIr = async () => {
    if (!isLocal || !localBase) {
      onNotify('Local connection required', 'error');
      return;
    }
    try {
      const ok = await saveIrCodesToEsp(localBase, irCodes);
      onNotify(ok ? 'IR codes saved' : 'Failed to save IR codes', ok ? 'success' : 'error');
    } catch {
      onNotify('ESP unreachable', 'error');
    }
  };

  const handleToggleMemory = async () => {
    if (!isLocal || !localBase) {
      onNotify('Local connection required', 'error');
      return;
    }
    try {
      const ok = await setEspMemory(localBase, !memEnabled);
      if (ok) onUpdateMemory(!memEnabled);
      else onNotify('Failed to update memory mode', 'error');
    } catch {
      onNotify('ESP unreachable', 'error');
    }
  };

  const handleToggleWifiSafe = async () => {
    if (!isLocal || !localBase) {
      onNotify('Local connection required', 'error');
      return;
    }
    try {
      const ok = await setEspWifiSafe(localBase, !wifiSafeEnabled);
      if (ok) onUpdateWifiSafe(!wifiSafeEnabled);
      else onNotify('Failed to update WiFi Auto mode', 'error');
    } catch {
      onNotify('ESP unreachable', 'error');
    }
  };

  const handleConfirmMasterReset = async () => {
    setConfirmResetOpen(false);
    if (!isLocal || !localBase) {
      onNotify('Local connection required', 'error');
      return;
    }
    try {
      await triggerEspMasterReset(localBase);
      onNotify('ESP resetting...', 'info');
      onMasterResetDone();
    } catch {
      onNotify('ESP unreachable', 'error');
    }
  };

  const handleSaveMqtt = () => {
    if (!mqttDraft.host.trim() || !mqttDraft.statusTopic.trim() || !mqttDraft.controlTopic.trim()) {
      onNotify('Host and topics are required', 'error');
      return;
    }
    onSaveMqttConfig({
      ...mqttDraft,
      host: mqttDraft.host.trim(),
      port: Number(mqttDraft.port) || 443,
      user: mqttDraft.user.trim(),
      statusTopic: mqttDraft.statusTopic.trim(),
      controlTopic: mqttDraft.controlTopic.trim(),
    });
    setShowMqttEditor(false);
    onNotify('Cloud MQTT settings updated', 'success');
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Column 1 */}
      <div className="space-y-5">
        {/* Connection Info */}
        <section className="rounded-3xl border border-slate-800/80 bg-[#101622] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-50">Connection</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Signed in as <span className="text-slate-200 font-medium">{userName || 'User'}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onSwitchToSetup}
              className="min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Re-run Setup
            </button>
          </div>

          <dl className="mt-4 divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[#0b1019] text-sm">
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-xs text-slate-400">Mode</dt>
              <dd className="font-semibold text-slate-100">
                {currentMode === 'local'
                  ? 'Local (Direct HTTP)'
                  : currentMode === 'remote'
                  ? 'Remote (Cloud MQTT)'
                  : 'Disconnected'}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-xs text-slate-400">WiFi Network</dt>
              <dd className="font-mono text-xs text-slate-200">
                {isLocal ? wifiInfo.ssid || savedSsid || '—' : savedSsid || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-xs text-slate-400">Device IP</dt>
              <dd className="font-mono text-xs text-slate-200 tabular-nums">
                {isLocal ? (wifiInfo.connected ? wifiInfo.ip || '—' : 'AP Mode (192.168.4.1)') : '—'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Remote Access / Home WiFi */}
        <section className="rounded-3xl border border-slate-800/80 bg-[#101622] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-50">Remote Access</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {savedSsid
                  ? `Configured for ${savedSsid}`
                  : 'Connect device to home WiFi for worldwide control'}
              </p>
            </div>
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                savedSsid ? 'bg-emerald-500/15 text-emerald-400' : 'bg-sky-500/15 text-sky-400'
              }`}
            >
              <Globe className="h-5 w-5" />
            </div>
          </div>

          {!isLocal ? (
            <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-200">
              Direct ESP connection required. Join the &ldquo;Smart Home&rdquo; WiFi hotspot to configure home WiFi credentials.
            </div>
          ) : !showWifiForm ? (
            <button
              type="button"
              onClick={() => {
                setShowWifiForm(true);
                setWifiStatusMsg(null);
              }}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 text-sm font-semibold text-slate-950 hover:bg-sky-400 active:scale-[0.98] cursor-pointer"
            >
              <Wifi className="h-4 w-4" />
              <span>Connect with Home WiFi</span>
            </button>
          ) : (
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="homeWifiSsid" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Home WiFi Name (SSID)
                </label>
                <input
                  id="homeWifiSsid"
                  type="text"
                  value={ssidInput}
                  onChange={(e) => setSsidInput(e.target.value)}
                  placeholder="Your home WiFi name"
                  className="min-h-[46px] w-full rounded-2xl border border-slate-700 bg-[#0b1019] px-4 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="homeWifiPass" className="mb-1.5 block text-xs font-medium text-slate-300">
                  WiFi Password
                </label>
                <input
                  id="homeWifiPass"
                  type="password"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  placeholder="Min 8 characters"
                  className="min-h-[46px] w-full rounded-2xl border border-slate-700 bg-[#0b1019] px-4 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={wifiSubmitting}
                  onClick={handleSaveHomeWifi}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  {wifiSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save &amp; Connect</span>
                </button>
                <button
                  type="button"
                  disabled={wifiSubmitting}
                  onClick={() => {
                    setShowWifiForm(false);
                    setPassInput('');
                    setWifiStatusMsg(null);
                  }}
                  className="min-h-[46px] rounded-2xl border border-slate-700 bg-transparent text-sm font-medium text-slate-300 hover:bg-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {wifiStatusMsg && (
            <div
              className={`mt-3 rounded-2xl border px-4 py-3 text-xs leading-relaxed ${
                wifiStatusMsg.tone === 'error'
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                  : wifiStatusMsg.tone === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-sky-500/35 bg-sky-500/10 text-sky-200'
              }`}
            >
              {wifiStatusMsg.text}
            </div>
          )}

          {/* Editable Cloud MQTT Broker */}
          <div className="mt-5 border-t border-slate-800/80 pt-4">
            <button
              type="button"
              onClick={() => setShowMqttEditor((v) => !v)}
              className="flex min-h-[40px] w-full items-center justify-between text-xs font-semibold text-slate-300 hover:text-slate-100 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Radio className="h-3.5 w-3.5 text-sky-400" />
                Cloud MQTT Broker ({mqttConfig.host})
              </span>
              <span className="text-sky-400">{showMqttEditor ? 'Hide' : 'Configure'}</span>
            </button>

            {showMqttEditor && (
              <div className="mt-3 space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={mqttDraft.host}
                    onChange={(e) => setMqttDraft({ ...mqttDraft, host: e.target.value })}
                    placeholder="Host"
                    className="col-span-2 min-h-[42px] rounded-xl border border-slate-700 bg-[#0b1019] px-3 font-mono text-xs text-slate-100"
                  />
                  <input
                    type="number"
                    value={mqttDraft.port}
                    onChange={(e) =>
                      setMqttDraft({ ...mqttDraft, port: Number(e.target.value) || 443 })
                    }
                    placeholder="Port"
                    className="min-h-[42px] rounded-xl border border-slate-700 bg-[#0b1019] px-3 font-mono text-xs text-slate-100"
                  />
                </div>
                <input
                  type="text"
                  value={mqttDraft.statusTopic}
                  onChange={(e) => setMqttDraft({ ...mqttDraft, statusTopic: e.target.value })}
                  placeholder="Status topic"
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-[#0b1019] px-3 font-mono text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={mqttDraft.controlTopic}
                  onChange={(e) => setMqttDraft({ ...mqttDraft, controlTopic: e.target.value })}
                  placeholder="Control topic"
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-[#0b1019] px-3 font-mono text-xs text-slate-100"
                />
                <input
                  type="password"
                  value={mqttDraft.user}
                  onChange={(e) => setMqttDraft({ ...mqttDraft, user: e.target.value })}
                  placeholder="Username / Token"
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-[#0b1019] px-3 font-mono text-xs text-slate-100"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSaveMqtt}
                    className="min-h-[42px] flex-1 rounded-xl bg-sky-500 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                  >
                    Save &amp; Reconnect
                  </button>
                  <button
                    type="button"
                    onClick={() => setMqttDraft(DEFAULT_MQTT_CONFIG)}
                    className="min-h-[42px] rounded-xl border border-slate-700 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Default
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* System Controls */}
        <section className="rounded-3xl border border-slate-800/80 bg-[#101622] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-50">System</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Firmware memory and recovery toggles
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-slate-300">
              <Cpu className="h-5 w-5" />
            </div>
          </div>

          {!isLocal && (
            <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-200">
              Local ESP connection required for system settings.
            </div>
          )}

          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              disabled={!isLocal}
              onClick={handleToggleMemory}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-800 bg-[#0b1019] px-4 text-sm font-medium text-slate-100 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Memory Save</span>
              <span className={`text-xs font-bold ${memEnabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                {memEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              disabled={!isLocal}
              onClick={handleToggleWifiSafe}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-800 bg-[#0b1019] px-4 text-sm font-medium text-slate-100 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>WiFi Auto Recovery</span>
              <span
                className={`text-xs font-bold ${wifiSafeEnabled ? 'text-emerald-400' : 'text-slate-500'}`}
              >
                {wifiSafeEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              disabled={!isLocal}
              onClick={() => setConfirmResetOpen(true)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 text-sm font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Master Reset</span>
            </button>
          </div>
        </section>
      </div>

      {/* Column 2 */}
      <div className="space-y-5">
        {/* IR Remote Codes */}
        <section className="rounded-3xl border border-slate-800/80 bg-[#101622] p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-50">IR Remote Codes</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Tap Learn, then press the physical remote button to capture its hex code
          </p>

          {!isLocal ? (
            <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-200">
              Local ESP connection required for IR learning.
            </div>
          ) : (
            <>
              <div className="mt-4 space-y-2.5">
                {IR_ITEMS.map((item) => {
                  const isLearning = learningKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center gap-2.5 rounded-2xl border border-slate-800 bg-[#0b1019] p-2.5 pl-3.5"
                    >
                      <span className="w-24 shrink-0 text-xs font-medium text-slate-300">
                        {item.label}
                      </span>
                      <input
                        type="text"
                        readOnly
                        value={irCodes[item.key] || '0x00000000'}
                        className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-center font-mono text-xs text-emerald-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleLearnIr(item.key)}
                        className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                          isLearning
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                        }`}
                      >
                        {isLearning ? 'Stop' : 'Learn'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleSaveIr}
                className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-sm font-semibold text-slate-950 hover:bg-emerald-400 active:scale-[0.98] cursor-pointer"
              >
                <Save className="h-4 w-4" />
                <span>Save All Codes</span>
              </button>
            </>
          )}
        </section>

        {/* PWA Install & Android APK Packaging */}
        <ApkGuideCard />
      </div>

      {/* Master Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-[#101622] p-6">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-50">Reset all device settings?</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              WiFi credentials, learned IR codes, and saved appliance states will be erased, and the ESP device will restart.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-700 text-sm font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMasterReset}
                className="min-h-[44px] rounded-xl bg-rose-500 text-sm font-semibold text-white hover:bg-rose-400 cursor-pointer"
              >
                Reset Device
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
