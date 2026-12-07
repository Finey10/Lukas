"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ActionControls } from "@/components/ActionControls";
import { AskFallbackInput } from "@/components/AskFallbackInput";
import { CameraPreview } from "@/components/CameraPreview";
import { HeaderLogo } from "@/components/HeaderLogo";
import { ResponsePanel } from "@/components/ResponsePanel";
import { ScreenReaderAnnouncer } from "@/components/ScreenReaderAnnouncer";
import { StatusIndicators } from "@/components/StatusIndicators";
import { useCamera } from "@/hooks/useCamera";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import type {
  AnalyzeErrorResponse,
  AnalyzeRequestPayload,
  AnalyzeSuccessResponse,
  AnnouncementMessage,
  LukasInteractionResult,
  LukasMode,
} from "@/types/lukas";

const MODE_OVERLAY_LABELS: Record<LukasMode, string> = {
  scan: "Scanning surroundings…",
  ask: "Answering your question…",
  read_text: "Reading visible text…",
};

export default function HomePage() {
  const camera = useCamera();
  const speechInput = useSpeechRecognition();
  const speechOutput = useSpeechSynthesis();

  const abortControllerRef = useRef<AbortController | null>(null);
  const announcementIdRef = useRef(0);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeMode, setActiveMode] = useState<LukasMode | null>(null);
  const [result, setResult] = useState<LukasInteractionResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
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

  const runVisionAnalysis = useCallback(
    async (mode: LukasMode, question?: string) => {
      if (isAnalyzing) return;

      speechOutput.stop();
      setActionError(null);

      const frame = camera.captureFrame();
      if (!frame) {
        const msg =
          "Camera frame is not ready yet. Please ensure camera permission is granted and try again.";
        setActionError(msg);
        announce(msg, "assertive");
        speechOutput.speak(msg);
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsAnalyzing(true);
      setActiveMode(mode);
      announce(MODE_OVERLAY_LABELS[mode], "polite");

      const payload: AnalyzeRequestPayload = {
        imageBase64: frame.imageBase64,
        mimeType: frame.mimeType,
        mode,
        question,
      };

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        const data = (await response.json()) as
          | AnalyzeSuccessResponse
          | AnalyzeErrorResponse;

        if (!response.ok || "error" in data) {
          const message =
            "error" in data
              ? data.error
              : "Lukas could not analyze this scene. Please try again.";
          setActionError(message);
          announce(message, "assertive");
          speechOutput.speak(message);
          return;
        }

        const nextResult: LukasInteractionResult = {
          id: `${Date.now()}`,
          mode: data.mode,
          description: data.description,
          question: data.question,
          model: data.model,
          timestamp: data.timestamp,
        };

        setResult(nextResult);
        announce(data.description, "assertive");
        speechOutput.speak(data.description);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        const message =
          "Network error while contacting Lukas AI. Check your connection and try again.";
        setActionError(message);
        announce(message, "assertive");
        speechOutput.speak(message);
      } finally {
        setIsAnalyzing(false);
        setActiveMode(null);
      }
    },
    [announce, camera, isAnalyzing, speechOutput]
  );

  const handleScanSurroundings = useCallback(() => {
    void runVisionAnalysis("scan");
  }, [runVisionAnalysis]);

  const handleReadText = useCallback(() => {
    void runVisionAnalysis("read_text");
  }, [runVisionAnalysis]);

  const handleAskLukasVoice = useCallback(() => {
    if (isAnalyzing) return;

    if (speechInput.status === "listening") {
      speechInput.stopListening();
      announce("Stopped listening.", "polite");
      return;
    }

    if (camera.status !== "ready") {
      const msg =
        "Camera must be active before asking Lukas about your surroundings.";
      setActionError(msg);
      announce(msg, "assertive");
      speechOutput.speak(msg);
      return;
    }

    if (!speechInput.isSupported) {
      const msg =
        "Voice recognition is not supported in this browser. Please type your question below.";
      setActionError(msg);
      announce(msg, "assertive");
      speechOutput.speak(msg);
      return;
    }

    setActionError(null);
    speechOutput.stop();
    announce("Listening for your question.", "polite");

    speechInput.startListening((transcript) => {
      void runVisionAnalysis("ask", transcript);
    });
  }, [
    announce,
    camera.status,
    isAnalyzing,
    runVisionAnalysis,
    speechInput,
    speechOutput,
  ]);

  const handleAskTypedQuestion = useCallback(
    (question: string) => {
      void runVisionAnalysis("ask", question);
    },
    [runVisionAnalysis]
  );

  const handleRepeatOrStop = useCallback(() => {
    if (!result) return;
    if (speechOutput.isSpeaking) {
      speechOutput.stop();
      announce("Stopped speaking.", "polite");
    } else {
      speechOutput.speak(result.description);
      announce("Repeating response.", "polite");
    }
  }, [announce, result, speechOutput]);

  const combinedError = actionError ?? speechInput.errorMessage;
  const canCapture = camera.status === "ready";
  const isListening = speechInput.status === "listening";

  return (
    <div className="min-h-dvh bg-[#050A18] text-slate-50">
      <ScreenReaderAnnouncer
        politeAnnouncement={politeAnnouncement}
        assertiveAnnouncement={assertiveAnnouncement}
      />

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8">
        <HeaderLogo />

        <StatusIndicators
          cameraStatus={camera.status}
          microphoneStatus={speechInput.status}
          onRetryCamera={() => void camera.startCamera()}
        />

        <main
          id="main-content"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
          <div className="lg:col-span-6">
            <CameraPreview
              videoRef={camera.videoRef}
              status={camera.status}
              facingMode={camera.facingMode}
              hasMultipleCameras={camera.hasMultipleCameras}
              errorMessage={camera.errorMessage}
              isAnalyzing={isAnalyzing}
              activeModeLabel={
                activeMode ? MODE_OVERLAY_LABELS[activeMode] : null
              }
              onRetryCamera={() => void camera.startCamera()}
              onSwitchCamera={() => void camera.switchCamera()}
            />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-6">
            <ActionControls
              canCapture={canCapture}
              isAnalyzing={isAnalyzing}
              activeMode={activeMode}
              isListening={isListening}
              interimTranscript={speechInput.interimTranscript}
              hasResponse={Boolean(result)}
              isSpeaking={speechOutput.isSpeaking}
              isSpeechOutputSupported={speechOutput.isSupported}
              onScanSurroundings={handleScanSurroundings}
              onAskLukasVoice={handleAskLukasVoice}
              onReadText={handleReadText}
              onRepeatOrStop={handleRepeatOrStop}
            />

            <AskFallbackInput
              canCapture={canCapture}
              isAnalyzing={isAnalyzing}
              isVoicePreferredFallback={
                speechInput.status === "unsupported" ||
                speechInput.status === "denied"
              }
              onSubmitQuestion={handleAskTypedQuestion}
            />

            <ResponsePanel
              result={result}
              isAnalyzing={isAnalyzing}
              activeMode={activeMode}
              errorMessage={combinedError}
              isSpeaking={speechOutput.isSpeaking}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
