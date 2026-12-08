"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ResponsePlaybackControls } from "@frontend/components/ResponsePlaybackControls";
import type {
  NoticeConfidence,
  NoticeFollowUpResponse,
  StructuredNotice,
  TextScaleOption,
} from "@backend/types";

interface ReadNoticeSectionProps {
  isListening: boolean;
  isTranscribing: boolean;
  isSpeechInputSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isSpeechOutputSupported: boolean;
  cameraReady: boolean;
  cameraError: string | null;
  hasCapturedFrame: boolean;
  textScale: TextScaleOption;
  onCaptureCameraDataUrl: () => Promise<string | null>;
  onStartCamera: () => Promise<void>;
  onStartVoiceQuestion: (onRecognized: (text: string) => void) => void;
  onStopVoiceQuestion: () => void;
  onProcessingStart: () => void;
  onResponseReady: (spokenText: string, label: string) => void;
  onError: (msg: string) => void;
  onListenText: (text: string) => void;
  onPauseOrResume: () => void;
  onStopSpeaking: () => void;
  onReturnHome: () => void;
}

const SCALE_TEXT: Record<TextScaleOption, string> = {
  normal: "text-base sm:text-lg leading-relaxed",
  large: "text-lg sm:text-xl leading-relaxed",
  xl: "text-xl sm:text-2xl leading-relaxed",
};

const CONFIDENCE_STYLES: Record<NoticeConfidence, string> = {
  high: "border-[var(--lukas-badge-verified-border)] bg-[var(--lukas-badge-verified-bg)] text-[var(--lukas-badge-verified-text)]",
  medium:
    "border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] text-[var(--lukas-badge-warn-text)]",
  low: "border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] text-[var(--lukas-badge-error-text)]",
};

const CONFIDENCE_LABELS: Record<NoticeConfidence, string> = {
  high: "Clear Notice",
  medium: "Medium Clarity",
  low: "Low Clarity — Verify Details",
};

const QUICK_FOLLOWUPS = [
  "What is the registration deadline?",
  "Where is the venue?",
  "What are the important instructions?",
];

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read selected image."));
    };
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.readAsDataURL(file);
  });
}

