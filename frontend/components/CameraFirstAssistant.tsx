"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ScreenReaderAnnouncer } from "@frontend/components/ScreenReaderAnnouncer";
import { useCamera } from "@frontend/hooks/useCamera";
import { useSpeechRecognition } from "@frontend/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@frontend/hooks/useSpeechSynthesis";
import { useYoloDetector } from "@frontend/hooks/useYoloDetector";
import { postAnalyze } from "@frontend/lib/analyzeRequest";
import {
  playErrorTone,
  playProcessingStartTone,
  playProcessingSuccessTone,
  triggerHapticFeedback,
} from "@frontend/lib/audioFeedback";
import type {
  AnalysisIntent,
  AnnouncementMessage,
  CampusAskResponse,
  DetectedObject,
  LukasMode,
  LukasResponseItem,
} from "@backend/types";

type CameraFirstState =
  | "CAMERA_READY"
  | "IMAGE_CAPTURED"
  | "ANALYZING"
  | "SPEAKING"
  | "PAUSED"
  | "RESULT_READY"
  | "LISTENING"
  | "ERROR";

interface CameraFirstPrefs {
  autoSpeak: boolean;
  autoListenAfterSpeech: boolean;
  screenReaderSafe: boolean;
  speechRate: number;
  theme: "dark" | "light";
}

const PREFS_KEY = "lukas_camera_first_prefs_v1";
const REQUEST_TIMEOUT_MS = 30_000;

const DEFAULT_PREFS: CameraFirstPrefs = {
  autoSpeak: true,
  autoListenAfterSpeech: true,
  screenReaderSafe: false,
  speechRate: 1.0,
  theme: "dark",
};

const CAMPUS_MODE_ON_PATTERN = /\bcampus\s+mode\s+on\b/i;
const CAMPUS_MODE_OFF_PATTERN = /\b(?:campus\s+mode\s+off|camera\s+mode)\b/i;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed to encode image."));
    };
    reader.onerror = () => reject(new Error("Failed to read image."));
    reader.readAsDataURL(blob);
  });
}

function buildSpokenText(item: LukasResponseItem): string {
  if (item.caution && !item.description.includes(item.caution)) {
    return `${item.description} Note: ${item.caution}`;
  }
  return item.description;
}

