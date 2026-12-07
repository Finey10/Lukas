"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { SpeechOutputStatus } from "@/types/lukas";

interface UseSpeechSynthesisResult {
  status: SpeechOutputStatus;
  isSpeaking: boolean;
  isSupported: boolean;
  speak: (text: string) => void;
  stop: () => void;
}

const emptySubscribe = () => () => {};

function selectPreferredVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const englishVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith("en")
  );
  if (englishVoices.length === 0) return voices[0];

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

  const [status, setStatus] = useState<SpeechOutputStatus>("idle");

  useEffect(() => {
    if (!isSupported || typeof window === "undefined") {
      return;
    }

    // Trigger voice loading in browsers that populate getVoices asynchronously
    window.speechSynthesis.getVoices();

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  const stop = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    setStatus("idle");
  }, []);

  const speak = useCallback((rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatus("unsupported");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const preferredVoice = selectPreferredVoice(
      window.speechSynthesis.getVoices()
    );
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = "en-US";
    }
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onstart = () => setStatus("speaking");
    utterance.onend = () => setStatus("idle");
    utterance.onerror = () => setStatus("idle");

    setStatus("speaking");
    window.speechSynthesis.speak(utterance);
  }, []);

  const effectiveStatus: SpeechOutputStatus = isSupported
    ? status
    : "unsupported";

  return {
    status: effectiveStatus,
    isSpeaking: effectiveStatus === "speaking",
    isSupported,
    speak,
    stop,
  };
}
