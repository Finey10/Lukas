"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ResponsePlaybackControls } from "@frontend/components/ResponsePlaybackControls";
import type {
  CameraDeviceOption,
  CameraStatus,
  CapturedImage,
  ExploreStage,
  LukasMode,
  LukasResponseItem,
  TextScaleOption,
} from "@backend/types";

interface ExploreSurroundingsSectionProps {
  stage: ExploreStage;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  availableCameras: CameraDeviceOption[];
  selectedDeviceId: string;
  hasMultipleCameras: boolean;
  capturedImage: CapturedImage | null;
  isCapturing: boolean;
  responseItem: LukasResponseItem | null;
  errorMessage: string | null;
  isListening: boolean;
  isTranscribing: boolean;
  isSpeechInputSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isSpeechOutputSupported: boolean;
  textScale: TextScaleOption;
  onStartCamera: () => Promise<void>;
  onAttachStream: () => void;
  onSelectCamera: (deviceId: string) => Promise<void>;
  onSwitchCamera: () => Promise<void>;
  onCaptureAndDescribe: () => Promise<void>;
  onRunModeOnCaptured: (mode: LukasMode, question?: string) => Promise<void>;
  onScanAgain: () => Promise<void>;
  onReturnHome: () => void;
  onStartVoiceFollowUp: (onRecognized: (text: string) => void) => void;
  onStopVoiceInput: () => void;
  onListenResponse: () => void;
  onPauseOrResume: () => void;
  onStopSpeaking: () => void;
}

const TEXT_SCALE: Record<TextScaleOption, string> = {
  normal: "text-base sm:text-lg leading-relaxed",
  large: "text-lg sm:text-xl leading-relaxed",
  xl: "text-xl sm:text-2xl leading-relaxed",
};

