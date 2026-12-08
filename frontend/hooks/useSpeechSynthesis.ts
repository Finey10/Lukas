"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { SpeechOutputStatus, VoiceOption } from "@backend/types";

interface UseSpeechSynthesisOptions {
  speechRate?: number;
  language?: string;
}

interface UseSpeechSynthesisResult {
  status: SpeechOutputStatus;
  isSpeaking: boolean;
  isPaused: boolean;
  isSupported: boolean;
  voices: VoiceOption[];
  availableLanguages: string[];
  selectedVoiceURI: string;
  speechError: string | null;
  setSelectedVoiceURI: (voiceURI: string) => void;
  speak: (text: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  clearSpeechError: () => void;
}

const emptySubscribe = () => () => {};

function sortVoices(rawVoices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return [...rawVoices].sort((a, b) => {
    const aEn = a.lang.toLowerCase().startsWith("en") ? 0 : 1;
    const bEn = b.lang.toLowerCase().startsWith("en") ? 0 : 1;
    if (aEn !== bEn) return aEn - bEn;
    if (a.default !== b.default) return a.default ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function pickDefaultVoice(
  rawVoices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (rawVoices.length === 0) return null;
  const englishVoices = rawVoices.filter((v) =>
    v.lang.toLowerCase().startsWith("en")
  );
  if (englishVoices.length === 0) return rawVoices[0];

  return (
    englishVoices.find((v) => v.localService && v.default) ??
    englishVoices.find((v) => v.default) ??
    englishVoices.find((v) => v.localService) ??
    englishVoices[0]
  );
}

export function useSpeechSynthesis(
  options?: UseSpeechSynthesisOptions
): UseSpeechSynthesisResult {
  const speechRate = options?.speechRate ?? 1.0;
  const preferredLanguage = options?.language ?? "";
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => true
  );

  const utteranceIdRef = useRef(0);
  const [status, setStatus] = useState<SpeechOutputStatus>("idle");
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [availableLanguages, setAvailableLanguages] = useState<string[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>("");
  const [speechError, setSpeechError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupported || typeof window === "undefined") {
      return;
    }

    const syncVoices = () => {
      const raw = sortVoices(window.speechSynthesis.getVoices());
      const uniqueMap = new Map<string, VoiceOption>();
      for (const v of raw) {
        if (!uniqueMap.has(v.voiceURI)) {
          uniqueMap.set(v.voiceURI, {
            voiceURI: v.voiceURI,
            name: v.name,
            lang: v.lang,
            localService: v.localService,
          });
        }
      }
      const uniqueVoices = Array.from(uniqueMap.values());
      setVoices(uniqueVoices);

      const langs = Array.from(
        new Set(uniqueVoices.map((v) => v.lang).filter(Boolean))
      );
      if (langs.length === 0 && typeof navigator !== "undefined" && navigator.language) {
        langs.push(navigator.language);
      }
      setAvailableLanguages(langs);

      setSelectedVoiceURI((prev) => {
        if (prev && raw.some((v) => v.voiceURI === prev)) {
          return prev;
        }
        return pickDefaultVoice(raw)?.voiceURI ?? "";
      });
    };

    const timerId = window.setTimeout(syncVoices, 0);
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);

    return () => {
      window.clearTimeout(timerId);
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
      utteranceIdRef.current += 1;
      window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  const clearSpeechError = useCallback(() => {
    setSpeechError(null);
  }, []);

  const stop = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    utteranceIdRef.current += 1;
    window.speechSynthesis.cancel();
    setStatus("idle");
  }, []);

  const pause = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setStatus("paused");
    }
  }, []);

  const resume = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setStatus("speaking");
    }
  }, []);

  const speak = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setStatus("unsupported");
        return;
      }

      // Prevent overlapping speech and invalidate any prior utterance callbacks
      utteranceIdRef.current += 1;
      const currentId = utteranceIdRef.current;
      window.speechSynthesis.cancel();
      setSpeechError(null);

      const utterance = new SpeechSynthesisUtterance(text);
      const rawVoices = window.speechSynthesis.getVoices();
      const langFiltered = preferredLanguage
        ? rawVoices.filter((v) =>
            v.lang.toLowerCase().startsWith(preferredLanguage.toLowerCase())
          )
        : rawVoices;
      const chosenVoice =
        (selectedVoiceURI
          ? rawVoices.find((v) => v.voiceURI === selectedVoiceURI)
          : undefined) ??
        pickDefaultVoice(langFiltered.length > 0 ? langFiltered : rawVoices);

      if (chosenVoice) {
        try {
          utterance.voice = chosenVoice;
        } catch {
          // Ignore non-native voice objects or strict WebIDL voice assignment errors
        }
        utterance.lang = chosenVoice.lang || preferredLanguage || "en-US";
      } else {
        utterance.lang = preferredLanguage || "en-US";
      }

      utterance.rate = Math.min(1.6, Math.max(0.7, speechRate));
      utterance.pitch = 1.0;

      const utteranceIdRef_local = utteranceIdRef;
      let fallbackTimer: number | null = null;

      const finishSpeaking = () => {
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        if (utteranceIdRef_local.current === currentId) {
          setStatus("idle");
        }
      };

      utterance.onstart = () => {
        if (utteranceIdRef.current === currentId) {
          setStatus("speaking");
        }
      };

      utterance.onpause = () => {
        if (utteranceIdRef.current === currentId) {
          setStatus("paused");
        }
      };

      utterance.onresume = () => {
        if (utteranceIdRef.current === currentId) {
          setStatus("speaking");
        }
      };

      utterance.onend = finishSpeaking;

      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        if (utteranceIdRef.current !== currentId) return;
        setStatus("idle");
        if (event.error !== "canceled" && event.error !== "interrupted") {
          setSpeechError("Unable to play voice output in this browser.");
        }
      };

      setStatus("speaking");
      try {
        window.speechSynthesis.speak(utterance);
        // On headless or voiceless environments where onend never fires, settle safely after a brief spoken window
        if (rawVoices.length === 0) {
          fallbackTimer = window.setTimeout(finishSpeaking, 3200);
        }
      } catch {
        if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
        if (utteranceIdRef.current === currentId) {
          setStatus("idle");
          setSpeechError("Voice synthesis failed to start.");
        }
      }
    },
    [preferredLanguage, selectedVoiceURI, speechRate]
  );

  const effectiveStatus: SpeechOutputStatus = isSupported
    ? status
    : "unsupported";

  return {
    status: effectiveStatus,
    isSpeaking: effectiveStatus === "speaking",
    isPaused: effectiveStatus === "paused",
    isSupported,
    voices,
    availableLanguages,
    selectedVoiceURI,
    speechError,
    setSelectedVoiceURI,
    speak,
    pause,
    resume,
    stop,
    clearSpeechError,
  };
}
