const DIGIT_MAP: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

export interface VoiceAction {
  commands: string[];
  newSpeed?: number;
  summary: string;
}

export function normalizeVoiceText(rawText: string): string {
  return rawText
    .toLowerCase()
    .trim()
    .replace(/[০-৯०-९]/g, (ch) => DIGIT_MAP[ch] ?? ch)
    .replace(/[.,!?;:।]/g, ' ');
}

export function isWakePhrase(rawText: string): boolean {
  const text = rawText.toLowerCase();
  const wakeWords = [
    'hey smart',
    'smart home',
    'হেই স্মার্ট',
    'স্মার্ট হোম',
    'hē smārṭ',
    'smārṭ hōm',
  ];
  return wakeWords.some((w) => text.includes(w));
}

export function looksLikeSmartCommand(rawText: string): boolean {
  return /(fan|ফ্যান|পাখা|light|লাইট|বাল্ব|বাতি|speed|স্পিড|গতি|on|off|চালু|বন্ধ|অফ|অন)/i.test(
    rawText
  );
}

export function parseVoiceCommand(rawText: string, currentFanSpeed: number): VoiceAction | null {
  if (!rawText) return null;
  const clean = normalizeVoiceText(rawText);

  const offPatterns = [
    /\boff\b/i, /\bstop\b/i, /\bshut\b/i, /\bkill\b/i, /\bclose\b/i,
    /বন্ধ/, /অফ/, /স্টপ/, /নিভা/, /নিভাও/, /নিভিয়ে/, /নিভে/, /বন্দ/, /ওফ/,
    /bondho/i, /band\s*kor/i, /off\s*kor/i, /stop\s*kor/i,
    /শাট\s*ডাউন/, /শাটডাউন/,
  ];

  const onPatterns = [
    /\bon\b/i, /\bstart\b/i, /\bopen\b/i, /\bplay\b/i,
    /চালু/, /অন/, /স্টার্ট/, /জ্বালা/, /জ্বালাও/, /জ্বালিয়ে/, /জ্বাল/,
    /chalu/i, /on\s*kor/i, /start\s*kor/i, /jala/i, /jalao/i, /jaliye/i,
  ];

  const fanPatterns = [
    /\bfan\b/i, /ফ্যান/, /পাখা/, /পাখাটা/, /পাখাটি/, /ফ্যানটা/, /ফ্যানটি/,
    /ফযান/, /ফেন/, /প্যান/, /pakha/i,
  ];

  const lightPatterns = [
    /\blight\b/i, /\bbulb\b/i, /\blamp\b/i, /লাইট/, /বাল্ব/, /বাতি/,
    /লাইটটা/, /লাইটটি/, /লাইটগুলো/, /batti/i, /balti/i,
  ];

  const light1Patterns = [
    /\blight\s*1\b/i, /\blight\s*one\b/i, /\b1st\s*light\b/i, /\bfirst\s*light\b/i,
    /লাইট\s*1/, /লাইট\s*এক/, /লাইট\s*ওয়ান/, /লাইট\s*নাম্বার\s*1/, /প্রথম\s*লাইট/,
    /light\s*number\s*1/i, /light\s*no\s*1/i, /\bl1\b/i,
  ];

  const light2Patterns = [
    /\blight\s*2\b/i, /\blight\s*two\b/i, /\b2nd\s*light\b/i, /\bsecond\s*light\b/i,
    /লাইট\s*2/, /লাইট\s*দুই/, /লাইট\s*টু/, /লাইট\s*নাম্বার\s*2/, /দ্বিতীয়\s*লাইট/,
    /light\s*number\s*2/i, /light\s*no\s*2/i, /\bl2\b/i,
  ];

  const allPatterns = [
    /\ball\b/i, /\beverything\b/i, /\bboth\b/i, /সব/, /সবকিছু/, /সবগুলো/,
    /দুটো/, /দুইটাই/, /দুটোই/, /shob/i, /shob\s*kichu/i,
  ];

  const speedPatterns = [
    /\bspeed\b/i, /স্পিড/, /গতি/, /স্পীড/, /বেগ/,
    /বাড়াও/, /কমাও/, /বাড়িয়ে/, /কমিয়ে/, /জোরে/, /ধীরে/,
    /\bup\b/i, /\bdown\b/i, /increase/i, /decrease/i, /faster/i, /slower/i,
  ];

  const hasOff = offPatterns.some((p) => p.test(clean));
  const hasOn = onPatterns.some((p) => p.test(clean));
  const hasFan = fanPatterns.some((p) => p.test(clean));
  const hasLight = lightPatterns.some((p) => p.test(clean));
  const hasLight1 = light1Patterns.some((p) => p.test(clean));
  const hasLight2 = light2Patterns.some((p) => p.test(clean));
  const hasAll = allPatterns.some((p) => p.test(clean));
  const hasSpeed = speedPatterns.some((p) => p.test(clean));

  const numMatch = clean.match(/(\d{1,3})/);
  const num = numMatch ? parseInt(numMatch[1], 10) : null;

  // 1. Relative speed up/down
  if (hasSpeed || hasFan) {
    if (/(up|increase|বাড়|বাড়াও|বাড়িয়ে|জোরে|বেগ\s*বাড়|আপ|faster|চড়াও)/i.test(clean)) {
      const inc = num !== null && num >= 1 && num <= 100 ? num : 10;
      const newSpeed = Math.min(100, (currentFanSpeed || 50) + inc);
      return { commands: [`SPEED_${newSpeed}`], newSpeed, summary: `Fan speed ${newSpeed}%` };
    }
    if (/(down|decrease|কম|কমাও|কমিয়ে|ধীরে|বেগ\s*কম|ডাউন|slower|নামাও)/i.test(clean)) {
      const dec = num !== null && num >= 1 && num <= 100 ? num : 10;
      const newSpeed = Math.max(0, (currentFanSpeed || 50) - dec);
      return { commands: [`SPEED_${newSpeed}`], newSpeed, summary: `Fan speed ${newSpeed}%` };
    }
  }

  // 2. Absolute speed with keyword
  if (num !== null && num >= 0 && num <= 100 && (hasSpeed || hasFan)) {
    return { commands: [`SPEED_${num}`], newSpeed: num, summary: `Fan speed ${num}%` };
  }

  // 3. All on/off
  if (hasAll) {
    if (hasOff) return { commands: ['FAN_OFF', 'L1_OFF', 'L2_OFF'], summary: 'All devices OFF' };
    if (hasOn) return { commands: ['FAN_ON', 'L1_ON', 'L2_ON'], summary: 'All devices ON' };
  }

  // 4. Fan
  if (hasFan) {
    if (hasOff) return { commands: ['FAN_OFF'], summary: 'Fan OFF' };
    if (hasOn) return { commands: ['FAN_ON'], summary: 'Fan ON' };
  }

  // 5. Light 1
  if (hasLight1) {
    if (hasOff) return { commands: ['L1_OFF'], summary: 'Light 1 OFF' };
    if (hasOn) return { commands: ['L1_ON'], summary: 'Light 1 ON' };
  }

  // 6. Light 2
  if (hasLight2) {
    if (hasOff) return { commands: ['L2_OFF'], summary: 'Light 2 OFF' };
    if (hasOn) return { commands: ['L2_ON'], summary: 'Light 2 ON' };
  }

  // 7. Generic light
  if (hasLight && !hasLight1 && !hasLight2) {
    if (hasOff) return { commands: ['L1_OFF', 'L2_OFF'], summary: 'All lights OFF' };
    if (hasOn) return { commands: ['L1_ON', 'L2_ON'], summary: 'All lights ON' };
  }

  // 8. Pure number fallback -> speed
  if (num !== null && num >= 0 && num <= 100 && !hasLight && !hasAll) {
    return { commands: [`SPEED_${num}`], newSpeed: num, summary: `Fan speed ${num}%` };
  }

  // 9. Off/On without device -> all
  if (hasOff && !hasFan && !hasLight) {
    return { commands: ['FAN_OFF', 'L1_OFF', 'L2_OFF'], summary: 'All devices OFF' };
  }
  if (hasOn && !hasFan && !hasLight) {
    return { commands: ['FAN_ON', 'L1_ON', 'L2_ON'], summary: 'All devices ON' };
  }

  return null;
}

