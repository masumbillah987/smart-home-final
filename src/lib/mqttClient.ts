import mqtt, { MqttClient } from 'mqtt';
import { DeviceState, MqttConfig } from '../types/smartHome';

export interface MqttHandlers {
  onConnect: () => void;
  onDisconnect: () => void;
  onStateMessage: (state: Partial<DeviceState>) => void;
  onError: (err: Error) => void;
}

export class SmartHomeMqttService {
  private client: MqttClient | null = null;
  private config: MqttConfig | null = null;
  private connected = false;

  connect(config: MqttConfig, handlers: MqttHandlers) {
    this.disconnect();
    this.config = config;

    const clientId = 'web_' + Math.random().toString(36).substring(2, 10);
    const url = `wss://${config.host}:${config.port}/mqtt`;

    try {
      const client = mqtt.connect(url, {
        clientId,
        username: config.user,
        password: config.pass || '',
        clean: true,
        connectTimeout: 10000,
        keepalive: 30,
        reconnectPeriod: 4000,
        protocolVersion: 4,
      });

      this.client = client;

      client.on('connect', () => {
        this.connected = true;
        client.subscribe(config.statusTopic, { qos: 0 }, () => {
          this.publish('REFRESH_STATE');
        });
        handlers.onConnect();
      });

      client.on('message', (_topic, payload) => {
        try {
          const text = payload.toString('utf8');
          if (text.startsWith('{')) {
            const parsed = JSON.parse(text) as Partial<DeviceState>;
            handlers.onStateMessage(parsed);
          }
        } catch {
          // Ignore malformed payloads
        }
      });

      client.on('offline', () => {
        this.connected = false;
        handlers.onDisconnect();
      });

      client.on('close', () => {
        this.connected = false;
        handlers.onDisconnect();
      });

      client.on('error', (err) => {
        handlers.onError(err instanceof Error ? err : new Error(String(err)));
      });
    } catch (err) {
      this.connected = false;
      handlers.onError(err instanceof Error ? err : new Error('MQTT connection failed'));
    }
  }

  publish(cmd: string): boolean {
    if (!this.client || !this.connected || !this.config) return false;
    try {
      this.client.publish(this.config.controlTopic, cmd, { qos: 1 });
      return true;
    } catch {
      return false;
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  disconnect() {
    if (this.client) {
      try {
        this.client.removeAllListeners();
        this.client.end(true);
      } catch {
        // Ignore teardown error
      }
      this.client = null;
    }
    this.connected = false;
  }
}
