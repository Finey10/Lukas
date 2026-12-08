"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityControls } from "@frontend/components/AccessibilityControls";
import { AskCampusSection } from "@frontend/components/AskCampusSection";
import { ExploreSurroundingsSection } from "@frontend/components/ExploreSurroundingsSection";
import { HeaderLogo } from "@frontend/components/HeaderLogo";
import LiquidEther from "@frontend/components/LiquidEther";
import { MyReportsSection } from "@frontend/components/MyReportsSection";
import { ReadNoticeSection } from "@frontend/components/ReadNoticeSection";
import { ReportIssueSection } from "@frontend/components/ReportIssueSection";
import { ScreenReaderAnnouncer } from "@frontend/components/ScreenReaderAnnouncer";
import { StudentNav } from "@frontend/components/StudentNav";
import { TalkToLukasButton } from "@frontend/components/TalkToLukasButton";
import { useCamera } from "@frontend/hooks/useCamera";
import { useSpeechRecognition } from "@frontend/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@frontend/hooks/useSpeechSynthesis";
import { useYoloDetector } from "@frontend/hooks/useYoloDetector";
import {
  playErrorTone,
  playProcessingStartTone,
  playProcessingSuccessTone,
  triggerHapticFeedback,
} from "@frontend/lib/audioFeedback";
import { parseVoiceCommand } from "@frontend/lib/voiceCommands";
import type {
  AccessibilityPreferences,
  AccessibilityReport,
  AnalysisIntent,
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
  AnnouncementMessage,
  ExploreStage,
  LukasMode,
  LukasResponseItem,
  StudentSection,
  TalkToLukasState,
} from "@backend/types";

const PREFS_STORAGE_KEY = "lukas_accessibility_prefs_v2";
const REQUEST_TIMEOUT_MS = 30_000;
const LIQUID_ETHER_COLORS = ["#5E1921", "#C8AD7F", "#2B1917"];

const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  theme: "light",
  autoSpeak: true,
  screenReaderMode: false,
  speechRate: 1.0,
  language: "",
  earconsEnabled: true,
  hapticFeedback: true,
  textScale: "normal",
  highContrastBorders: false,
  reducedMotion: false,
  lowVisionMode: false,
};

const PAGE_TITLES: Record<StudentSection, string> = {
  home: "Home — Lukas Accessible Campus Companion",
  "ask-campus": "Ask Campus — Lukas",
  "read-notice": "Read Notice — Lukas",
  "report-issue": "Report Accessibility Issue — Lukas",
  explore: "Explore Surroundings — Lukas",
  "my-reports": "My Reports — Lukas",
  settings: "Settings — Lukas",
};

const HEADING_IDS: Record<StudentSection, string> = {
  home: "home-welcome-heading",
  "ask-campus": "ask-campus-heading",
  "read-notice": "read-notice-heading",
  "report-issue": "report-issue-heading",
  explore: "explore-heading",
  "my-reports": "my-reports-heading",
  settings: "accessibility-controls-heading",
};

const MODE_TO_INTENT: Record<LukasMode, AnalysisIntent> = {
  scan: "SCAN_SURROUNDINGS",
  read_text: "READ_TEXT",
  ask: "ASK_LUKAS",
};

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to encode captured image."));
      }
    };
    reader.onerror = () => {
      reject(new Error("Failed to read captured image data."));
    };
    reader.readAsDataURL(blob);
  });
}

function buildSpokenText(item: LukasResponseItem): string {
  if (item.caution && !item.description.includes(item.caution)) {
    return `${item.description} Note: ${item.caution}`;
  }
  return item.description;
}