export function CameraFirstAssistant() {
  const [prefs, setPrefs] = useState<CameraFirstPrefs>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  // Automatic rear camera initialization on mount
  const {
    videoRef: cameraVideoRef,
    status: cameraStatus,
    errorMessage: cameraErrorMessage,
    capturedImage,
    isCapturing,
    startCamera,
    stopCamera,
    attachStream,
    captureImage,
    retakeImage,
  } = useCamera({ autoStart: true });
  const speechInput = useSpeechRecognition();
  const speechOutput = useSpeechSynthesis({ speechRate: prefs.speechRate });
  const yolo = useYoloDetector();

  const [uiState, setUiState] = useState<CameraFirstState>("CAMERA_READY");
  const [responseItem, setResponseItem] = useState<LukasResponseItem | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusPrompt, setStatusPrompt] = useState<string>(
    "Checking camera access."
  );

  const [showTextQuestion, setShowTextQuestion] = useState(false);
  const [questionDraft, setQuestionDraft] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [campusMode, setCampusMode] = useState(false);

  const [politeAnnouncement, setPoliteAnnouncement] =
    useState<AnnouncementMessage | null>(null);
  const [assertiveAnnouncement, setAssertiveAnnouncement] =
    useState<AnnouncementMessage | null>(null);

  const announcementIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isInFlightRef = useRef(false);
  const cachedImageDataUrlRef = useRef<string | null>(null);
  const cachedDetectionsRef = useRef<{
    yoloUsed: boolean;
    detections: DetectedObject[];
  } | null>(null);
  const lastFailedActionRef = useRef<"camera" | "detect" | "followup">("camera");
  const lastQuestionRef = useRef<string>("");
  const wasSpeakingRef = useRef(false);
  const autoListenItemIdRef = useRef<string | null>(null);
  const singleTouchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const twoFingerSwipeRef = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const lastMultiTouchAtRef = useRef<number>(0);
  const tapCountRef = useRef<number>(0);
  const tapCommitTimerRef = useRef<number | null>(null);
  const lastStoppedAtRef = useRef<number>(0);
  const lastTouchHandledRef = useRef<number>(0);
  const listenStartTimerRef = useRef<number | null>(null);
  const primaryButtonRef = useRef<HTMLButtonElement | null>(null);

  const announce = useCallback(
    (text: string, priority: "polite" | "assertive" = "polite") => {
      announcementIdRef.current += 1;
      const msg: AnnouncementMessage = {
        id: announcementIdRef.current,
        text,
        priority,
      };
      if (priority === "assertive") {
        setAssertiveAnnouncement(msg);
      } else {
        setPoliteAnnouncement(msg);
      }
    },
    []
  );

  // Load saved preferences
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(PREFS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<CameraFirstPrefs>;
          setPrefs({
            autoSpeak: parsed.autoSpeak ?? true,
            autoListenAfterSpeech: parsed.autoListenAfterSpeech ?? true,
            screenReaderSafe: parsed.screenReaderSafe ?? false,
            speechRate:
              typeof parsed.speechRate === "number" ? parsed.speechRate : 1.0,
            theme: parsed.theme === "light" ? "light" : "dark",
          });
        }
      } catch {
        // Ignore storage read failures
      } finally {
        setPrefsLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", prefs.theme);
    if (prefsLoaded) {
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      } catch {
        // Ignore storage write failures
      }
    }
  }, [prefs, prefsLoaded]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (listenStartTimerRef.current !== null) {
        window.clearTimeout(listenStartTimerRef.current);
      }
      if (tapCommitTimerRef.current !== null) {
        window.clearTimeout(tapCommitTimerRef.current);
      }
    };
  }, []);

  // Re-attach camera video stream when CAMERA_READY renders <video>
  useEffect(() => {
    if (uiState === "CAMERA_READY" && cameraStatus === "ready") {
      attachStream();
    }
  }, [attachStream, cameraStatus, uiState]);

  // Synchronize camera initialization & permission outcomes with UI state
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (uiState !== "CAMERA_READY" && uiState !== "ERROR") return;

      if (cameraStatus === "ready" && !capturedImage) {
        setErrorMsg(null);
        setUiState("CAMERA_READY");
        setStatusPrompt(
          cachedImageDataUrlRef.current === null
            ? "Camera is ready. Capture when you're ready."
            : "Capture image. Double-tap to take a photograph."
        );
        announce("Camera is ready. Double-tap Capture Image to take a photograph.", "polite");
      } else if (
        cameraStatus === "denied" ||
        cameraStatus === "unavailable" ||
        cameraStatus === "error"
      ) {
        lastFailedActionRef.current = "camera";
        const msg =
          cameraErrorMessage ??
          "Camera could not start. Check browser permissions and try again.";
        setErrorMsg(msg);
        setStatusPrompt(msg);
        setUiState("ERROR");
        announce(msg, "assertive");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    announce,
    cameraErrorMessage,
    cameraStatus,
    capturedImage,
    uiState,
  ]);

  // Speak short guidance unless Screen Reader Safe mode suppresses extra TTS
  const speakCue = useCallback(
    (text: string) => {
      if (prefs.autoSpeak && !prefs.screenReaderSafe && speechOutput.isSupported) {
        speechOutput.speak(text);
      }
    },
    [prefs.autoSpeak, prefs.screenReaderSafe, speechOutput]
  );

  const speakAnalysisAndTransition = useCallback(
    (item: LukasResponseItem) => {
      const spoken = buildSpokenText(item);
      setResponseItem(item);

      if (
        prefs.autoSpeak &&
        !prefs.screenReaderSafe &&
        speechOutput.isSupported
      ) {
        wasSpeakingRef.current = true;
        setUiState("SPEAKING");
        setStatusPrompt(spoken);
        announce(spoken, "polite");
        speechOutput.speak(spoken);
      } else {
        setUiState("RESULT_READY");
        const followPrompt = `${spoken} Would you like to capture another image or ask me a question?`;
        setStatusPrompt(spoken);
        announce(followPrompt, "assertive");
      }
    },
    [announce, prefs.autoSpeak, prefs.screenReaderSafe, speechOutput]
  );

  const handleCaptureImage = useCallback(async () => {
    if (cameraStatus !== "ready" || isCapturing) return;
    triggerHapticFeedback(true, 35);
    speechOutput.stop();

    const captured = await captureImage();
    if (!captured) {
      lastFailedActionRef.current = "camera";
      const msg = "Could not capture a photograph. Please try again.";
      setErrorMsg(msg);
      setUiState("ERROR");
      playErrorTone(true);
      announce(msg, "assertive");
      speakCue(msg);
      return;
    }

    // Release live camera stream while displaying the frozen frame
    stopCamera();
    cachedImageDataUrlRef.current = null;
    cachedDetectionsRef.current = null;
    setResponseItem(null);
    setErrorMsg(null);

    const readyPrompt =
      "Image captured. Tap anywhere to detect objects.";
    setStatusPrompt(readyPrompt);
    setUiState("IMAGE_CAPTURED");
    playProcessingSuccessTone(true);
    announce(readyPrompt, "assertive");
    speakCue(readyPrompt);
    window.setTimeout(() => primaryButtonRef.current?.focus(), 60);
  }, [announce, cameraStatus, captureImage, isCapturing, speakCue, speechOutput, stopCamera]);

  const runVisionAnalysis = useCallback(
    async (mode: LukasMode, questionText?: string) => {
      const captured = capturedImage;
      if (!captured || isInFlightRef.current) return;

      isInFlightRef.current = true;
      lastFailedActionRef.current = mode === "ask" ? "followup" : "detect";
      if (questionText) lastQuestionRef.current = questionText;

      speechOutput.stop();
      setErrorMsg(null);
      setUiState("ANALYZING");

      const waitPrompt =
        mode === "ask"
          ? "Checking the image for your answer. Please wait."
          : "Analyzing your image. Please wait.";
      setStatusPrompt(waitPrompt);
      playProcessingStartTone(true);
      announce(waitPrompt, "polite");
      speakCue(waitPrompt);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, REQUEST_TIMEOUT_MS);

      try {
        // Encode image & run YOLO once per captured frame, then reuse for follow-ups
        if (!cachedImageDataUrlRef.current) {
          cachedImageDataUrlRef.current = await blobToDataUrl(captured.blob);
        }
        if (!cachedDetectionsRef.current) {
          cachedDetectionsRef.current = await yolo.detectFromBlob(captured.blob);
        }

        const intent: AnalysisIntent =
          mode === "ask" ? "ASK_LUKAS" : "SCAN_SURROUNDINGS";

        const result = await postAnalyze(
          {
            image: cachedImageDataUrlRef.current,
            intent,
            question: mode === "ask" ? questionText : undefined,
            yoloUsed: cachedDetectionsRef.current.yoloUsed,
            detections: cachedDetectionsRef.current.detections,
          },
          controller.signal,
          (retryInMs) => {
            const seconds = Math.max(1, Math.ceil(retryInMs / 1000));
            const waitPromptText = `Lukas is busy right now. Trying again in ${seconds} second${
              seconds === 1 ? "" : "s"
            }.`;
            setStatusPrompt(waitPromptText);
            announce(waitPromptText, "polite");
          }
        );

        const payload = result.payload;

        if (!result.ok || !payload || "error" in payload) {
          const msg =
            payload && "error" in payload
              ? payload.error
              : "Unable to analyze the image right now. Please try again.";
          setErrorMsg(msg);
          setStatusPrompt(msg);
          setUiState("ERROR");
          playErrorTone(true);
          announce(msg, "assertive");
          speakCue(msg);
          return;
        }

        const item: LukasResponseItem = {
          id: `scan-${Date.now()}`,
          mode,
          description: payload.answer || payload.summary,
          summary: payload.summary,
          objects: payload.objects,
          detectedText: payload.detectedText,
          caution: payload.caution,
          question: questionText,
          timestamp: new Date().toISOString(),
        };

        playProcessingSuccessTone(true);
        triggerHapticFeedback(true, [25, 40, 25]);
        speakAnalysisAndTransition(item);
      } catch (err) {
        if ((err as Error)?.name === "AbortError" && !timedOut) return;
        const msg = timedOut
          ? "Analysis timed out. Please check your connection and try again."
          : "Network error while analyzing your image. Please try again.";
        setErrorMsg(msg);
        setStatusPrompt(msg);
        setUiState("ERROR");
        playErrorTone(true);
        announce(msg, "assertive");
        speakCue(msg);
      } finally {
        window.clearTimeout(timeoutId);
        isInFlightRef.current = false;
      }
    },
    [
      announce,
      capturedImage,
      speakAnalysisAndTransition,
      speakCue,
      speechOutput,
      yolo,
    ]
  );

  const runCampusQuestion = useCallback(
    async (query: string) => {
      if (isInFlightRef.current) return;
      isInFlightRef.current = true;
      lastFailedActionRef.current = "followup";
      lastQuestionRef.current = query;

      speechOutput.stop();
      setErrorMsg(null);
      setUiState("ANALYZING");
      setStatusPrompt("Checking the campus directory. Please wait.");
      playProcessingStartTone(true);
      announce("Checking the campus directory. Please wait.", "polite");

      try {
        const res = await fetch("/api/campus/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: query }),
        });
        const data = (await res.json()) as CampusAskResponse & {
          error?: string;
        };

        if (!res.ok || data.error) {
          const msg = data.error ?? "Unable to search campus information.";
          setErrorMsg(msg);
          setUiState("ERROR");
          playErrorTone(true);
          announce(msg, "assertive");
          speakCue(msg);
          return;
        }

        const item: LukasResponseItem = {
          id: `campus-${Date.now()}`,
          mode: "ask",
          description: data.answer,
          question: query,
          caution: data.verified
            ? null
            : data.found
            ? "Unverified campus record"
            : null,
          timestamp: new Date().toISOString(),
        };
        playProcessingSuccessTone(true);
        speakAnalysisAndTransition(item);
      } catch {
        const msg = "Network error while checking the campus directory.";
        setErrorMsg(msg);
        setUiState("ERROR");
        playErrorTone(true);
        announce(msg, "assertive");
        speakCue(msg);
      } finally {
        isInFlightRef.current = false;
      }
    },
    [announce, speakAnalysisAndTransition, speakCue, speechOutput]
  );

  const clearTapSequence = useCallback(() => {
    tapCountRef.current = 0;
    if (tapCommitTimerRef.current !== null) {
      window.clearTimeout(tapCommitTimerRef.current);
      tapCommitTimerRef.current = null;
    }
  }, []);

  const handlePauseSpeaking = useCallback(() => {
    wasSpeakingRef.current = false;
    if (listenStartTimerRef.current !== null) {
      window.clearTimeout(listenStartTimerRef.current);
      listenStartTimerRef.current = null;
    }
    lastStoppedAtRef.current = Date.now();
    speechOutput.pause();
    triggerHapticFeedback(true, 20);
    const prompt =
      "Speech paused. Double-tap to continue, triple-tap for follow-up questions, or swipe up with two fingers for a new photo.";
    setUiState("PAUSED");
    setStatusPrompt(prompt);
    announce(prompt, "polite");
  }, [announce, speechOutput]);

  const handleContinueSpeaking = useCallback(() => {
    if (!responseItem) return;
    if (!speechOutput.isSupported) return;
    if (listenStartTimerRef.current !== null) {
      window.clearTimeout(listenStartTimerRef.current);
      listenStartTimerRef.current = null;
    }
    triggerHapticFeedback(true, 20);
    wasSpeakingRef.current = true;
    setUiState("SPEAKING");
    const spoken = buildSpokenText(responseItem);
    setStatusPrompt(spoken);
    speechOutput.resume();
  }, [responseItem, speechOutput]);

  const handleStopSpeaking = useCallback(() => {
    wasSpeakingRef.current = false;
    if (listenStartTimerRef.current !== null) {
      window.clearTimeout(listenStartTimerRef.current);
      listenStartTimerRef.current = null;
    }
    lastStoppedAtRef.current = Date.now();
    speechOutput.stop();
    triggerHapticFeedback(true, 20);
    const prompt =
      "Speech stopped. Tap anywhere to speak again, or swipe up with two fingers for a new photo.";
    setUiState("RESULT_READY");
    setStatusPrompt(prompt);
    announce(prompt, "polite");
    window.setTimeout(() => primaryButtonRef.current?.focus(), 60);
  }, [announce, speechOutput]);

  const handleSpeakAgain = useCallback(() => {
    if (!responseItem) return;
    if (!speechOutput.isSupported) return;
    if (listenStartTimerRef.current !== null) {
      window.clearTimeout(listenStartTimerRef.current);
      listenStartTimerRef.current = null;
    }
    const spoken = buildSpokenText(responseItem);
    triggerHapticFeedback(true, 20);
    wasSpeakingRef.current = true;
    autoListenItemIdRef.current = null;
    setUiState("SPEAKING");
    setStatusPrompt(spoken);
    announce(spoken, "polite");
    speechOutput.speak(spoken);
  }, [announce, responseItem, speechOutput]);

  const handleCaptureAgain = useCallback(async () => {
    wasSpeakingRef.current = false;
    autoListenItemIdRef.current = null;
    clearTapSequence();
    if (listenStartTimerRef.current !== null) {
      window.clearTimeout(listenStartTimerRef.current);
      listenStartTimerRef.current = null;
    }
    abortControllerRef.current?.abort();
    isInFlightRef.current = false;
    speechOutput.stop();
    speechInput.stopListening();
    triggerHapticFeedback(true, 30);

    cachedImageDataUrlRef.current = null;
    cachedDetectionsRef.current = null;
    setResponseItem(null);
    setErrorMsg(null);
    setQuestionDraft("");
    setShowTextQuestion(false);
    setCampusMode(false);
    setUiState("CAMERA_READY");
    setStatusPrompt("Camera is ready. Capture when you're ready.");

    await retakeImage();
    announce("Camera is ready. Capture when you're ready.", "polite");
    speakCue("Camera is ready. Capture when you're ready.");
    window.setTimeout(() => primaryButtonRef.current?.focus(), 60);
  }, [
    announce,
    clearTapSequence,
    retakeImage,
    speakCue,
    speechInput,
    speechOutput,
  ]);

  const handleSpokenOrTypedFollowUp = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;
      const lower = cleaned.toLowerCase();

      if (lower.includes("stop speaking") || lower === "stop") {
        handleStopSpeaking();
        return;
      }

      if (
        lower.includes("capture again") ||
        lower.includes("take another") ||
        lower.includes("scan again")
      ) {
        await handleCaptureAgain();
        return;
      }

      if (CAMPUS_MODE_ON_PATTERN.test(cleaned)) {
        setCampusMode(true);
        const promptItem: LukasResponseItem = {
          id: `campus-mode-${Date.now()}`,
          mode: "ask",
          description: "Where would you like to go?",
          timestamp: new Date().toISOString(),
        };
        speakAnalysisAndTransition(promptItem);
        return;
      }

      if (CAMPUS_MODE_OFF_PATTERN.test(cleaned)) {
        setCampusMode(false);
        const promptItem: LukasResponseItem = {
          id: `camera-mode-${Date.now()}`,
          mode: "ask",
          description: "Campus mode off. Focusing on the camera.",
          timestamp: new Date().toISOString(),
        };
        speakAnalysisAndTransition(promptItem);
        return;
      }

      if (campusMode) {
        await runCampusQuestion(cleaned);
        return;
      }

      if (capturedImage) {
        await runVisionAnalysis("ask", cleaned);
      } else {
        const promptItem: LukasResponseItem = {
          id: `need-photo-${Date.now()}`,
          mode: "ask",
          description:
            "Please capture a photo first, or say campus mode on for campus directions.",
          timestamp: new Date().toISOString(),
        };
        speakAnalysisAndTransition(promptItem);
      }
    },
    [
      campusMode,
      capturedImage,
      handleCaptureAgain,
      handleStopSpeaking,
      runCampusQuestion,
      runVisionAnalysis,
      speakAnalysisAndTransition,
    ]
  );

  const startSpeechRecognitionSession = speechInput.startListening;
  const stopSpeechRecognitionSession = speechInput.stopListening;
  const clearSpeechRecognitionError = speechInput.clearError;
  const stopSpeechSynthesis = speechOutput.stop;

  const handleStartFollowUpVoice = useCallback(
    (delayMs = 0) => {
      if (listenStartTimerRef.current !== null) {
        window.clearTimeout(listenStartTimerRef.current);
        listenStartTimerRef.current = null;
      }

      if (uiState === "LISTENING") {
        stopSpeechRecognitionSession();
        setUiState("RESULT_READY");
        announce("Stopped listening.", "polite");
        return;
      }

      if (!speechInput.isSupported) {
        setShowTextQuestion(true);
        const msg =
          "Microphone speech recognition is unavailable. Type your question below.";
        announce(msg, "assertive");
        speakCue(msg);
        return;
      }

      stopSpeechSynthesis();
      clearSpeechRecognitionError();
      setErrorMsg(null);
      setUiState("LISTENING");
      setStatusPrompt("Listening. Ask your question, or say Capture Again.");
      triggerHapticFeedback(true, 30);
      playProcessingStartTone(true);
      announce("Listening for your question.", "polite");

      const beginListening = () => {
        listenStartTimerRef.current = null;
        startSpeechRecognitionSession({
          onFinal: (transcript) => {
            void handleSpokenOrTypedFollowUp(transcript);
          },
        });
      };

      if (delayMs > 0) {
        listenStartTimerRef.current = window.setTimeout(beginListening, delayMs);
      } else {
        beginListening();
      }
    },
    [
      announce,
      clearSpeechRecognitionError,
      handleSpokenOrTypedFollowUp,
      speakCue,
      speechInput.isSupported,
      startSpeechRecognitionSession,
      stopSpeechRecognitionSession,
      stopSpeechSynthesis,
      uiState,
    ]
  );

  // Automatically transition from SPEAKING -> hands-free LISTENING (or RESULT_READY) only when speech finishes all words
  useEffect(() => {
    if (uiState === "SPEAKING") {
      if (speechOutput.isSpeaking) {
        wasSpeakingRef.current = true;
      } else if (!speechOutput.isPaused && wasSpeakingRef.current) {
        const itemId = responseItem?.id ?? "current";
        const timer = window.setTimeout(() => {
          if (!wasSpeakingRef.current) return;
          wasSpeakingRef.current = false;
          if (
            prefs.autoListenAfterSpeech &&
            !prefs.screenReaderSafe &&
            speechInput.isSupported &&
            autoListenItemIdRef.current !== itemId
          ) {
            autoListenItemIdRef.current = itemId;
            handleStartFollowUpVoice(250);
          } else {
            setUiState("RESULT_READY");
            const prompt =
              "Would you like to capture another image or ask me a question?";
            setStatusPrompt(prompt);
            announce(prompt, "polite");
          }
        }, 80);
        return () => window.clearTimeout(timer);
      }
    } else if (uiState !== "PAUSED") {
      wasSpeakingRef.current = false;
    }
  }, [
    announce,
    handleStartFollowUpVoice,
    prefs.autoListenAfterSpeech,
    prefs.screenReaderSafe,
    responseItem?.id,
    speechInput.isSupported,
    speechOutput.isPaused,
    speechOutput.isSpeaking,
    uiState,
  ]);

  // If speech recognition hits permission denied / error while LISTENING, surface cleanly
  useEffect(() => {
    if (
      uiState === "LISTENING" &&
      (speechInput.status === "denied" || speechInput.status === "error") &&
      speechInput.errorMessage
    ) {
      const timer = window.setTimeout(() => {
        setErrorMsg(speechInput.errorMessage);
        if (
          speechInput.status === "denied" ||
          speechInput.status === "unsupported"
        ) {
          setShowTextQuestion(true);
        }
        setUiState("RESULT_READY");
        const spokenNotice =
          speechInput.status === "denied"
            ? speechInput.errorMessage ?? "Microphone permission denied."
            : "I didn't hear a question. Tap anywhere to hear the description again, or swipe up for a new photo.";
        announce(speechInput.errorMessage ?? spokenNotice, "assertive");
        speakCue(spokenNotice);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [announce, speakCue, speechInput.errorMessage, speechInput.status, uiState]);

  const handlePrimaryAction = useCallback(async () => {
    switch (uiState) {
      case "CAMERA_READY":
        await handleCaptureImage();
        return;

      case "IMAGE_CAPTURED":
        await runVisionAnalysis("scan");
        return;

      case "ANALYZING":
        return;

      case "SPEAKING":
        handlePauseSpeaking();
        return;

      case "PAUSED":
        handleContinueSpeaking();
        return;

      case "RESULT_READY":
        if (Date.now() - lastStoppedAtRef.current < 450) {
          return;
        }
        await handleCaptureAgain();
        return;

      case "LISTENING":
        speechInput.stopListening();
        setUiState("RESULT_READY");
        announce("Stopped listening.", "polite");
        return;

      case "ERROR":
        if (lastFailedActionRef.current === "detect" && capturedImage) {
          await runVisionAnalysis("scan");
        } else if (
          lastFailedActionRef.current === "followup" &&
          lastQuestionRef.current
        ) {
          await handleSpokenOrTypedFollowUp(lastQuestionRef.current);
        } else {
          setErrorMsg(null);
          setUiState("CAMERA_READY");
          await startCamera("environment");
        }
        return;
    }
  }, [
    announce,
    capturedImage,
    handleCaptureAgain,
    handleCaptureImage,
    handleContinueSpeaking,
    handlePauseSpeaking,
    handleSpokenOrTypedFollowUp,
    runVisionAnalysis,
    speechInput,
    startCamera,
    uiState,
  ]);

  function handleTypedQuestionSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = questionDraft.trim();
    if (!trimmed) return;
    setQuestionDraft("");
    void handleSpokenOrTypedFollowUp(trimmed);
  }

  function handleStopSpeechAndAskFollowUp() {
    wasSpeakingRef.current = false;
    lastStoppedAtRef.current = Date.now();
    if (responseItem?.id) {
      autoListenItemIdRef.current = responseItem.id;
    }
    stopSpeechSynthesis();
    handleStartFollowUpVoice(150);
  }

  function isIgnoredGestureTarget(target: HTMLElement | null): boolean {
    if (!target) return false;
    if (target.closest("[role='dialog'], header, input, textarea, select, a")) {
      return true;
    }
    const button = target.closest("button");
    if (button && button.dataset.gesturePassthrough !== "true") {
      return true;
    }
    return false;
  }

  function handleScreenTap(target: HTMLElement | null) {
    if (isIgnoredGestureTarget(target)) return;

    const now = Date.now();

    if (uiState === "IMAGE_CAPTURED") {
      clearTapSequence();
      void runVisionAnalysis("scan");
      return;
    }

    if (uiState === "SPEAKING" || uiState === "PAUSED") {
      tapCountRef.current += 1;

      if (tapCountRef.current >= 3) {
        clearTapSequence();
        handleStopSpeechAndAskFollowUp();
        return;
      }

      if (tapCommitTimerRef.current !== null) {
        window.clearTimeout(tapCommitTimerRef.current);
      }

      const activeState = uiState;
      tapCommitTimerRef.current = window.setTimeout(() => {
        const committedCount = tapCountRef.current;
        tapCountRef.current = 0;
        tapCommitTimerRef.current = null;

        if (committedCount === 2) {
          if (activeState === "SPEAKING") {
            handlePauseSpeaking();
          } else if (activeState === "PAUSED") {
            handleContinueSpeaking();
          }
        }
      }, 420);
      return;
    }

    if (uiState === "RESULT_READY") {
      if (now - lastStoppedAtRef.current < 420) {
        return;
      }
      tapCountRef.current += 1;

      if (tapCountRef.current >= 3) {
        clearTapSequence();
        handleStartFollowUpVoice();
        return;
      }

      if (tapCommitTimerRef.current !== null) {
        window.clearTimeout(tapCommitTimerRef.current);
      }

      tapCommitTimerRef.current = window.setTimeout(() => {
        const committedCount = tapCountRef.current;
        tapCountRef.current = 0;
        tapCommitTimerRef.current = null;

        if ((committedCount === 1 || committedCount === 2) && responseItem) {
          handleSpeakAgain();
        }
      }, 420);
    }
  }

  function handleMainTouchStart(e: React.TouchEvent<HTMLElement>) {
    const target = e.target as HTMLElement | null;
    if (target?.closest("[role='dialog'], header, input, textarea, select")) {
      singleTouchStartRef.current = null;
      twoFingerSwipeRef.current = null;
      return;
    }

    if (e.touches.length === 2) {
      const avgX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const avgY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      twoFingerSwipeRef.current = { x: avgX, y: avgY, time: Date.now() };
      singleTouchStartRef.current = null;
      lastMultiTouchAtRef.current = Date.now();
      clearTapSequence();
      return;
    }

    if (e.touches.length === 1 && !twoFingerSwipeRef.current) {
      const t = e.touches[0];
      singleTouchStartRef.current = {
        x: t.clientX,
        y: t.clientY,
        time: Date.now(),
      };
    } else {
      singleTouchStartRef.current = null;
    }
  }

  function handleMainTouchMove(e: React.TouchEvent<HTMLElement>) {
    if (e.touches.length === 2 && !twoFingerSwipeRef.current) {
      const avgX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const avgY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      twoFingerSwipeRef.current = { x: avgX, y: avgY, time: Date.now() };
      singleTouchStartRef.current = null;
      lastMultiTouchAtRef.current = Date.now();
      clearTapSequence();
    }
  }

  function handleMainTouchEnd(e: React.TouchEvent<HTMLElement>) {
    const twoStart = twoFingerSwipeRef.current;
    if (twoStart) {
      // Wait until both fingers have lifted or compute midpoint when transitioning down from 2 touches
      if (e.touches.length === 0) {
        twoFingerSwipeRef.current = null;
      }
      if (e.touches.length <= 1 && e.changedTouches.length >= 1) {
        const points: Array<{ clientX: number; clientY: number }> = [];
        for (let i = 0; i < e.changedTouches.length; i += 1) {
          points.push(e.changedTouches[i]);
        }
        for (let i = 0; i < e.touches.length; i += 1) {
          points.push(e.touches[i]);
        }
        const avgX =
          points.reduce((sum, p) => sum + p.clientX, 0) / points.length;
        const avgY =
          points.reduce((sum, p) => sum + p.clientY, 0) / points.length;
        const dy = twoStart.y - avgY; // positive = swipe UP
        const dx = Math.abs(avgX - twoStart.x);
        const dt = Date.now() - twoStart.time;

        if (
          uiState !== "CAMERA_READY" &&
          dy > 55 &&
          dy > dx * 1.15 &&
          dt < 1200
        ) {
          twoFingerSwipeRef.current = null;
          lastTouchHandledRef.current = Date.now();
          lastMultiTouchAtRef.current = Date.now();
          clearTapSequence();
          void handleCaptureAgain();
          return;
        }
      }
      lastMultiTouchAtRef.current = Date.now();
      singleTouchStartRef.current = null;
      return;
    }

    const start = singleTouchStartRef.current;
    singleTouchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) {
      return;
    }

    // Ignore residual lift from a multi-touch gesture
    if (Date.now() - lastMultiTouchAtRef.current < 350) {
      return;
    }

    const t = e.changedTouches[0];
    const dy = start.y - t.clientY;
    const dx = Math.abs(t.clientX - start.x);
    const dt = Date.now() - start.time;

    // Stationary touch release counts as a tap (tolerant for eyes-free multi-taps)
    if (Math.abs(dy) <= 45 && dx <= 45 && dt < 650) {
      lastTouchHandledRef.current = Date.now();
      handleScreenTap(e.target as HTMLElement | null);
    }
  }

  function handleMainClick(e: React.MouseEvent<HTMLElement>) {
    if (Date.now() - lastTouchHandledRef.current < 500) return;
    handleScreenTap(e.target as HTMLElement | null);
  }

  const primaryLabelMap: Record<CameraFirstState, string> = {
    CAMERA_READY:
      cameraStatus === "initializing" ? "STARTING CAMERA…" : "CAPTURE IMAGE",
    IMAGE_CAPTURED: "DETECT OBJECTS",
    ANALYZING: "ANALYZING",
    SPEAKING: "PAUSE SPEAKING",
    PAUSED: "CONTINUE SPEAKING",
    RESULT_READY: "CAPTURE AGAIN",
    LISTENING: "LISTENING",
    ERROR: "TRY AGAIN",
  };

  const primaryAriaLabelMap: Record<CameraFirstState, string> = {
    CAMERA_READY: "Capture image. Double-tap to take a photograph.",
    IMAGE_CAPTURED:
      "Detect objects. Your image is ready. Double-tap to understand what is in front of you.",
    ANALYZING: "Analyzing your image. Please wait.",
    SPEAKING: "Pause speaking",
    PAUSED: "Continue speaking",
    RESULT_READY: "Capture again",
    LISTENING: "Listening. Tap to stop listening.",
    ERROR: "Try again",
  };

  const showLiveVideo =
    uiState === "CAMERA_READY" && !capturedImage;
  const showFrozenFrame =
    Boolean(capturedImage) &&
    (uiState === "IMAGE_CAPTURED" || uiState === "ANALYZING");
  const showVoiceStage =
    uiState === "ANALYZING" ||
    uiState === "SPEAKING" ||
    uiState === "PAUSED" ||
    uiState === "RESULT_READY" ||
    uiState === "LISTENING";

  return (
    <div
      onTouchStart={handleMainTouchStart}
      onTouchMove={handleMainTouchMove}
      onTouchEnd={handleMainTouchEnd}
      onClick={handleMainClick}
      style={{
        touchAction:
          uiState === "CAMERA_READY" || showTextQuestion || showSettings
            ? "manipulation"
            : "none",
      }}
      className="relative flex min-h-dvh flex-col overflow-hidden overscroll-y-none bg-[var(--lukas-bg)] text-[var(--lukas-text)]"
    >
      <ScreenReaderAnnouncer
        politeAnnouncement={politeAnnouncement}
        assertiveAnnouncement={assertiveAnnouncement}
      />

      {/* Live Full-Screen Rear Camera Preview (Stage: CAMERA_READY) */}
      {showLiveVideo && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-black"
        >
          <video
            ref={cameraVideoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/75" />
        </div>
      )}

      {/* Frozen Captured Photograph Preview (Stage: IMAGE_CAPTURED / ANALYZING) */}
      {showFrozenFrame && capturedImage && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-black"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={capturedImage.previewUrl}
            alt="Captured frame preview"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/55" />
        </div>
      )}

      {/* Minimal Top Identity + Discreet Settings Control (Zero Nav Bar / Zero Dev Indicators) */}
      <header className="relative z-10 flex items-center justify-between px-5 pt-4 pb-2">
        <span
          className={`text-lg font-bold tracking-tight ${
            showLiveVideo || showFrozenFrame
              ? "text-white"
              : "text-[var(--lukas-text)]"
          }`}
        >
          Lukas
        </span>

        <button
          type="button"
          onClick={() => setShowSettings(true)}
          aria-label="Audio and campus settings"
          className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold backdrop-blur-md transition ${
            showLiveVideo || showFrozenFrame
              ? "bg-black/45 text-white hover:bg-black/65"
              : "border border-[var(--lukas-border)] bg-[var(--lukas-surface)] text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
          }`}
        >
          Settings
        </button>
      </header>

      {/* Main Single-Focus Interaction Workspace */}
      <main
        id="main-content"
        className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-5 pb-6 pt-2"
      >
        {uiState === "CAMERA_READY" ? (
          /* CAMERA_READY: The entire designated primary area acts as ONE accessible CAPTURE IMAGE button */
          <div className="flex flex-1 flex-col justify-end py-2">
            <button
              ref={primaryButtonRef}
              type="button"
              onClick={() => void handlePrimaryAction()}
              disabled={cameraStatus !== "ready" || isCapturing}
              aria-label={primaryAriaLabelMap.CAMERA_READY}
              className="flex min-h-[72dvh] w-full flex-col items-center justify-end gap-4 rounded-3xl border-2 border-white/40 bg-black/15 p-8 text-center text-white backdrop-blur-[1px] transition active:scale-[0.99] disabled:opacity-70"
            >
              <span
                aria-hidden="true"
                className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-[var(--lukas-primary)]/90 shadow-lg"
              >
                <span className="h-8 w-8 rounded-full bg-white" />
              </span>
              <span className="text-2xl font-extrabold tracking-wide">
                {primaryLabelMap.CAMERA_READY}
              </span>
              <span className="max-w-xs text-sm font-medium text-white/90">
                {cameraStatus === "ready"
                  ? "Tap anywhere in this frame or double-tap with TalkBack to take a photo."
                  : "Initializing rear camera…"}
              </span>
            </button>
          </div>
        ) : (
          <>
            {/* Center Content: Frozen Prompt, Siri-Inspired Voice Orb, Transcript, or Error */}
            <div className="flex flex-1 flex-col items-center justify-center gap-6 py-4 text-center">
              {uiState === "IMAGE_CAPTURED" && (
                <div className="rounded-3xl bg-black/60 px-6 py-5 text-white backdrop-blur-md">
                  <p className="text-xl font-bold">Image Captured</p>
                  <p className="mt-1.5 text-sm text-white/90">
                    Tap anywhere on the screen to detect objects, or swipe up
                    with two fingers for a new photo.
                  </p>
                </div>
              )}

              {showVoiceStage && (
                <div className="flex w-full flex-col items-center gap-6">
                  {/* Minimal Siri-inspired Lukas Orb */}
                  <div
                    aria-hidden="true"
                    className={`relative flex h-28 w-28 items-center justify-center rounded-full transition-transform duration-500 ${
                      uiState === "SPEAKING" || uiState === "LISTENING"
                        ? "scale-105 bg-[var(--lukas-primary)] shadow-[0_0_50px_rgba(15,92,83,0.45)] animate-pulse"
                        : uiState === "ANALYZING"
                        ? "scale-95 bg-[var(--lukas-primary)]/80 animate-pulse"
                        : "bg-[var(--lukas-primary)]"
                    }`}
                  >
                    <div className="h-14 w-14 rounded-full bg-white/25 backdrop-blur-sm" />
                  </div>

                  {/* Minimal Visible Transcript / Status Prompt */}
                  <div className="w-full rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)]/95 p-5 text-left shadow-sm">
                    {uiState === "ANALYZING" && (
                      <p
                        role="status"
                        className="text-center text-lg font-semibold text-[var(--lukas-text)]"
                      >
                        Analyzing your image. Please wait.
                      </p>
                    )}

                    {uiState === "LISTENING" && (
                      <p
                        role="status"
                        className="text-center text-lg font-semibold text-[var(--lukas-primary)]"
                      >
                        {speechInput.interimTranscript
                          ? `“${speechInput.interimTranscript}”`
                          : campusMode
                          ? "Campus mode on · Where would you like to go?"
                          : "Listening… Ask about the photo or say Campus mode on."}
                      </p>
                    )}

                    {(uiState === "SPEAKING" ||
                      uiState === "PAUSED" ||
                      uiState === "RESULT_READY") &&
                      responseItem && (
                        <div className="space-y-3">
                          <p
                            aria-live="polite"
                            className="text-lg font-medium leading-relaxed text-[var(--lukas-text)]"
                          >
                            {responseItem.description}
                          </p>
                          {responseItem.caution && (
                            <p className="rounded-xl bg-[var(--lukas-badge-warn-bg)] px-3.5 py-2 text-sm font-medium text-[var(--lukas-badge-warn-text)]">
                              Note: {responseItem.caution}
                            </p>
                          )}
                          {uiState === "SPEAKING" && (
                            <p className="text-xs font-medium text-[var(--lukas-text-muted)]">
                              Double-tap to pause · Triple-tap for follow-up
                              questions · Two-finger swipe up for a new photo.
                            </p>
                          )}
                          {uiState === "PAUSED" && (
                            <p className="text-xs font-medium text-[var(--lukas-text-muted)]">
                              Paused · Double-tap to continue · Triple-tap for
                              follow-up questions · Two-finger swipe up for a
                              new photo.
                            </p>
                          )}
                          {uiState === "RESULT_READY" && (
                            <p className="text-xs font-medium text-[var(--lukas-text-muted)]">
                              Tap anywhere to hear it again · Two-finger swipe
                              up or press Capture Again for a new photo.
                            </p>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              )}

              {uiState === "ERROR" && (
                <div
                  role="alert"
                  className="w-full rounded-3xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] p-6 text-left text-[var(--lukas-badge-error-text)]"
                >
                  <p className="text-lg font-bold">Camera or Analysis Issue</p>
                  <p className="mt-2 text-sm leading-relaxed">
                    {errorMsg ?? statusPrompt}
                  </p>
                </div>
              )}
            </div>

            {/* Bottom Single Primary Action + Optional Follow-up Trigger (RESULT_READY only) */}
            <div className="flex flex-col gap-3">
              {uiState === "RESULT_READY" && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2">
                    {responseItem && speechOutput.isSupported && (
                      <button
                        type="button"
                        onClick={handleSpeakAgain}
                        className="min-h-[48px] rounded-2xl border border-[var(--lukas-primary)] bg-[var(--lukas-primary-soft)] px-4 py-2.5 text-sm font-bold text-[var(--lukas-text)]"
                      >
                        Speak again
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStartFollowUpVoice()}
                      className="min-h-[48px] flex-1 rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
                    >
                      Ask a follow-up question
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTextQuestion((prev) => !prev)}
                      aria-expanded={showTextQuestion}
                      className="min-h-[48px] rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-4 py-2.5 text-sm font-semibold text-[var(--lukas-text)]"
                    >
                      {showTextQuestion ? "Hide text input" : "Type question"}
                    </button>
                  </div>

                  {errorMsg && (
                    <p
                      role="alert"
                      className="rounded-xl bg-[var(--lukas-badge-error-bg)] px-3.5 py-2 text-xs font-medium text-[var(--lukas-badge-error-text)]"
                    >
                      {errorMsg}
                    </p>
                  )}

                  {showTextQuestion && (
                    <form
                      onSubmit={handleTypedQuestionSubmit}
                      className="flex gap-2"
                    >
                      <label htmlFor="camera-followup-input" className="sr-only">
                        Ask a follow-up question
                      </label>
                      <input
                        id="camera-followup-input"
                        type="text"
                        value={questionDraft}
                        onChange={(e) => setQuestionDraft(e.target.value)}
                        placeholder='Ask e.g. "Where is the chair?" or "Where is the library?"'
                        className="min-h-[48px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-3.5 py-2 text-sm text-[var(--lukas-text)]"
                      />
                      <button
                        type="submit"
                        disabled={!questionDraft.trim()}
                        className="min-h-[48px] rounded-xl bg-[var(--lukas-primary)] px-4 py-2 text-sm font-bold text-[var(--lukas-primary-ink)] disabled:opacity-50"
                      >
                        Ask
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* ONE Context-Aware Primary Control */}
              <button
                ref={primaryButtonRef}
                type="button"
                data-gesture-passthrough={
                  uiState === "SPEAKING" ||
                  uiState === "PAUSED" ||
                  uiState === "IMAGE_CAPTURED"
                    ? "true"
                    : undefined
                }
                onClick={(e) => {
                  // On touch devices during gesture states, full-screen touch handlers own tap/double-tap/triple-tap
                  if (
                    Date.now() - lastTouchHandledRef.current < 500 &&
                    (uiState === "SPEAKING" ||
                      uiState === "PAUSED" ||
                      uiState === "IMAGE_CAPTURED")
                  ) {
                    return;
                  }
                  e.stopPropagation();
                  void handlePrimaryAction();
                }}
                disabled={uiState === "ANALYZING"}
                aria-busy={uiState === "ANALYZING"}
                aria-label={primaryAriaLabelMap[uiState]}
                className={`min-h-[80px] w-full rounded-3xl px-6 py-5 text-xl font-extrabold tracking-wide shadow-md transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 ${
                  uiState === "SPEAKING" || uiState === "PAUSED"
                    ? "bg-[var(--lukas-badge-error-border)] text-white"
                    : "bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)]"
                }`}
              >
                {primaryLabelMap[uiState]}
              </button>
            </div>
          </>
        )}
      </main>

      {/* Discreet Settings Modal (keeps Home pure & links safely to Campus Tools) */}
      {showSettings && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-settings-heading"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
        >
          <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-6 text-[var(--lukas-text)] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="quick-settings-heading" className="text-xl font-bold">
                Voice &amp; Access Settings
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="min-h-[44px] rounded-xl border border-[var(--lukas-border)] px-3.5 py-2 text-sm font-semibold"
              >
                Close
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({ ...p, autoSpeak: !p.autoSpeak }))
              }
              aria-pressed={prefs.autoSpeak}
              className="flex min-h-[52px] items-center justify-between rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-4 py-3 text-left text-sm font-semibold"
            >
              <span>Automatic spoken descriptions</span>
              <span className="font-bold text-[var(--lukas-primary)]">
                {prefs.autoSpeak ? "ON" : "OFF"}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  autoListenAfterSpeech: !p.autoListenAfterSpeech,
                }))
              }
              aria-pressed={prefs.autoListenAfterSpeech}
              className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-4 py-3 text-left text-sm font-semibold"
            >
              <span>Hands-free listen right after Lukas finishes speaking</span>
              <span className="shrink-0 font-bold text-[var(--lukas-primary)]">
                {prefs.autoListenAfterSpeech ? "ON" : "OFF"}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  screenReaderSafe: !p.screenReaderSafe,
                }))
              }
              aria-pressed={prefs.screenReaderSafe}
              className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-4 py-3 text-left text-sm font-semibold"
            >
              <span>
                TalkBack coordination (let screen reader speak descriptions)
              </span>
              <span className="shrink-0 font-bold text-[var(--lukas-primary)]">
                {prefs.screenReaderSafe ? "ON" : "OFF"}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  theme: p.theme === "dark" ? "light" : "dark",
                }))
              }
              className="flex min-h-[52px] items-center justify-between rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-4 py-3 text-left text-sm font-semibold"
            >
              <span>Theme appearance</span>
              <span className="font-bold text-[var(--lukas-primary)]">
                {prefs.theme === "dark" ? "Dark" : "Light"}
              </span>
            </button>

            <div className="border-t border-[var(--lukas-border)] pt-3">
              <Link
                href="/campus"
                onClick={() => setShowSettings(false)}
                className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[var(--lukas-primary)] px-4 py-2.5 text-sm font-bold text-[var(--lukas-primary)] hover:bg-[var(--lukas-primary-soft)]"
              >
                Open Campus Tools (Directory, Notice Reader &amp; Reports)
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
