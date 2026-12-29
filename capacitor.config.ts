/**
 * Capacitor configuration for wrapping this web app into a native Android APK.
 *
 * Build steps:
 *   1. npm run build
 *   2. npm install @capacitor/core @capacitor/cli @capacitor/android
 *   3. npx cap add android
 *   4. npx cap sync android
 *   5. Enable android:usesCleartextTraffic="true" in AndroidManifest.xml (for http://192.168.4.1)
 *      and add <uses-permission android:name="android.permission.RECORD_AUDIO" />
 *   6. npx cap open android -> Build > Build APK(s)
 */
const config = {
  appId: 'com.smarthome.procontrol',
  appName: 'Smart Home Pro',
  webDir: 'dist',
  server: {
    // Allow HTTP local ESP8266/ESP32 requests inside Android WebView
    androidScheme: 'http',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#090d14',
  },
};

export default config;