function loadSavedPreferences(): AccessibilityPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      theme: parsed.theme === "dark" ? "dark" : "light",
      speechRate:
        typeof parsed.speechRate === "number" &&
        parsed.speechRate >= 0.7 &&
        parsed.speechRate <= 1.6
          ? parsed.speechRate
          : 1.0,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export default function LukasAssistant() {
  const [preferences, setPreferences] =
    useState<AccessibilityPreferences>(DEFAULT_PREFERENCES);
  const [prefsHydrated, setPrefsHydrated] = useState(false);

  // Camera does NOT auto-start on Home mount; only starts when requested
  const camera = useCamera({ autoStart: false });
  const speechInput = useSpeechRecognition({ lang: preferences.language });
  const speechOutput = useSpeechSynthesis({
    speechRate: preferences.speechRate,
    language: preferences.language,
  });
  const yolo = useYoloDetector();

  const abortControllerRef = useRef<AbortController | null>(null);
  const isRequestInFlightRef = useRef(false);
  const announcementIdRef = useRef(0);

  const [activeSection, setActiveSection] = useState<StudentSection>("home");
  const [exploreStage, setExploreStage] = useState<ExploreStage>("ready");
  const [responseItem, setResponseItem] = useState<LukasResponseItem | null>(
    null
  );
  const [exploreError, setExploreError] = useState<string | null>(null);

  const [lastSpoken, setLastSpoken] = useState<{
    text: string;
    label: string;
  } | null>(null);
  const [lastVoiceCommand, setLastVoiceCommand] = useState<string | null>(null);
  const [voiceCommandProcessing, setVoiceCommandProcessing] = useState(false);

  // Voice-routed prefill triggers for Ask Campus & Report Issue
  const [routedCampusQuery, setRoutedCampusQuery] = useState<{
    text: string;
    key: number;
  } | null>(null);
  const [routedReportDraft, setRoutedReportDraft] = useState<{
    text: string;
    key: number;
  } | null>(null);

  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);

  const [politeAnnouncement, setPoliteAnnouncement] =
    useState<AnnouncementMessage | null>(null);
  const [assertiveAnnouncement, setAssertiveAnnouncement] =
    useState<AnnouncementMessage | null>(null);

  const announce = useCallback(
    (text: string, priority: "polite" | "assertive" = "polite") => {
      announcementIdRef.current += 1;
      const message: AnnouncementMessage = {
        id: announcementIdRef.current,
        text,
        priority,
      };
      if (priority === "assertive") {
        setAssertiveAnnouncement(message);
      } else {
        setPoliteAnnouncement(message);
      }
    },
    []
  );

  // Hydrate saved preferences once after mount
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setPreferences(loadSavedPreferences());
      setPrefsHydrated(true);
    }, 0);
    return () => window.clearTimeout(timerId);
  }, []);

  // Apply theme, contrast & reduced-motion attributes cleanly + persist
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", preferences.theme);
    root.setAttribute(
      "data-contrast",
      preferences.highContrastBorders ? "high" : "normal"
    );
    root.setAttribute(
      "data-reduced-motion",
      preferences.reducedMotion ? "true" : "false"
    );
    if (prefsHydrated) {
      try {
        window.localStorage.setItem(
          PREFS_STORAGE_KEY,
          JSON.stringify(preferences)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [preferences, prefsHydrated]);

  // Keep page <title> accurate per view
  useEffect(() => {
    document.title = PAGE_TITLES[activeSection];
  }, [activeSection]);

  const fetchReports = useCallback(async () => {
    setReportsLoading(true);
    setReportsError(null);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      const data = (await res.json()) as {
        reports?: AccessibilityReport[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.reports)) {
        setReportsError(data.error ?? "Unable to load accessibility reports.");
        return;
      }
      setReports(data.reports);
    } catch {
      setReportsError("Network error while loading accessibility reports.");
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/reports", { cache: "no-store" })
      .then((res) =>
        res.json().then((data: { reports?: AccessibilityReport[] }) => ({
          ok: res.ok,
          data,
        }))
      )
      .then(({ ok, data }) => {
        if (active && ok && Array.isArray(data.reports)) {
          setReports(data.reports);
        }
      })
      .catch(() => {
        // Surfacing happens only when user visits My Reports
      });

    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  // Speak automatically only when autoSpeak is enabled AND screenReaderMode is off (prevents TalkBack echo)
  const speakIfAutoEnabled = useCallback(
    (text: string) => {
      if (
        preferences.autoSpeak &&
        !preferences.screenReaderMode &&
        speechOutput.isSupported
      ) {
        speechOutput.speak(text);
      }
    },
    [preferences.autoSpeak, preferences.screenReaderMode, speechOutput]
  );

  const updatePreferences = useCallback(
    (patch: Partial<AccessibilityPreferences>) => {
      triggerHapticFeedback(preferences.hapticFeedback, 20);
      setPreferences((prev) => ({ ...prev, ...patch }));
    },
    [preferences.hapticFeedback]
  );

  const focusSectionHeading = useCallback((section: StudentSection) => {
    window.setTimeout(() => {
      const heading = document.getElementById(HEADING_IDS[section]);
      heading?.focus();
    }, 60);
  }, []);

  const navigateToSection = useCallback(
    (section: StudentSection, announcementOverride?: string) => {
      triggerHapticFeedback(preferences.hapticFeedback, 25);
      setActiveSection(section);
      focusSectionHeading(section);

      if (section === "explore") {
        if (camera.status === "ready") {
          setExploreStage("camera-ready");
          const msg =
            announcementOverride ??
            "Camera is ready. Slowly point your phone towards the area you want me to describe.";
          announce(msg, "polite");
          speakIfAutoEnabled(msg);
        } else {
          setExploreStage("ready");
          const msg =
            announcementOverride ?? "Let's explore your surroundings.";
          announce(msg, "polite");
          speakIfAutoEnabled(msg);
        }
      } else {
        if (section === "my-reports") {
          void fetchReports();
        }
        if (announcementOverride) {
          announce(announcementOverride, "polite");
          speakIfAutoEnabled(announcementOverride);
        } else {
          announce(`Opened ${PAGE_TITLES[section]}.`, "polite");
        }
      }
    },
    [
      announce,
      camera.status,
      fetchReports,
      focusSectionHeading,
      preferences.hapticFeedback,
      speakIfAutoEnabled,
    ]
  );

  const handleStartExploreCamera = useCallback(async () => {
    triggerHapticFeedback(preferences.hapticFeedback, 30);
    announce("Starting camera.", "polite");
    await camera.startCamera();
  }, [announce, camera, preferences.hapticFeedback]);

  // Sync Stage 2 announcement automatically once camera reaches ready inside Explore
  useEffect(() => {
    if (
      activeSection === "explore" &&
      exploreStage === "ready" &&
      camera.status === "ready"
    ) {
      const timerId = window.setTimeout(() => {
        setExploreStage("camera-ready");
        const msg =
          "Camera is ready. Slowly point your phone towards the area you want me to describe.";
        announce(msg, "polite");
        speakIfAutoEnabled(msg);
      }, 0);
      return () => window.clearTimeout(timerId);
    }
  }, [activeSection, announce, camera.status, exploreStage, speakIfAutoEnabled]);

  const handleCaptureCameraDataUrl = useCallback(async (): Promise<
    string | null
  > => {
    let captured = camera.capturedImage;
    if (!captured && camera.status === "ready") {
      captured = await camera.captureImage();
    }
    if (!captured) return null;
    return blobToDataUrl(captured.blob);
  }, [camera]);

  const analyzeBlob = useCallback(
    async (blob: Blob, mode: LukasMode, customQuestion?: string) => {
      if (isRequestInFlightRef.current) return;
      isRequestInFlightRef.current = true;

      speechOutput.stop();
      setExploreError(null);
      setExploreStage("processing");
      playProcessingStartTone(preferences.earconsEnabled);
      announce("Analyzing your surroundings. Please wait.", "polite");
      speakIfAutoEnabled("Analyzing your surroundings. Please wait.");

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, REQUEST_TIMEOUT_MS);

      try {
        const [imageDataUrl, yoloResult] = await Promise.all([
          blobToDataUrl(blob),
          yolo.detectFromBlob(blob),
        ]);

        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: imageDataUrl,
            intent: MODE_TO_INTENT[mode],
            question: mode === "ask" ? customQuestion : undefined,
            yoloUsed: yoloResult.yoloUsed,
            detections: yoloResult.detections,
          }),
          signal: controller.signal,
        });

        let payload:
          | AnalyzeApiSuccessResponse
          | AnalyzeApiErrorResponse
          | null = null;
        try {
          payload = (await response.json()) as
            | AnalyzeApiSuccessResponse
            | AnalyzeApiErrorResponse;
        } catch {
          payload = null;
        }

        if (!response.ok || !payload || "error" in payload) {
          const message =
            payload && "error" in payload
              ? payload.error
              : "Unable to analyze the image right now. Please try again.";
          setExploreError(message);
          setExploreStage("results");
          playErrorTone(preferences.earconsEnabled);
          announce(message, "assertive");
          speakIfAutoEnabled(message);
          return;
        }

        const displayAnswer = payload.answer || payload.summary;
        const nextItem: LukasResponseItem = {
          id: `analysis-${Date.now()}`,
          mode,
          description: displayAnswer,
          summary: payload.summary,
          objects: payload.objects,
          detectedText: payload.detectedText,
          caution: payload.caution,
          question: mode === "ask" ? customQuestion : undefined,
          timestamp: new Date().toISOString(),
        };

        setResponseItem(nextItem);
        setExploreStage("results");

        const spoken = buildSpokenText(nextItem);
        setLastSpoken({ text: spoken, label: "Explore Surroundings result" });
        playProcessingSuccessTone(preferences.earconsEnabled);
        triggerHapticFeedback(preferences.hapticFeedback, [30, 40, 30]);
        announce(spoken, "assertive");
        speakIfAutoEnabled(spoken);
      } catch (err) {
        if ((err as Error)?.name === "AbortError" && !timedOut) {
          return;
        }
        const message = timedOut
          ? "The analysis request timed out. Please try again."
          : "Network error while analyzing your image. Please try again.";
        setExploreError(message);
        setExploreStage("results");
        playErrorTone(preferences.earconsEnabled);
        announce(message, "assertive");
        speakIfAutoEnabled(message);
      } finally {
        window.clearTimeout(timeoutId);
        isRequestInFlightRef.current = false;
      }
    },
    [
      announce,
      preferences.earconsEnabled,
      preferences.hapticFeedback,
      speakIfAutoEnabled,
      speechOutput,
      yolo,
    ]
  );

  const handleCaptureAndDescribe = useCallback(async () => {
    if (camera.status !== "ready" || isRequestInFlightRef.current) return;
    triggerHapticFeedback(preferences.hapticFeedback, 35);
    const captured = await camera.captureImage();
    if (!captured) {
      const msg = "Unable to capture an image right now. Please try again.";
      setExploreError(msg);
      playErrorTone(preferences.earconsEnabled);
      announce(msg, "assertive");
      speakIfAutoEnabled(msg);
      return;
    }
    await analyzeBlob(captured.blob, "scan");
  }, [
    analyzeBlob,
    announce,
    camera,
    preferences.earconsEnabled,
    preferences.hapticFeedback,
    speakIfAutoEnabled,
  ]);

  const handleRunModeOnCaptured = useCallback(
    async (mode: LukasMode, question?: string) => {
      const captured = camera.capturedImage;
      if (!captured) return;
      await analyzeBlob(captured.blob, mode, question);
    },
    [analyzeBlob, camera.capturedImage]
  );

  const handleScanAgain = useCallback(async () => {
    triggerHapticFeedback(preferences.hapticFeedback, 25);
    speechOutput.stop();
    setExploreError(null);
    setResponseItem(null);
    await camera.retakeImage();
    setExploreStage("camera-ready");
    const msg =
      "Camera is ready. Slowly point your phone towards the area you want me to describe.";
    announce(msg, "polite");
    speakIfAutoEnabled(msg);
  }, [announce, camera, preferences.hapticFeedback, speakIfAutoEnabled, speechOutput]);

  const handleSectionProcessingStart = useCallback(() => {
    speechOutput.stop();
    speechInput.clearError();
    triggerHapticFeedback(preferences.hapticFeedback, 20);
    playProcessingStartTone(preferences.earconsEnabled);
    announce("Processing your request.", "polite");
  }, [
    announce,
    preferences.earconsEnabled,
    preferences.hapticFeedback,
    speechInput,
    speechOutput,
  ]);

  const handleSectionResponseReady = useCallback(
    (spokenText: string, label: string) => {
      setLastSpoken({ text: spokenText, label });
      playProcessingSuccessTone(preferences.earconsEnabled);
      triggerHapticFeedback(preferences.hapticFeedback, [25, 40, 25]);
      announce(spokenText, "assertive");
      speakIfAutoEnabled(spokenText);
    },
    [
      announce,
      preferences.earconsEnabled,
      preferences.hapticFeedback,
      speakIfAutoEnabled,
    ]
  );

  const handleSectionError = useCallback(
    (msg: string) => {
      playErrorTone(preferences.earconsEnabled);
      announce(msg, "assertive");
      speakIfAutoEnabled(msg);
    },
    [announce, preferences.earconsEnabled, speakIfAutoEnabled]
  );

  const handleStartSectionVoice = useCallback(
    (onRecognized: (text: string) => void) => {
      if (speechInput.status === "listening") {
        speechInput.stopListening();
        announce("Stopped listening.", "polite");
        return;
      }
      if (!speechInput.isSupported) {
        const msg =
          "Voice input is unavailable in this browser. Type your request below instead.";
        playErrorTone(preferences.earconsEnabled);
        announce(msg, "assertive");
        speakIfAutoEnabled(msg);
        return;
      }

      speechOutput.stop();
      speechInput.clearError();
      triggerHapticFeedback(preferences.hapticFeedback, 30);
      playProcessingStartTone(preferences.earconsEnabled);
      announce("Lukas is listening.", "polite");

      speechInput.startListening({
        onFinal: (transcript) => {
          onRecognized(transcript);
        },
      });
    },
    [
      announce,
      preferences.earconsEnabled,
      preferences.hapticFeedback,
      speakIfAutoEnabled,
      speechInput,
      speechOutput,
    ]
  );

  const executeVoiceCommand = useCallback(
    async (transcript: string) => {
      setVoiceCommandProcessing(true);
      setLastVoiceCommand(transcript);
      try {
        const action = parseVoiceCommand(transcript);
        switch (action.type) {
          case "stop-speaking":
            speechOutput.stop();
            announce("Stopped speaking.", "polite");
            return;

          case "repeat":
            if (lastSpoken) {
              speechOutput.speak(lastSpoken.text);
              announce(lastSpoken.text, "assertive");
            } else {
              const msg = "There is no previous response to repeat yet.";
              announce(msg, "polite");
              speakIfAutoEnabled(msg);
            }
            return;

          case "go-home":
            navigateToSection("home", "Returned to Lukas home screen.");
            return;

          case "scan-again":
            setActiveSection("explore");
            focusSectionHeading("explore");
            await handleScanAgain();
            return;

          case "capture-image":
            if (activeSection === "explore" && camera.status === "ready") {
              await handleCaptureAndDescribe();
            } else {
              navigateToSection("explore");
              if (camera.status !== "ready") {
                await handleStartExploreCamera();
              }
            }
            return;

          case "open-explore":
            navigateToSection("explore");
            if (camera.status !== "ready") {
              await handleStartExploreCamera();
            }
            return;

          case "open-notice":
            navigateToSection(
              "read-notice",
              "Opened Read Notice. Upload a notice photo or start your camera to scan."
            );
            return;

          case "open-report":
            navigateToSection(
              "report-issue",
              action.initialText
                ? "Preparing your accessibility issue report."
                : "Opened Report Accessibility Issue. Speak or type the barrier details."
            );
            if (action.initialText) {
              setRoutedReportDraft({
                text: action.initialText,
                key: Date.now(),
              });
            }
            return;

          case "open-my-reports":
            navigateToSection("my-reports", "Opened My Reports.");
            return;

          case "open-settings":
            navigateToSection("settings", "Opened Settings.");
            return;

          case "ask-campus":
            navigateToSection("ask-campus");
            setRoutedCampusQuery({ text: action.query, key: Date.now() });
            return;
        }
      } finally {
        setVoiceCommandProcessing(false);
      }
    },
    [
      activeSection,
      announce,
      camera.status,
      focusSectionHeading,
      handleCaptureAndDescribe,
      handleScanAgain,
      handleStartExploreCamera,
      lastSpoken,
      navigateToSection,
      speakIfAutoEnabled,
      speechOutput,
    ]
  );

  const handleTalkToLukas = useCallback(() => {
    if (speechInput.status === "listening") {
      speechInput.stopListening();
      announce("Stopped listening.", "polite");
      return;
    }
    if (!speechInput.isSupported) {
      const msg =
        "Microphone voice input is unavailable here. Use the typed command box or select a task below.";
      playErrorTone(preferences.earconsEnabled);
      announce(msg, "assertive");
      speakIfAutoEnabled(msg);
      return;
    }

    speechOutput.stop();
    speechInput.clearError();
    triggerHapticFeedback(preferences.hapticFeedback, 35);
    playProcessingStartTone(preferences.earconsEnabled);
    announce("Lukas is listening.", "polite");

    speechInput.startListening({
      onFinal: (transcript) => {
        void executeVoiceCommand(transcript);
      },
    });
  }, [
    announce,
    executeVoiceCommand,
    preferences.earconsEnabled,
    preferences.hapticFeedback,
    speakIfAutoEnabled,
    speechInput,
    speechOutput,
  ]);

  const handleListenText = useCallback(
    (text: string) => {
      triggerHapticFeedback(preferences.hapticFeedback, 20);
      setLastSpoken({ text, label: "Audio playback" });
      speechOutput.speak(text);
    },
    [preferences.hapticFeedback, speechOutput]
  );

  const handlePauseOrResume = useCallback(() => {
    if (speechOutput.isPaused) {
      speechOutput.resume();
      announce("Resumed speaking.", "polite");
    } else if (speechOutput.isSpeaking) {
      speechOutput.pause();
      announce("Paused speaking.", "polite");
    }
  }, [announce, speechOutput]);

  const handleStopSpeaking = useCallback(() => {
    speechOutput.stop();
    announce("Stopped speaking.", "polite");
  }, [announce, speechOutput]);

  const speechInputError =
    speechInput.status === "denied" || speechInput.status === "error"
      ? speechInput.errorMessage
      : null;

  const talkState: TalkToLukasState =
    speechInput.status === "listening"
      ? "listening"
      : speechInput.isTranscribing || voiceCommandProcessing
      ? "processing"
      : speechOutput.isSpeaking
      ? "speaking"
      : speechInputError
      ? "error"
      : "ready";

  return (
    <div className="relative min-h-dvh bg-[var(--lukas-bg)] text-[var(--lukas-text)]">
      {!preferences.reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <LiquidEther
            colors={LIQUID_ETHER_COLORS}
            mouseForce={20}
            cursorSize={100}
            persistence={0.75}
            autoDemo
            autoSpeed={0.5}
            autoIntensity={1.6}
            intensity={0.65}
            viscosity={0}
            resolution={0.5}
            clickBurst
            bounceEdges={false}
            intro
            lightMode={false}
          />
        </div>
      )}

      <ScreenReaderAnnouncer
        politeAnnouncement={politeAnnouncement}
        assertiveAnnouncement={assertiveAnnouncement}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8">
        <HeaderLogo
          mode="student"
          onOpenSettings={() => navigateToSection("settings")}
          onGoHome={() => navigateToSection("home")}
        />

        <StudentNav
          activeSection={activeSection}
          reportCount={reports.length}
          onSelectSection={(sec) => navigateToSection(sec)}
        />

        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          {activeSection === "home" && (
            <div className="flex flex-col gap-6">
              {/* Calm Welcome Greeting */}
              <section aria-labelledby="home-welcome-heading" className="pt-1">
                <h1
                  id="home-welcome-heading"
                  tabIndex={-1}
                  className="text-3xl font-bold tracking-tight text-[var(--lukas-text)] focus:outline-none sm:text-4xl"
                >
                  Hello there!
                </h1>
                <p className="mt-1.5 text-lg text-[var(--lukas-text-muted)]">
                  What can I help you with today?
                </p>
              </section>

              {/* Primary Centerpiece Action: Talk to Lukas */}
              <TalkToLukasButton
                state={talkState}
                isSpeechInputSupported={speechInput.isSupported}
                interimTranscript={speechInput.interimTranscript}
                errorMessage={speechInputError}
                lastCommandText={lastVoiceCommand}
                onActivateVoice={handleTalkToLukas}
                onSubmitTextCommand={(cmd) => void executeVoiceCommand(cmd)}
                onStopSpeaking={handleStopSpeaking}
              />

              {/* Four Large Vertically Arranged Task Actions */}
              <section
                aria-labelledby="campus-tasks-heading"
                className="flex flex-col gap-3"
              >
                <h2
                  id="campus-tasks-heading"
                  className="text-sm font-bold uppercase tracking-wider text-[var(--lukas-text-muted)]"
                >
                  Campus Actions
                </h2>

                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => navigateToSection("ask-campus")}
                    className="flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] px-5 py-4 text-left shadow-sm transition hover:border-[var(--lukas-primary)]"
                  >
                    <div>
                      <span className="block text-lg font-bold text-[var(--lukas-text)]">
                        Ask Campus
                      </span>
                      <span className="mt-0.5 block text-sm text-[var(--lukas-text-muted)]">
                        Find buildings, offices and facilities.
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className="text-xl font-semibold text-[var(--lukas-primary)]"
                    >
                      →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection("read-notice")}
                    className="flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] px-5 py-4 text-left shadow-sm transition hover:border-[var(--lukas-primary)]"
                  >
                    <div>
                      <span className="block text-lg font-bold text-[var(--lukas-text)]">
                        Read Notice
                      </span>
                      <span className="mt-0.5 block text-sm text-[var(--lukas-text-muted)]">
                        Read college notices and documents.
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className="text-xl font-semibold text-[var(--lukas-primary)]"
                    >
                      →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection("report-issue")}
                    className="flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] px-5 py-4 text-left shadow-sm transition hover:border-[var(--lukas-primary)]"
                  >
                    <div>
                      <span className="block text-lg font-bold text-[var(--lukas-text)]">
                        Report Accessibility Issue
                      </span>
                      <span className="mt-0.5 block text-sm text-[var(--lukas-text-muted)]">
                        Report barriers around your campus.
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className="text-xl font-semibold text-[var(--lukas-primary)]"
                    >
                      →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection("explore")}
                    className="flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] px-5 py-4 text-left shadow-sm transition hover:border-[var(--lukas-primary)]"
                  >
                    <div>
                      <span className="block text-lg font-bold text-[var(--lukas-text)]">
                        Explore Surroundings
                      </span>
                      <span className="mt-0.5 block text-sm text-[var(--lukas-text-muted)]">
                        Understand what&apos;s around you.
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className="text-xl font-semibold text-[var(--lukas-primary)]"
                    >
                      →
                    </span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {activeSection === "ask-campus" && (
            <AskCampusSection
              initialQuery={routedCampusQuery?.text}
              initialTriggerKey={routedCampusQuery?.key}
              isListening={speechInput.status === "listening"}
              isTranscribing={speechInput.isTranscribing}
              isSpeechInputSupported={speechInput.isSupported}
              isSpeaking={speechOutput.isSpeaking}
              isPaused={speechOutput.isPaused}
              isSpeechOutputSupported={speechOutput.isSupported}
              textScale={preferences.textScale}
              onStartVoiceQuestion={handleStartSectionVoice}
              onStopVoiceQuestion={() => speechInput.stopListening()}
              onProcessingStart={handleSectionProcessingStart}
              onResponseReady={handleSectionResponseReady}
              onError={handleSectionError}
              onListenText={handleListenText}
              onPauseOrResume={handlePauseOrResume}
              onStopSpeaking={handleStopSpeaking}
              onReturnHome={() => navigateToSection("home")}
            />
          )}

          {activeSection === "read-notice" && (
            <ReadNoticeSection
              isListening={speechInput.status === "listening"}
              isTranscribing={speechInput.isTranscribing}
              isSpeechInputSupported={speechInput.isSupported}
              isSpeaking={speechOutput.isSpeaking}
              isPaused={speechOutput.isPaused}
              isSpeechOutputSupported={speechOutput.isSupported}
              cameraReady={camera.status === "ready"}
              cameraError={camera.errorMessage}
              hasCapturedFrame={Boolean(camera.capturedImage)}
              textScale={preferences.textScale}
              onCaptureCameraDataUrl={handleCaptureCameraDataUrl}
              onStartCamera={() => camera.startCamera()}
              onStartVoiceQuestion={handleStartSectionVoice}
              onStopVoiceQuestion={() => speechInput.stopListening()}
              onProcessingStart={handleSectionProcessingStart}
              onResponseReady={handleSectionResponseReady}
              onError={handleSectionError}
              onListenText={handleListenText}
              onPauseOrResume={handlePauseOrResume}
              onStopSpeaking={handleStopSpeaking}
              onReturnHome={() => navigateToSection("home")}
            />
          )}

          {activeSection === "report-issue" && (
            <ReportIssueSection
              initialBarrierText={routedReportDraft?.text}
              initialTriggerKey={routedReportDraft?.key}
              isListening={speechInput.status === "listening"}
              isTranscribing={speechInput.isTranscribing}
              isSpeechInputSupported={speechInput.isSupported}
              isSpeaking={speechOutput.isSpeaking}
              isPaused={speechOutput.isPaused}
              isSpeechOutputSupported={speechOutput.isSupported}
              hasCapturedFrame={
                Boolean(camera.capturedImage) || camera.status === "ready"
              }
              textScale={preferences.textScale}
              onGetCapturedFrameDataUrl={handleCaptureCameraDataUrl}
              onStartVoiceInput={handleStartSectionVoice}
              onStopVoiceInput={() => speechInput.stopListening()}
              onProcessingStart={handleSectionProcessingStart}
              onResponseReady={handleSectionResponseReady}
              onError={handleSectionError}
              onReportCreated={(created) => {
                setReports((prev) => [created, ...prev]);
              }}
              onListenText={handleListenText}
              onPauseOrResume={handlePauseOrResume}
              onStopSpeaking={handleStopSpeaking}
              onReturnHome={() => navigateToSection("home")}
            />
          )}

          {activeSection === "explore" && (
            <ExploreSurroundingsSection
              stage={exploreStage}
              videoRef={camera.videoRef}
              cameraStatus={camera.status}
              cameraError={camera.errorMessage}
              availableCameras={camera.availableCameras}
              selectedDeviceId={camera.selectedDeviceId}
              hasMultipleCameras={camera.hasMultipleCameras}
              capturedImage={camera.capturedImage}
              isCapturing={camera.isCapturing}
              responseItem={responseItem}
              errorMessage={exploreError}
              isListening={speechInput.status === "listening"}
              isTranscribing={speechInput.isTranscribing}
              isSpeechInputSupported={speechInput.isSupported}
              isSpeaking={speechOutput.isSpeaking}
              isPaused={speechOutput.isPaused}
              isSpeechOutputSupported={speechOutput.isSupported}
              textScale={preferences.textScale}
              onStartCamera={handleStartExploreCamera}
              onAttachStream={camera.attachStream}
              onSelectCamera={(id) => camera.selectCamera(id)}
              onSwitchCamera={() => camera.switchCamera()}
              onCaptureAndDescribe={handleCaptureAndDescribe}
              onRunModeOnCaptured={handleRunModeOnCaptured}
              onScanAgain={handleScanAgain}
              onReturnHome={() => navigateToSection("home")}
              onStartVoiceFollowUp={handleStartSectionVoice}
              onStopVoiceInput={() => speechInput.stopListening()}
              onListenResponse={() => {
                if (responseItem) handleListenText(buildSpokenText(responseItem));
              }}
              onPauseOrResume={handlePauseOrResume}
              onStopSpeaking={handleStopSpeaking}
            />
          )}

          {activeSection === "my-reports" && (
            <MyReportsSection
              reports={reports}
              isLoading={reportsLoading}
              errorMsg={reportsError}
              isSpeaking={speechOutput.isSpeaking}
              isPaused={speechOutput.isPaused}
              isSpeechOutputSupported={speechOutput.isSupported}
              textScale={preferences.textScale}
              onRefresh={() => void fetchReports()}
              onSpeakReport={(spoken, label) => {
                setLastSpoken({ text: spoken, label });
                speechOutput.speak(spoken);
              }}
              onPauseOrResume={handlePauseOrResume}
              onStopSpeaking={handleStopSpeaking}
              onCreateNewReport={() => navigateToSection("report-issue")}
              onReturnHome={() => navigateToSection("home")}
            />
          )}

          {activeSection === "settings" && (
            <AccessibilityControls
              preferences={preferences}
              isSpeechOutputSupported={speechOutput.isSupported}
              voices={speechOutput.voices}
              availableLanguages={speechOutput.availableLanguages}
              selectedVoiceURI={speechOutput.selectedVoiceURI}
              cameraStatus={camera.status}
              microphoneStatus={speechInput.status}
              yoloStatus={yolo.status}
              onSelectVoiceURI={speechOutput.setSelectedVoiceURI}
              onTestVoice={() =>
                speechOutput.speak(
                  "Hello, I am Lukas, your accessible campus companion."
                )
              }
              onUpdatePreferences={updatePreferences}
              onReturnHome={() => navigateToSection("home")}
            />
          )}
        </main>
      </div>
    </div>
  );
}
