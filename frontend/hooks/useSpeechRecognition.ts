"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { MicrophoneStatus } from "@backend/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onresult:
    | ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEventLike) => void)
    | null;
  onerror:
    | ((
        this: SpeechRecognitionInstance,
        ev: SpeechRecognitionErrorEventLike
      ) => void)
    | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const emptySubscribe = () => () => {};

export interface StartListeningCallbacks {
  onInterim?: (transcript: string) => void;
  onFinal: (transcript: string) => void;
}

interface UseSpeechRecognitionResult {
  status: MicrophoneStatus;
  isSupported: boolean;
  interimTranscript: string;
  errorMessage: string | null;
  startListening: (callbacks: StartListeningCallbacks) => void;
  stopListening: () => void;
  clearError: () => void;
}

export function useSpeechRecognition(): UseSpeechRecognitionResult {
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const sessionIdRef = useRef(0);
  const completedRef = useRef(false);

  const isSupported = useSyncExternalStore(
    emptySubscribe,
    () => getSpeechRecognitionConstructor() !== null,
    () => true
  );

  const [status, setStatus] = useState<MicrophoneStatus>("ready");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
    setStatus((prev) => (prev === "error" ? "ready" : prev));
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        recognitionRef.current.abort();
      }
    }
  }, []);

  const startListening = useCallback((callbacks: StartListeningCallbacks) => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setStatus("unsupported");
      setErrorMessage(
        "Speech recognition is not supported in this browser. Type your question below instead."
      );
      return;
    }

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setStatus("error");
      setErrorMessage(
        "Microphone voice input requires a secure HTTPS connection or localhost."
      );
      return;
    }

    // Invalidate any prior session before aborting so stale callbacks cannot clobber state
    sessionIdRef.current += 1;
    const currentSessionId = sessionIdRef.current;

    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }

    completedRef.current = false;
    setInterimTranscript("");
    setErrorMessage(null);

    const recognition = new RecognitionCtor();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    // Explicit single-question activation only (never continuous background listening)
    recognition.continuous = false;

    let latestTranscript = "";

    recognition.onstart = () => {
      if (sessionIdRef.current !== currentSessionId) return;
      setStatus("listening");
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (sessionIdRef.current !== currentSessionId) return;

      let combined = "";
      let hasFinal = false;

      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        combined += text;
        if (result.isFinal) {
          hasFinal = true;
        }
      }

      const cleaned = combined.trim();
      latestTranscript = cleaned;
      setInterimTranscript(cleaned);
      callbacks.onInterim?.(cleaned);

      if (hasFinal && cleaned.length > 0 && !completedRef.current) {
        completedRef.current = true;
        setStatus("ready");
        try {
          recognition.stop();
        } catch {
          // Ignore if already stopped
        }
        callbacks.onFinal(cleaned);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (sessionIdRef.current !== currentSessionId) return;

      const code = event.error;
      if (code === "not-allowed" || code === "service-not-allowed") {
        setStatus("denied");
        setErrorMessage(
          "Microphone permission was denied. Allow microphone access and retry, or type your question below."
        );
        return;
      }
      if (code === "no-speech") {
        setStatus("error");
        setErrorMessage(
          "No speech was heard. Tap Ask Lukas to try again or type your question."
        );
        return;
      }
      if (code === "audio-capture") {
        setStatus("error");
        setErrorMessage(
          "No working microphone was detected. Check your microphone and try again."
        );
        return;
      }
      if (code === "network") {
        setStatus("error");
        setErrorMessage(
          "Speech recognition network error. Try again or type your question below."
        );
        return;
      }
      if (code === "aborted") {
        setStatus("ready");
        return;
      }

      setStatus("error");
      setErrorMessage(
        "Voice recognition encountered an error. Tap Ask Lukas to retry or type your question."
      );
    };

    recognition.onend = () => {
      if (sessionIdRef.current !== currentSessionId) return;

      recognitionRef.current = null;
      if (!completedRef.current && latestTranscript.length > 0) {
        completedRef.current = true;
        setStatus("ready");
        callbacks.onFinal(latestTranscript);
        return;
      }

      setStatus((prev) => (prev === "listening" ? "ready" : prev));
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      if (sessionIdRef.current === currentSessionId) {
        recognitionRef.current = null;
        setStatus("error");
        setErrorMessage("Unable to start microphone listening. Please try again.");
      }
    }
  }, []);

  return {
    status: isSupported ? status : "unsupported",
    isSupported,
    interimTranscript,
    errorMessage: isSupported
      ? errorMessage
      : "Speech recognition is not supported in this browser. Type your question below instead.",
    startListening,
    stopListening,
    clearError,
  };
}
