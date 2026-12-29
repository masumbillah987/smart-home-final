import {
  DeviceState,
  ESP_AP_URL,
  ESP_MDNS_URL,
  IrCodes,
  LOCAL_PROBE_TIMEOUT,
  WIFI_WAIT_TIMEOUT,
  WifiInfo,
} from '../types/smartHome';

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function fetchWithTimeout(
  url: string,
  opts: RequestInit = {},
  timeoutMs = 2500
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal, cache: 'no-store' });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function probeLocalEsp(): Promise<{ base: string; data: Partial<DeviceState> } | null> {
  const urls = [ESP_AP_URL, ESP_MDNS_URL];
  for (const base of urls) {
    try {
      const res = await fetchWithTimeout(`${base}/api/status`, {}, LOCAL_PROBE_TIMEOUT);
      if (res.ok) {
        const data = (await res.json()) as Partial<DeviceState>;
        if (typeof data.fanEnabled !== 'undefined') {
          return { base, data };
        }
      }
    } catch {
      // Ignore unreachable candidate
    }
  }
  return null;
}

export async function fetchLocalStatus(localBase: string): Promise<Partial<DeviceState> | null> {
  try {
    const res = await fetchWithTimeout(`${localBase}/api/status`, {}, 2500);
    if (res.ok) {
      return (await res.json()) as Partial<DeviceState>;
    }
  } catch {
    return null;
  }
  return null;
}

export async function sendLocalEspCommand(
  localBase: string,
  cmd: string
): Promise<Partial<DeviceState> | null> {
  let path: string | null = null;
  if (cmd.startsWith('SPEED_')) {
    path = `/api/speed?value=${encodeURIComponent(cmd.substring(6))}`;
  } else {
    const map: Record<string, string> = {
      FAN_ON: '/api/on',
      FAN_OFF: '/api/off',
      L1_ON: '/api/l1on',
      L1_OFF: '/api/l1off',
      L2_ON: '/api/l2on',
      L2_OFF: '/api/l2off',
    };
    path = map[cmd] ?? null;
  }
  if (!path) return null;

  const res = await fetchWithTimeout(`${localBase}${path}`, {}, 2500);
  if (res.ok) {
    return (await res.json()) as Partial<DeviceState>;
  }
  return null;
}

export async function fetchEspSettings(localBase: string): Promise<{
  wifi?: WifiInfo;
  irCodes?: IrCodes;
  memEnabled?: boolean;
  wifiSafeEnabled?: boolean;
}> {
  const result: {
    wifi?: WifiInfo;
    irCodes?: IrCodes;
    memEnabled?: boolean;
    wifiSafeEnabled?: boolean;
  } = {};

  const [wifiRes, irRes, memRes, wsRes] = await Promise.allSettled([
    fetchWithTimeout(`${localBase}/api/wifi_info`, {}, 2000),
    fetchWithTimeout(`${localBase}/api/ir_codes`, {}, 2000),
    fetchWithTimeout(`${localBase}/api/memorystatus`, {}, 2000),
    fetchWithTimeout(`${localBase}/api/wifisafestatus`, {}, 2000),
  ]);

  if (wifiRes.status === 'fulfilled' && wifiRes.value.ok) {
    result.wifi = (await wifiRes.value.json()) as WifiInfo;
  }
  if (irRes.status === 'fulfilled' && irRes.value.ok) {
    result.irCodes = (await irRes.value.json()) as IrCodes;
  }
  if (memRes.status === 'fulfilled' && memRes.value.ok) {
    const d = (await memRes.value.json()) as { enabled?: boolean };
    result.memEnabled = Boolean(d.enabled);
  }
  if (wsRes.status === 'fulfilled' && wsRes.value.ok) {
    const d = (await wsRes.value.json()) as { enabled?: boolean };
    result.wifiSafeEnabled = Boolean(d.enabled);
  }
  return result;
}

