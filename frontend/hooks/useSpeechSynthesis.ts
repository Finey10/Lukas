"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { SpeechOutputStatus, VoiceOption } from "@backend/types";

interface UseSpeechSynthesisResult {
  status: SpeechOutputStatus;
  isSpeaking: boolean;
  isSupported: boolean;
  voices: VoiceOption[];
  selectedVoiceURI: string;
  speechError: string | null;
  setSelectedVoiceURI: (voiceURI: string) => void;
  speak: (text: string) => void;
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

export function useSpeechSynthesis(): UseSpeechSynthesisResult {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => true
  );

  const utteranceIdRef = useRef(0);
  const [status, setStatus] = useState<SpeechOutputStatus>("idle");
  const [voices, setVoices] = useState<VoiceOption[]>([]);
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
      setVoices(Array.from(uniqueMap.values()));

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
      const chosenVoice =
        (selectedVoiceURI
          ? rawVoices.find((v) => v.voiceURI === selectedVoiceURI)
          : undefined) ?? pickDefaultVoice(rawVoices);

      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      } else {
        utterance.lang = "en-US";
      }

      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        if (utteranceIdRef.current === currentId) {
          setStatus("speaking");
        }
      };

      utterance.onend = () => {
        if (utteranceIdRef.current === currentId) {
          setStatus("idle");
        }
      };

      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        if (utteranceIdRef.current !== currentId) return;
        setStatus("idle");
        if (event.error !== "canceled" && event.error !== "interrupted") {
          setSpeechError("Unable to play voice output in this browser.");
        }
      };

      setStatus("speaking");
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        if (utteranceIdRef.current === currentId) {
          setStatus("idle");
          setSpeechError("Voice synthesis failed to start.");
        }
      }
    },
    [selectedVoiceURI]
  );

  const effectiveStatus: SpeechOutputStatus = isSupported
    ? status
    : "unsupported";

  return {
    status: effectiveStatus,
    isSpeaking: effectiveStatus === "speaking",
    isSupported,
    voices,
    selectedVoiceURI,
    speechError,
    setSelectedVoiceURI,
    speak,
    stop,
    clearSpeechError,
  };
}