export const VOICE_COMMAND_GROUPS = [
  {
    title: 'Fan Control',
    items: [
      { en: 'Fan on', bn: 'ফ্যান অন / ফ্যান চালু / পাখা চালু' },
      { en: 'Fan off', bn: 'ফ্যান বন্ধ / ফ্যান অফ / পাখা বন্ধ' },
      { en: 'Speed up', bn: 'স্পিড বাড়াও / গতি বাড়াও / জোরে কর' },
      { en: 'Speed down', bn: 'স্পিড কমাও / গতি কমাও / ধীরে কর' },
      { en: 'Speed 50', bn: 'স্পিড ৫০ / গতি ৫০' },
    ],
  },
  {
    title: 'Lighting',
    items: [
      { en: 'Light 1 on / off', bn: 'লাইট ১ অন / লাইট এক বন্ধ' },
      { en: 'Light 2 on / off', bn: 'লাইট ২ অন / লাইট দুই বন্ধ' },
      { en: 'All lights on / off', bn: 'সব লাইট চালু / সব বাতি বন্ধ' },
    ],
  },
  {
    title: 'Master',
    items: [
      { en: 'All on / Everything on', bn: 'সব চালু করো' },
      { en: 'All off / Everything off', bn: 'সব বন্ধ করো / সবকিছু বন্ধ' },
    ],
  },
  {
    title: 'Wake Word (Optional)',
    items: [
      { en: 'Hey Smart', bn: 'হেই স্মার্ট' },
      { en: 'Smart Home', bn: 'স্মার্ট হোম' },
    ],
  },
];