export async function startIrCapture(
  localBase: string,
  signal: AbortSignal
): Promise<string | null> {
  await fetchWithTimeout(`${localBase}/api/ir_learn_start`, {}, 2000);
  let capturedCode: string | null = null;

  try {
    for (let i = 0; i < 100; i++) {
      if (signal.aborted) break;
      await sleep(300);
      try {
        const res = await fetchWithTimeout(`${localBase}/api/get_live_ir`, {}, 2000);
        if (res.ok) {
          const data = (await res.json()) as { captured?: boolean; code?: string };
          if (data.captured && data.code && data.code !== '0x0') {
            capturedCode = data.code;
            break;
          }
        }
      } catch {
        // Keep polling until timeout
      }
    }
  } finally {
    try {
      await fetchWithTimeout(`${localBase}/api/ir_learn_stop`, {}, 2000);
    } catch {
      // Ignore cleanup failure
    }
  }

  return capturedCode;
}

export async function saveIrCodesToEsp(localBase: string, codes: IrCodes): Promise<boolean> {
  const qs = new URLSearchParams({
    ft: codes.ft,
    su: codes.su,
    sd: codes.sd,
    l1: codes.l1,
    l2: codes.l2,
  });
  const res = await fetchWithTimeout(`${localBase}/api/save_remote?${qs.toString()}`, {}, 3000);
  return res.ok;
}

export async function setEspMemory(localBase: string, enable: boolean): Promise<boolean> {
  const ep = enable ? '/api/memoryon' : '/api/memoryoff';
  const res = await fetchWithTimeout(`${localBase}${ep}`, {}, 2500);
  return res.ok;
}

export async function setEspWifiSafe(localBase: string, enable: boolean): Promise<boolean> {
  const ep = enable ? '/api/wifisafeon' : '/api/wifisafeoff';
  const res = await fetchWithTimeout(`${localBase}${ep}`, {}, 2500);
  return res.ok;
}

export async function triggerEspMasterReset(localBase: string): Promise<boolean> {
  const res = await fetchWithTimeout(`${localBase}/api/masterreset`, {}, 3000);
  return res.ok;
}

export async function provisionHomeWifi(
  localBase: string,
  ssid: string,
  pass: string,
  onProgress: (msg: string, tone: 'info' | 'success' | 'error') => void
): Promise<boolean> {
  onProgress('Sending WiFi credentials to ESP...', 'info');

  const attempts = [
    {
      ct: 'application/x-www-form-urlencoded',
      body: `ssid=${encodeURIComponent(ssid)}&pass=${encodeURIComponent(pass)}`,
    },
    {
      ct: 'application/json',
      body: JSON.stringify({ ssid, pass }),
    },
    {
      ct: 'application/x-www-form-urlencoded',
      body: `ssid=${encodeURIComponent(ssid)}&password=${encodeURIComponent(pass)}`,
    },
    {
      ct: 'application/x-www-form-urlencoded',
      body: `ssid=${encodeURIComponent(ssid)}&pwd=${encodeURIComponent(pass)}`,
    },
  ];

  let sent = false;
  for (const a of attempts) {
    try {
      const res = await fetchWithTimeout(
        `${localBase}/api/save_wifi`,
        {
          method: 'POST',
          headers: { 'Content-Type': a.ct },
          body: a.body,
        },
        6000
      );
      if (res.ok) {
        sent = true;
        break;
      }
    } catch {
      // Try next payload format in case firmware expects a different key
    }
  }

  if (!sent) {
    onProgress('Failed to send WiFi config. Make sure ESP is reachable.', 'error');
    return false;
  }

  onProgress(`ESP connecting to ${ssid}... Please wait (up to 60s)`, 'info');

  const start = Date.now();
  let lastMsgSec = 0;

  while (Date.now() - start < WIFI_WAIT_TIMEOUT) {
    await sleep(1000);
    const urls = [`${localBase}/api/wifi_info`];
    if (localBase !== ESP_MDNS_URL) {
      urls.push(`${ESP_MDNS_URL}/api/wifi_info`);
    }

    for (const url of urls) {
      try {
        const res = await fetchWithTimeout(url, {}, 2500);
        if (res.ok) {
          const data = (await res.json()) as WifiInfo;
          if (data.connected) {
            onProgress('Connected to home WiFi.', 'success');
            return true;
          }
        }
      } catch {
        // ESP may be rebooting
      }
    }

    const elapsed = Math.round((Date.now() - start) / 1000);
    if (elapsed - lastMsgSec >= 10) {
      lastMsgSec = elapsed;
      onProgress(`Still waiting for connection... (${elapsed}s)`, 'info');
    }
  }

  onProgress(
    'ESP could not confirm connection. Check SSID/password, or switch phone to home WiFi and reopen the app.',
    'error'
  );
  return false;
}