export function ExploreSurroundingsSection({
  stage,
  videoRef,
  cameraStatus,
  cameraError,
  availableCameras,
  selectedDeviceId,
  hasMultipleCameras,
  capturedImage,
  isCapturing,
  responseItem,
  errorMessage,
  isListening,
  isTranscribing,
  isSpeechInputSupported,
  isSpeaking,
  isPaused,
  isSpeechOutputSupported,
  textScale,
  onStartCamera,
  onAttachStream,
  onSelectCamera,
  onSwitchCamera,
  onCaptureAndDescribe,
  onRunModeOnCaptured,
  onScanAgain,
  onReturnHome,
  onStartVoiceFollowUp,
  onStopVoiceInput,
  onListenResponse,
  onPauseOrResume,
  onStopSpeaking,
}: ExploreSurroundingsSectionProps) {
  const [followUpDraft, setFollowUpDraft] = useState("");
  const [showFollowUpForm, setShowFollowUpForm] = useState(false);

  // Sync camera stream element visibility seamlessly whenever stage mounts <video>
  useEffect(() => {
    if (cameraStatus === "ready" && stage === "camera-ready") {
      onAttachStream();
    }
  }, [cameraStatus, onAttachStream, stage]);

  function handleFollowUpSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = followUpDraft.trim();
    if (!trimmed) return;
    setFollowUpDraft("");
    void onRunModeOnCaptured("ask", trimmed);
  }

  function handleVoiceFollowUp() {
    if (isListening) {
      onStopVoiceInput();
      return;
    }
    onStartVoiceFollowUp((transcript) => {
      setFollowUpDraft(transcript);
      void onRunModeOnCaptured("ask", transcript);
    });
  }

  return (
    <section
      aria-labelledby="explore-heading"
      className="flex flex-col gap-5"
    >
      <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
              Guided Scene Assistant
            </p>
            <h2
              id="explore-heading"
              tabIndex={-1}
              className="mt-1 text-2xl font-bold text-[var(--lukas-text)] focus:outline-none"
            >
              Explore Surroundings
            </h2>
          </div>

          <button
            type="button"
            onClick={onReturnHome}
            className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
          >
            Return home
          </button>
        </div>

        {/* Stage 1: Ready to scan */}
        {stage === "ready" && (
          <div className="mt-5 flex flex-col gap-4">
            <p className={`${TEXT_SCALE[textScale]} text-[var(--lukas-text)]`}>
              Let&apos;s explore your surroundings. When you start the camera,
              point your phone slowly toward the area you want described.
            </p>

            {cameraError && (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] p-4 text-sm font-medium text-[var(--lukas-badge-error-text)]"
              >
                {cameraError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void onStartCamera()}
              disabled={cameraStatus === "initializing"}
              className="min-h-[60px] w-full rounded-2xl bg-[var(--lukas-primary)] px-6 py-4 text-lg font-bold text-[var(--lukas-primary-ink)] transition hover:bg-[var(--lukas-primary-hover)] disabled:opacity-60"
            >
              {cameraStatus === "initializing"
                ? "Starting Camera…"
                : "Start Camera"}
            </button>
          </div>
        )}

        {/* Stage 2 & 3: Camera ready -> Single Capture Image action */}
        {(stage === "camera-ready" || stage === "processing") && (
          <div className="mt-5 flex flex-col gap-4">
            <p
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-primary-soft)] px-4 py-3 text-sm font-semibold text-[var(--lukas-text)]"
            >
              {stage === "processing"
                ? "Analyzing your surroundings. Please wait."
                : "Camera is ready. Slowly point your phone towards the area you want me to describe, then activate Capture Image."}
            </p>

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[var(--lukas-border)] bg-black">
              {capturedImage && stage === "processing" ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={capturedImage.previewUrl}
                  alt="Captured frame being analyzed by Lukas"
                  className="h-full w-full object-cover"
                />
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  aria-label="Live camera preview"
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            {stage === "camera-ready" && (
              <div className="flex flex-col gap-3">
                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] p-3 text-sm font-medium text-[var(--lukas-badge-error-text)]"
                  >
                    {errorMessage}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void onCaptureAndDescribe()}
                  disabled={isCapturing || cameraStatus !== "ready"}
                  className="min-h-[68px] w-full rounded-2xl bg-[var(--lukas-primary)] px-6 py-4 text-xl font-bold text-[var(--lukas-primary-ink)] transition hover:bg-[var(--lukas-primary-hover)] disabled:opacity-60"
                >
                  {isCapturing ? "Capturing…" : "Capture Image"}
                </button>

                {(hasMultipleCameras || availableCameras.length > 0) && (
                  <details className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-3">
                    <summary className="cursor-pointer py-1 text-sm font-semibold text-[var(--lukas-text)]">
                      Camera options
                    </summary>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                      {availableCameras.length > 0 && (
                        <>
                          <label
                            htmlFor="explore-camera-select"
                            className="text-xs font-semibold text-[var(--lukas-text-muted)]"
                          >
                            Camera source
                          </label>
                          <select
                            id="explore-camera-select"
                            value={selectedDeviceId}
                            onChange={(e) =>
                              void onSelectCamera(e.target.value)
                            }
                            className="min-h-[44px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                          >
                            {availableCameras.map((cam) => (
                              <option key={cam.deviceId} value={cam.deviceId}>
                                {cam.label}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                      {hasMultipleCameras && (
                        <button
                          type="button"
                          onClick={() => void onSwitchCamera()}
                          className="min-h-[44px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-3.5 py-2 text-sm font-semibold text-[var(--lukas-text)]"
                        >
                          Switch Camera
                        </button>
                      )}
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        )}

        {/* Stage 5: Results */}
        {stage === "results" && (
          <div className="mt-5 flex flex-col gap-4">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] p-4 text-sm font-medium text-[var(--lukas-badge-error-text)]"
              >
                {errorMessage}
              </div>
            )}

            {responseItem && (
              <article
                aria-live="polite"
                className="flex flex-col gap-4 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-5"
              >
                <p
                  className={`${TEXT_SCALE[textScale]} font-medium text-[var(--lukas-text)]`}
                >
                  {responseItem.description}
                </p>

                {responseItem.caution && (
                  <p
                    role="note"
                    className="rounded-xl border border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] px-4 py-3 text-sm font-medium text-[var(--lukas-badge-warn-text)]"
                  >
                    Note: {responseItem.caution}
                  </p>
                )}

                {responseItem.detectedText &&
                  responseItem.detectedText.length > 0 && (
                    <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-3">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                        Text seen in frame
                      </h3>
                      <p className="mt-1 text-sm text-[var(--lukas-text)]">
                        {responseItem.detectedText.join(" · ")}
                      </p>
                    </div>
                  )}

                <ResponsePlaybackControls
                  hasContent={true}
                  isSpeaking={isSpeaking}
                  isPaused={isPaused}
                  isSpeechSupported={isSpeechOutputSupported}
                  onListen={onListenResponse}
                  onPauseOrResume={onPauseOrResume}
                  onStop={onStopSpeaking}
                  onAskFollowUp={() => setShowFollowUpForm((prev) => !prev)}
                  followUpLabel="Ask a follow-up"
                />
              </article>
            )}

            {showFollowUpForm && capturedImage && (
              <form
                onSubmit={handleFollowUpSubmit}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4"
              >
                <label
                  htmlFor="explore-followup-input"
                  className="text-sm font-semibold text-[var(--lukas-text)]"
                >
                  Ask a question about this captured view
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="explore-followup-input"
                    type="text"
                    value={followUpDraft}
                    onChange={(e) => setFollowUpDraft(e.target.value)}
                    placeholder="Example: What is to my left?"
                    className="min-h-[48px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-base text-[var(--lukas-text)]"
                  />
                  <button
                    type="submit"
                    disabled={!followUpDraft.trim()}
                    className="min-h-[48px] rounded-xl bg-[var(--lukas-primary)] px-5 py-2 text-base font-bold text-[var(--lukas-primary-ink)] disabled:opacity-50"
                  >
                    Ask
                  </button>
                  {isSpeechInputSupported && (
                    <button
                      type="button"
                      onClick={handleVoiceFollowUp}
                      disabled={isTranscribing}
                      className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)]"
                    >
                      {isListening
                        ? "Stop"
                        : isTranscribing
                        ? "Listening…"
                        : "Speak Question"}
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void onScanAgain()}
                className="min-h-[54px] flex-1 rounded-2xl bg-[var(--lukas-primary)] px-5 py-3 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)]"
              >
                Scan again
              </button>

              {capturedImage && (
                <button
                  type="button"
                  onClick={() => void onRunModeOnCaptured("read_text")}
                  className="min-h-[54px] rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-5 py-3 text-base font-semibold text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
                >
                  Read visible text
                </button>
              )}

              <button
                type="button"
                onClick={onReturnHome}
                className="min-h-[54px] rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-5 py-3 text-base font-semibold text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
              >
                Return home
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