export function ReadNoticeSection({
  isListening,
  isTranscribing,
  isSpeechInputSupported,
  isSpeaking,
  isPaused,
  isSpeechOutputSupported,
  cameraReady,
  cameraError,
  hasCapturedFrame,
  textScale,
  onCaptureCameraDataUrl,
  onStartCamera,
  onStartVoiceQuestion,
  onStopVoiceQuestion,
  onProcessingStart,
  onResponseReady,
  onError,
  onListenText,
  onPauseOrResume,
  onStopSpeaking,
  onReturnHome,
}: ReadNoticeSectionProps) {
  const [notice, setNotice] = useState<StructuredNotice | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAskingFollowUp, setIsAskingFollowUp] = useState(false);
  const [followUpQuestion, setFollowUpQuestion] = useState("");
  const [followUpReply, setFollowUpReply] =
    useState<NoticeFollowUpResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewLabel, setPreviewLabel] = useState<string | null>(null);
  const followUpInputRef = useRef<HTMLInputElement | null>(null);

  async function extractNoticeFromDataUrl(dataUrl: string, sourceDesc: string) {
    setIsExtracting(true);
    setErrorMsg(null);
    setFollowUpReply(null);
    setPreviewLabel(sourceDesc);
    onProcessingStart();

    try {
      const res = await fetch("/api/notice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "extract", image: dataUrl }),
      });

      const data = (await res.json()) as {
        notice?: StructuredNotice;
        error?: string;
      };

      if (!res.ok || !data.notice) {
        const msg =
          data.error ?? "Unable to extract details from this notice image.";
        setErrorMsg(msg);
        onError(msg);
        return;
      }

      setNotice(data.notice);
      const summarySpeech = data.notice.uncertaintyNote
        ? `${data.notice.spokenSummary} Note: ${data.notice.uncertaintyNote}`
        : data.notice.spokenSummary;
      onResponseReady(summarySpeech, "Campus notice summary");
    } catch {
      const msg = "Network error while reading the notice image.";
      setErrorMsg(msg);
      onError(msg);
    } finally {
      setIsExtracting(false);
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      await extractNoticeFromDataUrl(dataUrl, `Uploaded file: ${file.name}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not load selected image.";
      setErrorMsg(msg);
      onError(msg);
    } finally {
      e.target.value = "";
    }
  }

  async function handleCaptureAndRead() {
    setErrorMsg(null);
    const dataUrl = await onCaptureCameraDataUrl();
    if (!dataUrl) {
      const msg =
        "No camera frame available yet. Start the camera or upload a notice photo.";
      setErrorMsg(msg);
      onError(msg);
      return;
    }
    await extractNoticeFromDataUrl(dataUrl, "Captured from camera");
  }

  async function submitFollowUp(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || !notice || isAskingFollowUp) return;

    setIsAskingFollowUp(true);
    setErrorMsg(null);
    onProcessingStart();

    try {
      const res = await fetch("/api/notice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "followup",
          question: trimmed,
          notice,
        }),
      });

      const data = (await res.json()) as NoticeFollowUpResponse & {
        error?: string;
      };

      if (!res.ok || data.error) {
        const msg = data.error ?? "Could not answer follow-up question.";
        setErrorMsg(msg);
        onError(msg);
        return;
      }

      setFollowUpReply(data);
      const speech = data.uncertaintyNote
        ? `${data.answer} ${data.uncertaintyNote}`
        : data.answer;
      onResponseReady(speech, "Notice follow-up answer");
    } catch {
      const msg = "Network error while answering your follow-up question.";
      setErrorMsg(msg);
      onError(msg);
    } finally {
      setIsAskingFollowUp(false);
    }
  }

  function handleFollowUpVoice() {
    if (isListening) {
      onStopVoiceQuestion();
      return;
    }
    onStartVoiceQuestion((transcript) => {
      setFollowUpQuestion(transcript);
      void submitFollowUp(transcript);
    });
  }

  function handleClearNotice() {
    setNotice(null);
    setFollowUpReply(null);
    setFollowUpQuestion("");
    setErrorMsg(null);
    setPreviewLabel(null);
  }

  function handleFollowUpSubmit(e: FormEvent) {
    e.preventDefault();
    void submitFollowUp(followUpQuestion);
  }

  const noticeSummarySpeech = notice
    ? notice.uncertaintyNote
      ? `${notice.spokenSummary} Note: ${notice.uncertaintyNote}`
      : notice.spokenSummary
    : "";

  return (
    <section
      aria-labelledby="read-notice-heading"
      className="flex flex-col gap-5"
    >
      <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
              Understand Notices
            </p>
            <h2
              id="read-notice-heading"
              tabIndex={-1}
              className="mt-1 text-2xl font-bold text-[var(--lukas-text)] focus:outline-none"
            >
              Read Notice
            </h2>
            <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
              Upload or capture a college notice, circular, or timetable to hear
              dates, venues, deadlines, and instructions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {notice && (
              <button
                type="button"
                onClick={handleClearNotice}
                className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)]"
              >
                Scan New Notice
              </button>
            )}
            <button
              type="button"
              onClick={onReturnHome}
              className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
            >
              Return home
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          <div className="flex flex-col gap-2 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
            <label
              htmlFor="notice-file-upload"
              className="text-sm font-semibold text-[var(--lukas-text)]"
            >
              Upload Notice Photo (JPEG, PNG, WebP)
            </label>
            <input
              id="notice-file-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={isExtracting}
              onChange={handleFileUpload}
              className="block w-full min-h-[48px] cursor-pointer rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-3 py-2 text-sm text-[var(--lukas-text)] file:mr-3 file:min-h-[36px] file:rounded-lg file:border-0 file:bg-[var(--lukas-primary)] file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-[var(--lukas-primary-ink)] disabled:opacity-50"
            />
          </div>

          <div className="flex flex-col gap-2 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
            <span className="text-sm font-semibold text-[var(--lukas-text)]">
              Or use your device camera
            </span>
            {cameraReady || hasCapturedFrame ? (
              <button
                type="button"
                onClick={handleCaptureAndRead}
                disabled={isExtracting}
                className="min-h-[52px] w-full rounded-xl bg-[var(--lukas-primary)] px-4 py-3 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
              >
                {isExtracting
                  ? "Reading Notice…"
                  : hasCapturedFrame
                    ? "Read Captured Frame as Notice"
                    : "Capture & Read Notice"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onStartCamera()}
                disabled={isExtracting}
                className="min-h-[52px] w-full rounded-xl border border-[var(--lukas-primary)] bg-[var(--lukas-surface)] px-4 py-3 text-base font-bold text-[var(--lukas-primary)] hover:bg-[var(--lukas-primary-soft)] disabled:opacity-50"
              >
                Start Camera for Notice Scan
              </button>
            )}
            {cameraError && (
              <p
                role="alert"
                className="mt-1 text-sm font-medium text-[var(--lukas-badge-error-text)]"
              >
                {cameraError}
              </p>
            )}
          </div>
        </div>

        {previewLabel && (
          <p className="mt-3 text-xs text-[var(--lukas-text-muted)]">
            Source: {previewLabel}
          </p>
        )}

        {isExtracting && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-primary-soft)] px-4 py-3 text-sm font-semibold text-[var(--lukas-text)]"
          >
            Reading notice text and extracting dates, venue, and
            instructions…
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] px-4 py-3 text-sm font-medium text-[var(--lukas-badge-error-text)]"
          >
            {errorMsg}
          </div>
        )}
      </div>

      {notice && (
        <>
          <article
            className="flex flex-col gap-4 rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm"
            aria-label="Extracted notice summary and details"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-[var(--lukas-text)]">
                {notice.title ?? "Campus Notice Summary"}
              </h3>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                  CONFIDENCE_STYLES[notice.confidence]
                }`}
              >
                {CONFIDENCE_LABELS[notice.confidence]}
              </span>
            </div>

            {notice.uncertaintyNote && (
              <div
                role="status"
                className="rounded-xl border border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] px-4 py-3 text-sm text-[var(--lukas-badge-warn-text)]"
              >
                <strong className="font-bold">Notice Clarity Alert: </strong>
                {notice.uncertaintyNote}
              </div>
            )}

            <p className={`text-[var(--lukas-text)] ${SCALE_TEXT[textScale]}`}>
              {notice.spokenSummary}
            </p>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                  Event / Topic
                </dt>
                <dd className="mt-1 text-sm text-[var(--lukas-text)]">
                  {notice.eventDescription ?? "Not stated on notice"}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                  Date &amp; Time
                </dt>
                <dd className="mt-1 text-sm text-[var(--lukas-text)]">
                  {[notice.date, notice.time].filter(Boolean).join(" · ") ||
                    "Not stated on notice"}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                  Venue
                </dt>
                <dd className="mt-1 text-sm text-[var(--lukas-text)]">
                  {notice.venue ?? "Not stated on notice"}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                  Registration Deadline
                </dt>
                <dd className="mt-1 text-sm text-[var(--lukas-text)]">
                  {notice.registrationDeadline ?? "Not stated on notice"}
                </dd>
              </div>
              {notice.contactInfo && (
                <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-3 sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                    Contact
                  </dt>
                  <dd className="mt-1 text-sm text-[var(--lukas-text)]">
                    {notice.contactInfo}
                  </dd>
                </div>
              )}
            </dl>

            {notice.importantInstructions.length > 0 && (
              <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--lukas-primary)]">
                  Important Instructions
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--lukas-text)]">
                  {notice.importantInstructions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {notice.rawText && (
              <details className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-3">
                <summary className="cursor-pointer text-sm font-semibold text-[var(--lukas-text)]">
                  View Extracted Raw Text
                </summary>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-[var(--lukas-text-muted)]">
                  {notice.rawText}
                </pre>
              </details>
            )}

            <ResponsePlaybackControls
              hasContent={true}
              isSpeaking={isSpeaking}
              isPaused={isPaused}
              isSpeechSupported={isSpeechOutputSupported}
              onListen={() => onListenText(noticeSummarySpeech)}
              onPauseOrResume={onPauseOrResume}
              onStop={onStopSpeaking}
              onAskFollowUp={() => followUpInputRef.current?.focus()}
              followUpLabel="Jump to follow-up"
            />
          </article>

          <div
            className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm"
            role="region"
            aria-labelledby="notice-followup-heading"
          >
            <h3
              id="notice-followup-heading"
              className="text-lg font-bold text-[var(--lukas-text)]"
            >
              Ask a Follow-Up Question About This Notice
            </h3>
            <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
              Notice context stays loaded until you select Scan New Notice.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_FOLLOWUPS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isAskingFollowUp}
                  onClick={() => {
                    setFollowUpQuestion(q);
                    void submitFollowUp(q);
                  }}
                  className="min-h-[44px] rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-3 py-2 text-xs sm:text-sm font-medium text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleFollowUpSubmit}
              className="mt-4 flex flex-col gap-3 sm:flex-row"
            >
              <label htmlFor="notice-followup-input" className="sr-only">
                Follow-up question about the current notice
              </label>
              <input
                ref={followUpInputRef}
                id="notice-followup-input"
                type="text"
                value={followUpQuestion}
                onChange={(e) => setFollowUpQuestion(e.target.value)}
                placeholder="Ask e.g. When is the last date or what should I bring?"
                className="min-h-[48px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-3 text-base text-[var(--lukas-text)] placeholder:text-[var(--lukas-text-muted)]"
              />
              <button
                type="submit"
                disabled={isAskingFollowUp || !followUpQuestion.trim()}
                className="min-h-[48px] rounded-xl bg-[var(--lukas-primary)] px-5 py-3 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
              >
                {isAskingFollowUp ? "Checking…" : "Ask Follow-Up"}
              </button>
              {isSpeechInputSupported && (
                <button
                  type="button"
                  onClick={handleFollowUpVoice}
                  disabled={isAskingFollowUp || isTranscribing}
                  aria-pressed={isListening}
                  className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-3 text-base font-semibold text-[var(--lukas-text)] disabled:opacity-50"
                >
                  {isListening
                    ? "Stop Listening"
                    : isTranscribing
                      ? "Transcribing…"
                      : "Speak Question"}
                </button>
              )}
            </form>

            {followUpReply && (
              <div
                role="status"
                aria-live="polite"
                className="mt-4 flex flex-col gap-3 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4"
              >
                <p
                  className={`text-[var(--lukas-text)] ${SCALE_TEXT[textScale]}`}
                >
                  {followUpReply.answer}
                </p>
                {followUpReply.uncertaintyNote && (
                  <p className="text-xs font-medium text-[var(--lukas-badge-warn-text)]">
                    {followUpReply.uncertaintyNote}
                  </p>
                )}
                <ResponsePlaybackControls
                  hasContent={true}
                  isSpeaking={isSpeaking}
                  isPaused={isPaused}
                  isSpeechSupported={isSpeechOutputSupported}
                  onListen={() => onListenText(followUpReply.answer)}
                  onPauseOrResume={onPauseOrResume}
                  onStop={onStopSpeaking}
                />
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
