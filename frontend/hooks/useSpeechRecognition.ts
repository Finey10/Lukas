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

function hasMediaRecorderSupport(): boolean {
  if (typeof window === "undefined") return false;
  return (
    typeof MediaRecorder !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

function extensionForMime(mimeType: string): string {
  if (mimeType.includes("mp4")) return "m4a";
  if (mimeType.includes("ogg")) return "ogg";
  return "webm";
}

const emptySubscribe = () => () => {};
const MAX_RECORDING_MS = 15_000;

export interface StartListeningCallbacks {
  onInterim?: (transcript: string) => void;
  onFinal: (transcript: string) => void;
}

interface UseSpeechRecognitionResult {
  status: MicrophoneStatus;
  isSupported: boolean;
  isTranscribing: boolean;
  interimTranscript: string;
  errorMessage: string | null;
  startListening: (callbacks: StartListeningCallbacks) => void;
  stopListening: () => void;
  clearError: () => void;
}

export function useSpeechRecognition(options?: {
  lang?: string;
}): UseSpeechRecognitionResult {
  const preferredLang = options?.lang?.trim() || "en-US";
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const preferAudioFallbackRef = useRef(false);
  const sessionIdRef = useRef(0);
  const completedRef = useRef(false);

  const isSupported = useSyncExternalStore(
    emptySubscribe,
    () =>
      getSpeechRecognitionConstructor() !== null || hasMediaRecorderSupport(),
    () => true
  );

  const [status, setStatus] = useState<MicrophoneStatus>("ready");
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cleanupRecorderResources = useCallback(() => {
    if (recordingTimerRef.current !== null) {
      window.clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      cleanupRecorderResources();
    };
  }, [cleanupRecorderResources]);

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
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupRecorderResources();
        setStatus("ready");
      }
    }
  }, [cleanupRecorderResources]);

  const startAudioRecording = useCallback(
    async (callbacks: StartListeningCallbacks, sessionId: number) => {
      if (!hasMediaRecorderSupport()) {
        if (sessionIdRef.current !== sessionId) return;
        setStatus("unsupported");
        setErrorMessage(
          "Voice recording is not supported in this browser. Type your question below instead."
        );
        return;
      }

      if (typeof window !== "undefined" && !window.isSecureContext) {
        if (sessionIdRef.current !== sessionId) return;
        setStatus("error");
        setErrorMessage(
          "Microphone voice input requires a secure HTTPS connection or localhost."
        );
        return;
      }

      cleanupRecorderResources();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

        if (sessionIdRef.current !== sessionId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        audioStreamRef.current = stream;
        const mimeType = pickAudioMimeType();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunks.push(event.data);
          }
        };

        recorder.onerror = () => {
          if (sessionIdRef.current !== sessionId) return;
          cleanupRecorderResources();
          setStatus("error");
          setErrorMessage(
            "Unable to record microphone audio. Please try again or type your question."
          );
        };

        recorder.onstop = async () => {
          const recordedMime = recorder.mimeType || mimeType || "audio/webm";
          cleanupRecorderResources();
          if (sessionIdRef.current !== sessionId) return;

          setStatus("ready");
          setInterimTranscript("");

          const audioBlob = new Blob(chunks, { type: recordedMime });
          if (audioBlob.size < 256) {
            setStatus("error");
            setErrorMessage(
              "No speech was recorded. Activate Talk to Lukas, speak your request, then tap Stop."
            );
            return;
          }

          setIsTranscribing(true);
          try {
            const ext = extensionForMime(recordedMime);
            const audioFile = new File([audioBlob], `question.${ext}`, {
              type: recordedMime,
            });
            const formData = new FormData();
            formData.append("audio", audioFile);

            const res = await fetch("/api/transcribe", {
              method: "POST",
              body: formData,
            });
            const data = (await res.json()) as {
              text?: string;
              error?: string;
            };

            if (sessionIdRef.current !== sessionId) return;

            if (!res.ok || !data.text) {
              setStatus("error");
              setErrorMessage(
                data.error ??
                  "Could not transcribe speech. Please try again or type your question."
              );
              return;
            }

            const cleaned = data.text.trim();
            if (!cleaned) {
              setStatus("error");
              setErrorMessage(
                "No clear speech was detected. Please try again."
              );
              return;
            }

            callbacks.onFinal(cleaned);
          } catch {
            if (sessionIdRef.current !== sessionId) return;
            setStatus("error");
            setErrorMessage(
              "Unable to reach transcription service. Please try again or type your question."
            );
          } finally {
            if (sessionIdRef.current === sessionId) {
              setIsTranscribing(false);
            }
          }
        };

        mediaRecorderRef.current = recorder;
        setStatus("listening");
        setInterimTranscript("Recording… tap Stop when finished");
        recorder.start(250);

        recordingTimerRef.current = window.setTimeout(() => {
          if (
            sessionIdRef.current === sessionId &&
            recorder.state !== "inactive"
          ) {
            recorder.stop();
          }
        }, MAX_RECORDING_MS);
      } catch (err) {
        if (sessionIdRef.current !== sessionId) return;
        cleanupRecorderResources();
        const name = (err as DOMException | undefined)?.name ?? "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setStatus("denied");
          setErrorMessage(
            "Microphone permission was denied. Allow microphone access and retry, or type your question below."
          );
          return;
        }
        if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setStatus("error");
          setErrorMessage(
            "No working microphone was detected. Connect a microphone and try again."
          );
          return;
        }
        setStatus("error");
        setErrorMessage(
          "Unable to access your microphone. Check permissions or type your question below."
        );
      }
    },
    [cleanupRecorderResources]
  );

  const startListening = useCallback(
    (callbacks: StartListeningCallbacks) => {
      const RecognitionCtor = getSpeechRecognitionConstructor();
      const canRecordAudio = hasMediaRecorderSupport();

      if (!RecognitionCtor && !canRecordAudio) {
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

      sessionIdRef.current += 1;
      const currentSessionId = sessionIdRef.current;

      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      cleanupRecorderResources();

      completedRef.current = false;
      setInterimTranscript("");
      setErrorMessage(null);

      // Use MediaRecorder + Whisper directly when Web Speech API is absent or network-blocked
      if (!RecognitionCtor || (preferAudioFallbackRef.current && canRecordAudio)) {
        void startAudioRecording(callbacks, currentSessionId);
        return;
      }

      const recognition = new RecognitionCtor();
      recognition.lang = preferredLang;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      // Explicit single-question activation only (never continuous background listening)
      recognition.continuous = false;

      let latestTranscript = "";
      let switchedToFallback = false;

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
        if (code === "network" && canRecordAudio) {
          // Seamless fallback to MediaRecorder + Groq Whisper when Web Speech service is unreachable
          switchedToFallback = true;
          preferAudioFallbackRef.current = true;
          recognitionRef.current = null;
          void startAudioRecording(callbacks, currentSessionId);
          return;
        }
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
            "No speech was heard. Activate Talk to Lukas to try again, or type your request."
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
          "Voice recognition encountered an error. Try again or use text input."
        );
      };

      recognition.onend = () => {
        if (sessionIdRef.current !== currentSessionId || switchedToFallback) {
          return;
        }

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
          if (canRecordAudio) {
            preferAudioFallbackRef.current = true;
            void startAudioRecording(callbacks, currentSessionId);
          } else {
            setStatus("error");
            setErrorMessage(
              "Unable to start microphone listening. Please try again."
            );
          }
        }
      }
    },
    [cleanupRecorderResources, preferredLang, startAudioRecording]
  );

  return {
    status: isSupported ? status : "unsupported",
    isSupported,
    isTranscribing,
    interimTranscript,
    errorMessage: isSupported
      ? errorMessage
      : "Speech recognition is not supported in this browser. Type your question below instead.",
    startListening,
    stopListening,
    clearError,
  };
}
