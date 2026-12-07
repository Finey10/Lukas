"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { MicrophoneStatus } from "@/types/lukas";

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

interface UseSpeechRecognitionResult {
  status: MicrophoneStatus;
  isSupported: boolean;
  interimTranscript: string;
  errorMessage: string | null;
  startListening: (onFinalTranscript: (transcript: string) => void) => void;
  stopListening: () => void;
}

export function useSpeechRecognition(): UseSpeechRecognitionResult {
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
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
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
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

  const startListening = useCallback(
    (onFinalTranscript: (transcript: string) => void) => {
      const RecognitionCtor = getSpeechRecognitionConstructor();
      if (!RecognitionCtor) {
        setStatus("unsupported");
        setErrorMessage(
          "Voice input is not supported in this browser. Use the text question box instead."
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
      recognition.continuous = false;

      let latestTranscript = "";

      recognition.onstart = () => {
        setStatus("listening");
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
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

        if (hasFinal && cleaned.length > 0 && !completedRef.current) {
          completedRef.current = true;
          setStatus("ready");
          recognition.stop();
          onFinalTranscript(cleaned);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const code = event.error;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setStatus("denied");
          setErrorMessage(
            "Microphone permission was denied. Allow microphone access or type your question below."
          );
          return;
        }
        if (code === "no-speech") {
          setStatus("ready");
          setErrorMessage(
            "No speech was heard. Tap Ask Lukas and speak clearly."
          );
          return;
        }
        if (code === "audio-capture") {
          setStatus("error");
          setErrorMessage(
            "No microphone was detected or it is busy in another app."
          );
          return;
        }
        if (code === "aborted") {
          setStatus("ready");
          return;
        }

        setStatus("error");
        setErrorMessage(
          "Voice recognition encountered an error. Please try again or type your question."
        );
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (!completedRef.current && latestTranscript.length > 0) {
          completedRef.current = true;
          setStatus("ready");
          onFinalTranscript(latestTranscript);
          return;
        }

        setStatus((prev) => (prev === "listening" ? "ready" : prev));
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        recognitionRef.current = null;
        setStatus("error");
        setErrorMessage(
          "Unable to start microphone listening. Please try again."
        );
      }
    },
    []
  );

  return {
    status: isSupported ? status : "unsupported",
    isSupported,
    interimTranscript,
    errorMessage: isSupported
      ? errorMessage
      : "Voice input is not supported in this browser. You can still type your question below.",
    startListening,
    stopListening,
  };
}
