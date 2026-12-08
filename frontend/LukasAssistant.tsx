"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityControls } from "@frontend/components/AccessibilityControls";
import { CameraView } from "@frontend/components/CameraView";
import { HeaderLogo } from "@frontend/components/HeaderLogo";
import LiquidEther from "@frontend/components/LiquidEther";
import { ResponsePanel } from "@frontend/components/ResponsePanel";
import { ScanButton } from "@frontend/components/ScanButton";
import { ScreenReaderAnnouncer } from "@frontend/components/ScreenReaderAnnouncer";
import { StatusIndicators } from "@frontend/components/StatusIndicators";
import { VoiceButton } from "@frontend/components/VoiceButton";
import { useCamera } from "@frontend/hooks/useCamera";
import { useSpeechRecognition } from "@frontend/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@frontend/hooks/useSpeechSynthesis";
import { useYoloDetector } from "@frontend/hooks/useYoloDetector";
import type {
  AccessibilityPreferences,
  AnalysisIntent,
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
  AnnouncementMessage,
  LukasMode,
  LukasResponseItem,
  ResponsePanelState,
  VoiceInteractionStage,
} from "@backend/types";

const MODE_TO_INTENT: Record<LukasMode, AnalysisIntent> = {
  scan: "SCAN_SURROUNDINGS",
  read_text: "READ_TEXT",
  ask: "ASK_LUKAS",
};

const LOADING_OVERLAY_LABELS: Record<LukasMode, string> = {
  scan: "Thinking… Analyzing surroundings",
  ask: "Thinking… Answering your question",
  read_text: "Thinking… Reading visible text",
};

const REQUEST_TIMEOUT_MS = 30_000;
const LIQUID_ETHER_COLORS = ["#5E1921", "#C8AD7F", "#2B1917"];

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

