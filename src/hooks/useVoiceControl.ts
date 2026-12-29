import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isWakePhrase,
  looksLikeSmartCommand,
  parseVoiceCommand,
} from '../lib/voiceParser';
import { ConnectionMode, VoiceLang } from '../types/smartHome';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface UseVoiceControlOptions {
  currentMode: ConnectionMode;
  fanSpeed: number;
  onExecuteCommands: (commands: string[], newSpeed?: number) => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

function getInitialLang(): VoiceLang {
  const saved = localStorage.getItem('voiceLang');
  if (saved === 'en-US' || saved === 'bn-BD' || saved === 'hi-IN') return saved;
  const bl = (typeof navigator !== 'undefined' ? navigator.language : 'en-US').toLowerCase();
  if (bl.startsWith('bn')) return 'bn-BD';
  if (bl.startsWith('hi')) return 'hi-IN';
  return 'en-US';
}

export function useVoiceControl({
  currentMode,
  fanSpeed,
  onExecuteCommands,
  onNotify,
}: UseVoiceControlOptions) {
  const [supported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(getInitialLang);
  const [alwaysListening, setAlwaysListening] = useState(
    () => localStorage.getItem('alwaysListening') === 'true'
  );
  const [requireWakeWord, setRequireWakeWord] = useState(
    () => localStorage.getItem('requireWakeWord') === 'true'
  );
  const [manualStop, setManualStop] = useState(false);
  const [isAwake, setIsAwake] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string>('');
  const [lastAction, setLastAction] = useState<string>('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWakeHintRef = useRef<number>(0);

  // Keep latest values accessible inside recognition callbacks
  const stateRef = useRef({
    currentMode,
    fanSpeed,
    voiceLang,
    alwaysListening,
    requireWakeWord,
    manualStop,
    isAwake,
    isListening,
    onExecuteCommands,
    onNotify,
  });

  useEffect(() => {
    stateRef.current = {
      currentMode,
      fanSpeed,
      voiceLang,
      alwaysListening,
      requireWakeWord,
      manualStop,
      isAwake,
      isListening,
      onExecuteCommands,
      onNotify,
    };
  });

  const stopAlwaysListeningInternal = useCallback(() => {
    setAlwaysListening(false);
    setManualStop(false);
    localStorage.setItem('alwaysListening', 'false');
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current && stateRef.current.isListening) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
  }, []);

  const ensureRecognition = useCallback(() => {
    if (recognitionRef.current) return recognitionRef.current;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return null;

    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = stateRef.current.voiceLang;
    rec.maxAlternatives = 5;

    rec.onstart = () => setIsListening(true);

    rec.onend = () => {
      setIsListening(false);
      const s = stateRef.current;
      if (s.alwaysListening && !s.manualStop && s.currentMode !== null) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          restartTimerRef.current = null;
          const cur = stateRef.current;
          if (cur.alwaysListening && !cur.manualStop && cur.currentMode !== null && recognitionRef.current) {
            try {
              recognitionRef.current.lang = cur.voiceLang;
              recognitionRef.current.start();
            } catch {
              // Ignore concurrent start
            }
          }
        }, 500);
      }
    };

    rec.onerror = (e) => {
      setIsListening(false);
      const s = stateRef.current;
      if (e.error === 'no-speech' || e.error === 'aborted') {
        if (s.alwaysListening && !s.manualStop) return;
        if (e.error === 'no-speech') s.onNotify('No speech detected', 'error');
        return;
      }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        s.onNotify('Microphone permission denied', 'error');
        stopAlwaysListeningInternal();
        return;
      }
      if (e.error === 'network') {
        s.onNotify('Network error for voice recognition', 'error');
        return;
      }
      if (e.error === 'audio-capture') {
        s.onNotify('No microphone found', 'error');
        stopAlwaysListeningInternal();
      }
    };

    rec.onresult = (e) => {
      const result = e.results[0];
      const primary = result[0].transcript.trim();
      setLastTranscript(primary);
      const s = stateRef.current;

      if (s.requireWakeWord && !s.isAwake) {
        if (isWakePhrase(primary)) {
          setIsAwake(true);
          s.onNotify('Listening for command...', 'info');
          if (wakeTimeoutRef.current) clearTimeout(wakeTimeoutRef.current);
          wakeTimeoutRef.current = setTimeout(() => setIsAwake(false), 15000);
          return;
        }
        if (looksLikeSmartCommand(primary)) {
          const now = Date.now();
          if (now - lastWakeHintRef.current > 4000) {
            lastWakeHintRef.current = now;
            s.onNotify('Say "Hey Smart" first', 'info');
          }
        }
        return;
      }

      let matchedAction = null;
      let matchedText = primary;
      for (let i = 0; i < result.length; i++) {
        const alt = result[i].transcript.trim();
        const action = parseVoiceCommand(alt, s.fanSpeed);
        if (action) {
          matchedAction = action;
          matchedText = alt;
          break;
        }
      }

      if (matchedAction) {
        setLastTranscript(matchedText);
        setLastAction(matchedAction.summary);
        s.onExecuteCommands(matchedAction.commands, matchedAction.newSpeed);
        s.onNotify(`${matchedAction.summary} ("${matchedText}")`, 'success');
        if (s.requireWakeWord) {
          setIsAwake(false);
          if (wakeTimeoutRef.current) clearTimeout(wakeTimeoutRef.current);
        }
      } else {
        setLastAction('Unrecognized');
        s.onNotify(`Unknown: "${primary}"`, 'error');
      }
    };

    recognitionRef.current = rec;
    return rec;
  }, [stopAlwaysListeningInternal]);

  const startRecognition = useCallback(() => {
    if (!supported) {
      onNotify('Voice control not supported in this browser', 'error');
      return;
    }
    if (currentMode === null) {
      onNotify('Connect to a device first', 'error');
      return;
    }
    if (stateRef.current.isListening) return;
    const rec = ensureRecognition();
    if (!rec) return;
    rec.lang = stateRef.current.voiceLang;
    try {
      rec.start();
    } catch {
      if (stateRef.current.alwaysListening && !stateRef.current.manualStop) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          try {
            rec.start();
          } catch {
            // Retry silently on next cycle
          }
        }, 1500);
      }
    }
  }, [currentMode, ensureRecognition, onNotify, supported]);

  const toggleVoice = useCallback(() => {
    if (!supported) {
      onNotify('Voice control not supported in this browser', 'error');
      return;
    }
    if (currentMode === null) {
      onNotify('Connect to a device first', 'error');
      return;
    }

    if (alwaysListening) {
      if (manualStop) {
        setManualStop(false);
        startRecognition();
      } else {
        setManualStop(true);
        if (restartTimerRef.current) {
          clearTimeout(restartTimerRef.current);
          restartTimerRef.current = null;
        }
        if (recognitionRef.current && stateRef.current.isListening) {
          try {
            recognitionRef.current.stop();
          } catch {
            // Ignore
          }
        }
      }
      return;
    }

    if (stateRef.current.isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    } else {
      startRecognition();
    }
  }, [alwaysListening, currentMode, manualStop, onNotify, startRecognition, supported]);

  const toggleAlwaysListening = useCallback(() => {
    if (alwaysListening) {
      stopAlwaysListeningInternal();
      onNotify('Always Listening OFF', 'info');
    } else {
      if (!supported) {
        onNotify('Voice control not supported in this browser', 'error');
        return;
      }
      if (currentMode === null) {
        onNotify('Connect to a device first', 'error');
        return;
      }
      setAlwaysListening(true);
      setManualStop(false);
      localStorage.setItem('alwaysListening', 'true');
      startRecognition();
      onNotify('Always Listening ON', 'success');
    }
  }, [alwaysListening, currentMode, onNotify, startRecognition, stopAlwaysListeningInternal, supported]);

  const toggleWakeWord = useCallback(() => {
    setRequireWakeWord((prev) => {
      const next = !prev;
      localStorage.setItem('requireWakeWord', next ? 'true' : 'false');
      if (!next) {
        setIsAwake(false);
        if (wakeTimeoutRef.current) clearTimeout(wakeTimeoutRef.current);
      }
      onNotify(next ? 'Wake word "Hey Smart" ON' : 'Wake word OFF', 'info');
      return next;
    });
  }, [onNotify]);

  const setLanguage = useCallback(
    (lang: VoiceLang) => {
      setVoiceLang(lang);
      localStorage.setItem('voiceLang', lang);
      if (recognitionRef.current) recognitionRef.current.lang = lang;
      const label = lang === 'bn-BD' ? 'বাংলা (Bengali)' : lang === 'hi-IN' ? 'हिंदी (Hindi)' : 'English';
      onNotify(`Voice language: ${label}`, 'info');
    },
    [onNotify]
  );

  // Resume/pause on tab visibility changes
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        if (recognitionRef.current && stateRef.current.isListening) {
          try {
            recognitionRef.current.stop();
          } catch {
            // Ignore
          }
        }
        if (restartTimerRef.current) {
          clearTimeout(restartTimerRef.current);
          restartTimerRef.current = null;
        }
      } else if (stateRef.current.alwaysListening && !stateRef.current.manualStop && stateRef.current.currentMode !== null) {
        setTimeout(() => startRecognition(), 800);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [startRecognition]);

  // Auto-start when connected if alwaysListening was saved
  useEffect(() => {
    if (currentMode !== null && alwaysListening && !manualStop && supported) {
      const t = setTimeout(() => startRecognition(), 450);
      return () => clearTimeout(t);
    }
  }, [alwaysListening, currentMode, manualStop, startRecognition, supported]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      if (wakeTimeoutRef.current) clearTimeout(wakeTimeoutRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  return {
    supported,
    isListening,
    voiceLang,
    alwaysListening,
    requireWakeWord,
    manualStop,
    isAwake,
    lastTranscript,
    lastAction,
    toggleVoice,
    toggleAlwaysListening,
    toggleWakeWord,
    setLanguage,
    startRecognition,
  };
}
