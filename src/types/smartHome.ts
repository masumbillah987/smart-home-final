export type ConnectionMode = 'local' | 'remote' | null;

export type AppScreen = 'setup' | 'dashboard' | 'voice' | 'settings';

export type VoiceLang = 'en-US' | 'bn-BD' | 'hi-IN';

export interface DeviceState {
  fanEnabled: boolean;
  fanSpeed: number;
  light1State: boolean;
  light2State: boolean;
}

export interface IrCodes {
  ft: string;
  su: string;
  sd: string;
  l1: string;
  l2: string;
}

export interface WifiInfo {
  ssid?: string;
  ip?: string;
  connected?: boolean;
}

export interface MqttConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  statusTopic: string;
  controlTopic: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export const ESP_AP_URL = 'http://192.168.4.1';
export const ESP_MDNS_URL = 'http://smarthome.local';

export const DEFAULT_MQTT_CONFIG: MqttConfig = {
  host: 'mqtt.flespi.io',
  port: 443,
  user: 'hH6WB1C9Doci4VHJuXa1372gdPhpDbkerM4ZEwQiadM8ghAWnWyEBdmMXTUTXKZp',
  pass: '',
  statusTopic: 'devices/device-01/status',
  controlTopic: 'devices/device-01/control',
};

export const POLL_INTERVAL_MS = 1500;
export const POLL_FAILURE_LIMIT = 3;
export const LOCAL_PROBE_TIMEOUT = 2200;
export const WIFI_WAIT_TIMEOUT = 60000;

export const DEFAULT_DEVICE_STATE: DeviceState = {
  fanEnabled: false,
  fanSpeed: 50,
  light1State: false,
  light2State: false,
};

export const DEFAULT_IR_CODES: IrCodes = {
  ft: '0x00000000',
  su: '0x00000000',
  sd: '0x00000000',
  l1: '0x00000000',
  l2: '0x00000000',
};

export const IR_ITEMS: Array<{ key: keyof IrCodes; label: string }> = [
  { key: 'ft', label: 'Fan Toggle' },
  { key: 'su', label: 'Speed Up' },
  { key: 'sd', label: 'Speed Down' },
  { key: 'l1', label: 'Light 1' },
  { key: 'l2', label: 'Light 2' },
];