export default function HomePage() {
  const camera = useCamera();
  const speechInput = useSpeechRecognition();
  const speechOutput = useSpeechSynthesis();
  const yolo = useYoloDetector();

  const abortControllerRef = useRef<AbortController | null>(null);
  const isRequestInFlightRef = useRef(false);
  const announcementIdRef = useRef(0);
  const lastAttemptRef = useRef<{ mode: LukasMode; question?: string } | null>(
    null
  );

  const [panelState, setPanelState] = useState<ResponsePanelState>("empty");
  const [loadingMode, setLoadingMode] = useState<LukasMode | null>(null);
  const [responseItem, setResponseItem] = useState<LukasResponseItem | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [questionDraft, setQuestionDraft] = useState("");
  const [isRecognizedDraft, setIsRecognizedDraft] = useState(false);

  const [preferences, setPreferences] = useState<AccessibilityPreferences>({
    autoSpeak: true,
    textScale: "normal",
    highContrastBorders: false,
  });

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

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const speakIfEnabled = useCallback(
    (text: string) => {
      if (preferences.autoSpeak && speechOutput.isSupported) {
        speechOutput.speak(text);
      }
    },
    [preferences.autoSpeak, speechOutput]
  );

  const handleStartCamera = useCallback(async () => {
    announce("Starting camera.", "polite");
    await camera.startCamera();
  }, [announce, camera]);

  const handleStopCamera = useCallback(() => {
    camera.stopCamera();
    announce("Camera stopped.", "polite");
  }, [announce, camera]);

  const handleCaptureImage = useCallback(async () => {
    if (isRequestInFlightRef.current) return;

    if (camera.status !== "ready") {
      const msg = "Start the camera before capturing an image.";
      setPanelState("error");
      setErrorMessage(msg);
      announce(msg, "assertive");
      speakIfEnabled(msg);
      return;
    }

    const captured = await camera.captureImage();
    if (!captured) {
      const msg = "Unable to capture a camera frame right now. Please try again.";
      setPanelState("error");
      setErrorMessage(msg);
      announce(msg, "assertive");
      speakIfEnabled(msg);
      return;
    }

    setErrorMessage(null);
    announce("Image captured as compressed JPEG preview.", "polite");
  }, [announce, camera, speakIfEnabled]);

  const handleRetakeImage = useCallback(async () => {
    if (isRequestInFlightRef.current) return;
    await camera.retakeImage();
    announce("Captured preview cleared. Ready to retake image.", "polite");
  }, [announce, camera]);

  const runAnalysisRequest = useCallback(
    async (mode: LukasMode, customQuestion?: string) => {
      if (isRequestInFlightRef.current) return;
      isRequestInFlightRef.current = true;

      lastAttemptRef.current = { mode, question: customQuestion };
      speechOutput.stop();
      speechInput.clearError();
      setErrorMessage(null);

      try {
        // Always use the latest captured image, or capture one if camera is live
        let captured = camera.capturedImage;
        if (!captured) {
          if (camera.status !== "ready") {
            const msg =
              "Camera preview is not ready yet. Start the camera or capture an image first.";
            setPanelState("error");
            setErrorMessage(msg);
            announce(msg, "assertive");
            speakIfEnabled(msg);
            return;
          }
          captured = await camera.captureImage();
        }

        if (!captured) {
          const msg =
            "Unable to capture a camera frame right now. Please try again.";
          setPanelState("error");
          setErrorMessage(msg);
          announce(msg, "assertive");
          speakIfEnabled(msg);
          return;
        }

        setPanelState("loading");
        setLoadingMode(mode);
        announce(LOADING_OVERLAY_LABELS[mode], "polite");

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
            blobToDataUrl(captured.blob),
            yolo.detectFromBlob(captured.blob),
          ]);
          const intent = MODE_TO_INTENT[mode];

          const response = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image: imageDataUrl,
              intent,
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
                : "Lukas AI received an unexpected server response. Please try again.";
            setPanelState("error");
            setErrorMessage(message);
            announce(message, "assertive");
            speakIfEnabled(message);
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
          setPanelState("success");

          const spoken = buildSpokenText(nextItem);
          announce(spoken, "assertive");
          speakIfEnabled(spoken);
        } catch (err) {
          if ((err as Error)?.name === "AbortError" && !timedOut) {
            return;
          }
          const message = timedOut
            ? "The analysis request timed out. Please check your connection and try again."
            : "Network error while contacting Lukas AI. Check your connection and try again.";
          setPanelState("error");
          setErrorMessage(message);
          announce(message, "assertive");
          speakIfEnabled(message);
        } finally {
          window.clearTimeout(timeoutId);
          setLoadingMode(null);
        }
      } finally {
        isRequestInFlightRef.current = false;
      }
    },
    [announce, camera, speakIfEnabled, speechInput, speechOutput, yolo]
  );

  const handleScanSurroundings = useCallback(() => {
    void runAnalysisRequest("scan");
  }, [runAnalysisRequest]);

  const handleReadText = useCallback(() => {
    void runAnalysisRequest("read_text");
  }, [runAnalysisRequest]);

  const handleVoiceAsk = useCallback(() => {
    if (isRequestInFlightRef.current) return;

    if (speechInput.status === "listening") {
      speechInput.stopListening();
      announce("Stopped listening.", "polite");
      return;
    }

    if (!speechInput.isSupported) {
      const msg =
        "Speech recognition is not supported in this browser. Type your question in the text box below.";
      announce(msg, "assertive");
      speakIfEnabled(msg);
      return;
    }

    speechOutput.stop();
    speechInput.clearError();
    setErrorMessage(null);
    setIsRecognizedDraft(false);
    announce("Listening for your question.", "polite");

    speechInput.startListening({
      onInterim: (interim) => {
        setQuestionDraft(interim);
      },
      onFinal: (transcript) => {
        setQuestionDraft(transcript);
        setIsRecognizedDraft(true);
        announce(
          `Recognized question: ${transcript}. Review or edit it below, then tap Send Question.`,
          "polite"
        );
      },
    });
  }, [announce, speakIfEnabled, speechInput, speechOutput]);

  const handleQuestionSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmed = questionDraft.trim();
      if (!trimmed || isRequestInFlightRef.current) return;
      setQuestionDraft("");
      setIsRecognizedDraft(false);
      void runAnalysisRequest("ask", trimmed);
    },
    [questionDraft, runAnalysisRequest]
  );

  const handleRetryLastAttempt = useCallback(() => {
    const last = lastAttemptRef.current;
    if (last) {
      void runAnalysisRequest(last.mode, last.question);
    } else {
      void runAnalysisRequest("scan");
    }
  }, [runAnalysisRequest]);

  const handleRepeatResponse = useCallback(() => {
    if (!responseItem) return;
    speechOutput.speak(buildSpokenText(responseItem));
    announce("Repeating scene description.", "polite");
  }, [announce, responseItem, speechOutput]);

  const handleStopSpeaking = useCallback(() => {
    speechOutput.stop();
    announce("Stopped voice playback.", "polite");
  }, [announce, speechOutput]);

  const handleRepeatOrStop = useCallback(() => {
    if (speechOutput.isSpeaking) {
      handleStopSpeaking();
    } else {
      handleRepeatResponse();
    }
  }, [handleRepeatResponse, handleStopSpeaking, speechOutput.isSpeaking]);

  const handleTestVoice = useCallback(() => {
    speechOutput.speak(
      "Hello, I am Lukas. I am ready to help describe your surroundings."
    );
    announce("Testing selected speech voice.", "polite");
  }, [announce, speechOutput]);

  const handleClearError = useCallback(() => {
    setErrorMessage(null);
    speechInput.clearError();
    speechOutput.clearSpeechError();
    setPanelState(responseItem ? "success" : "empty");
  }, [responseItem, speechInput, speechOutput]);

  const isLoading = panelState === "loading";
  const isListening = speechInput.status === "listening";
  const isTranscribing = speechInput.isTranscribing;
  const isCameraReady = camera.status === "ready";
  const speechInputActionError =
    speechInput.status === "denied" || speechInput.status === "error"
      ? speechInput.errorMessage
      : null;

  const effectiveError = errorMessage ?? speechOutput.speechError;
  const interactionStage: VoiceInteractionStage = isListening
    ? "listening"
    : isLoading || isTranscribing
    ? "thinking"
    : speechOutput.isSpeaking
    ? "speaking"
    : panelState === "error" ||
      Boolean(speechInputActionError) ||
      Boolean(speechOutput.speechError)
    ? "error"
    : "idle";

  return (
    <div className="relative min-h-dvh bg-[#110E0D] text-[#F4EFE6]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        style={{ width: "100%", height: "100%", minHeight: 600 }}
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

      <ScreenReaderAnnouncer
        politeAnnouncement={politeAnnouncement}
        assertiveAnnouncement={assertiveAnnouncement}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8">
        <HeaderLogo />

        <StatusIndicators
          cameraStatus={camera.status}
          microphoneStatus={speechInput.status}
          yoloStatus={yolo.status}
          interactionStage={interactionStage}
          onStartCamera={() => void handleStartCamera()}
        />

        <main
          id="main-content"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
          {/* Left / Top Column: Camera Preview + Capture / Retake / Start / Stop */}
          <div className="lg:col-span-6">
            <CameraView
              videoRef={camera.videoRef}
              status={camera.status}
              facingMode={camera.facingMode}
              hasMultipleCameras={camera.hasMultipleCameras}
              availableCameras={camera.availableCameras}
              selectedDeviceId={camera.selectedDeviceId}
              errorMessage={camera.errorMessage}
              capturedImage={camera.capturedImage}
              isCapturing={camera.isCapturing}
              isLoading={isLoading}
              loadingLabel={
                loadingMode
                  ? LOADING_OVERLAY_LABELS[loadingMode]
                  : "Thinking… Analyzing surroundings"
              }
              highContrastBorders={preferences.highContrastBorders}
              onStartCamera={() => void handleStartCamera()}
              onStopCamera={handleStopCamera}
              onSwitchCamera={() => void camera.switchCamera()}
              onSelectCamera={(deviceId) => {
                announce("Switching camera source.", "polite");
                void camera.selectCamera(deviceId);
              }}
              onCaptureImage={() => void handleCaptureImage()}
              onRetakeImage={() => void handleRetakeImage()}
            />
          </div>

          {/* Right / Bottom Column: Controls, Question Review/Fallback, Response Panel, Accessibility */}
          <div className="flex flex-col gap-5 lg:col-span-6">
            <section
              id="action-controls"
              tabIndex={-1}
              aria-labelledby="controls-section-heading"
              className="flex flex-col gap-3 focus:outline-none"
            >
              <h2
                id="controls-section-heading"
                className="text-base font-semibold tracking-wide text-[#F4EFE6]"
              >
                Voice &amp; Vision Controls
              </h2>

              <ScanButton
                variant="scan"
                isLoading={isLoading && loadingMode === "scan"}
                disabled={isLoading || isListening}
                highContrastBorders={preferences.highContrastBorders}
                onClick={handleScanSurroundings}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <VoiceButton
                  isListening={isListening}
                  isTranscribing={isTranscribing}
                  isThinking={isLoading && loadingMode === "ask"}
                  isUnsupported={!speechInput.isSupported}
                  disabled={isLoading}
                  interimTranscript={speechInput.interimTranscript}
                  highContrastBorders={preferences.highContrastBorders}
                  onClick={handleVoiceAsk}
                />

                <ScanButton
                  variant="read_text"
                  isLoading={isLoading && loadingMode === "read_text"}
                  disabled={isLoading || isListening}
                  highContrastBorders={preferences.highContrastBorders}
                  onClick={handleReadText}
                />
              </div>

              {/* Speech Input Error & Retry Strip */}
              {speechInputActionError && (
                <div
                  role="alert"
                  className="flex flex-col gap-2.5 rounded-2xl border border-[#C8AD7F]/45 bg-[#5E1921]/45 p-3.5 text-sm text-[#F4EFE6] backdrop-blur-md"
                >
                  <p className="font-medium leading-relaxed text-[#F4EFE6]">
                    {speechInputActionError}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {speechInput.isSupported && (
                      <button
                        type="button"
                        onClick={handleVoiceAsk}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#C8AD7F]/55 bg-[#5E1921] px-4 py-2 text-sm font-semibold text-[#F4EFE6] transition hover:border-[#C8AD7F] hover:bg-[#6D1E27] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
                      >
                        Retry Microphone
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => speechInput.clearError()}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#C8AD7F]/30 bg-[#110E0D]/70 px-4 py-2 text-sm font-medium text-[#F4EFE6] transition hover:border-[#C8AD7F] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Recognized Question Preview / Editable Input + Fallback */}
              <form
                onSubmit={handleQuestionSubmit}
                aria-label="Review, edit, or type a question for Lukas"
                className={`rounded-2xl border bg-[#1B1614]/92 p-4 shadow-[0_14px_34px_rgba(0,0,0,0.35)] backdrop-blur-md ${
                  isRecognizedDraft
                    ? "border-[#C8AD7F] shadow-[0_0_24px_rgba(200,173,127,0.18)]"
                    : preferences.highContrastBorders
                    ? "border-2 border-[#D6BE96]"
                    : "border-[#C8AD7F]/25"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="lukas-question-input"
                    className="block text-sm font-medium text-[#F4EFE6]"
                  >
                    {isListening
                      ? "Listening — speech appears below:"
                      : isRecognizedDraft
                      ? "Recognized question — review or edit before sending:"
                      : speechInput.status === "unsupported" ||
                        speechInput.status === "denied"
                      ? "Type a question for Lukas (voice input unavailable):"
                      : "Your question (speak with Ask Lukas or type below):"}
                  </label>

                  {isRecognizedDraft && (
                    <span className="rounded-full border border-[#C8AD7F] bg-[#C8AD7F] px-2.5 py-0.5 text-xs font-semibold text-[#110E0D]">
                      Ready to Send
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="lukas-question-input"
                    type="text"
                    value={questionDraft}
                    onChange={(e) => {
                      setQuestionDraft(e.target.value);
                      if (e.target.value.trim().length === 0) {
                        setIsRecognizedDraft(false);
                      }
                    }}
                    placeholder="Example: Is there a chair ahead?"
                    maxLength={500}
                    disabled={isLoading}
                    className="min-h-[48px] w-full rounded-xl border border-[#C8AD7F]/30 bg-[#110E0D] px-3.5 py-2 text-base text-[#F4EFE6] placeholder:text-[#C2B8A3]/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 disabled:opacity-50"
                  />

                  <div className="flex shrink-0 gap-2">
                    <button
                      type="submit"
                      disabled={
                        isLoading ||
                        isListening ||
                        questionDraft.trim().length === 0
                      }
                      className="min-h-[48px] flex-1 rounded-xl border border-[#C8AD7F]/55 bg-[#5E1921] px-5 py-2 text-base font-semibold text-[#F4EFE6] transition hover:border-[#C8AD7F] hover:bg-[#6D1E27] disabled:cursor-not-allowed disabled:border-[#C8AD7F]/15 disabled:bg-[#241D1A]/60 disabled:text-[#C2B8A3]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 sm:flex-initial"
                    >
                      Send Question
                    </button>

                    {questionDraft.length > 0 && !isListening && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuestionDraft("");
                          setIsRecognizedDraft(false);
                        }}
                        disabled={isLoading}
                        className="min-h-[48px] rounded-xl border border-[#C8AD7F]/30 bg-[#110E0D] px-3.5 py-2 text-sm font-medium text-[#F4EFE6] transition hover:border-[#C8AD7F] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {!isCameraReady && !camera.capturedImage && (
                  <p className="mt-2 text-xs text-[#C2B8A3]">
                    Tip: Start the camera for live capture before scanning or
                    sending a question.
                  </p>
                )}
              </form>
            </section>

            <ResponsePanel
              panelState={panelState}
              responseItem={responseItem}
              loadingMode={loadingMode}
              errorMessage={effectiveError}
              isSpeaking={speechOutput.isSpeaking}
              isSpeechOutputSupported={speechOutput.isSupported}
              textScale={preferences.textScale}
              highContrastBorders={preferences.highContrastBorders}
              onRepeatResponse={handleRepeatResponse}
              onStopSpeaking={handleStopSpeaking}
              onRetryAction={handleRetryLastAttempt}
              onClearError={handleClearError}
            />

            <AccessibilityControls
              preferences={preferences}
              canRepeatResponse={
                panelState === "success" && responseItem !== null
              }
              isSpeaking={speechOutput.isSpeaking}
              isSpeechOutputSupported={speechOutput.isSupported}
              voices={speechOutput.voices}
              selectedVoiceURI={speechOutput.selectedVoiceURI}
              onSelectVoiceURI={speechOutput.setSelectedVoiceURI}
              onTestVoice={handleTestVoice}
              onToggleAutoSpeak={() =>
                setPreferences((prev) => ({
                  ...prev,
                  autoSpeak: !prev.autoSpeak,
                }))
              }
              onChangeTextScale={(textScale) =>
                setPreferences((prev) => ({ ...prev, textScale }))
              }
              onToggleHighContrastBorders={() =>
                setPreferences((prev) => ({
                  ...prev,
                  highContrastBorders: !prev.highContrastBorders,
                }))
              }
              onRepeatOrStop={handleRepeatOrStop}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
