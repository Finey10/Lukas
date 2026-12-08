"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ResponsePlaybackControls } from "@frontend/components/ResponsePlaybackControls";
import type {
  AccessibilityReport,
  IssueCategory,
  ParsedIssueDraft,
  TextScaleOption,
} from "@backend/types";

interface ReportIssueSectionProps {
  initialBarrierText?: string;
  initialTriggerKey?: number;
  isListening: boolean;
  isTranscribing: boolean;
  isSpeechInputSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isSpeechOutputSupported: boolean;
  hasCapturedFrame: boolean;
  textScale: TextScaleOption;
  onGetCapturedFrameDataUrl: () => Promise<string | null>;
  onStartVoiceInput: (onRecognized: (text: string) => void) => void;
  onStopVoiceInput: () => void;
  onProcessingStart: () => void;
  onResponseReady: (spokenText: string, label: string) => void;
  onError: (msg: string) => void;
  onReportCreated: (report: AccessibilityReport) => void;
  onListenText: (text: string) => void;
  onPauseOrResume: () => void;
  onStopSpeaking: () => void;
  onReturnHome: () => void;
}

const CATEGORIES: IssueCategory[] = [
  "Blocked Ramp",
  "Broken Lift",
  "Obstructed Tactile Paving",
  "Inaccessible Entrance",
  "Unavailable Accessible Washroom",
  "Other Barrier",
];

const SCALE_TEXT: Record<TextScaleOption, string> = {
  normal: "text-base sm:text-lg leading-relaxed",
  large: "text-lg sm:text-xl leading-relaxed",
  xl: "text-xl sm:text-2xl leading-relaxed",
};

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file."));
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

export function ReportIssueSection({
  initialBarrierText,
  initialTriggerKey,
  isListening,
  isTranscribing,
  isSpeechInputSupported,
  isSpeaking,
  isPaused,
  isSpeechOutputSupported,
  hasCapturedFrame,
  textScale,
  onGetCapturedFrameDataUrl,
  onStartVoiceInput,
  onStopVoiceInput,
  onProcessingStart,
  onResponseReady,
  onError,
  onReportCreated,
  onListenText,
  onPauseOrResume,
  onStopSpeaking,
  onReturnHome,
}: ReportIssueSectionProps) {
  const [rawInput, setRawInput] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [draftReady, setDraftReady] = useState(false);
  const [category, setCategory] = useState<IssueCategory>("Other Barrier");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [needsLocationPrompt, setNeedsLocationPrompt] = useState(false);
  const [confidenceNote, setConfidenceNote] = useState<string | null>(null);

  const [attachedImageDataUrl, setAttachedImageDataUrl] = useState<
    string | null
  >(null);
  const [attachedImageLabel, setAttachedImageLabel] = useState<string | null>(
    null
  );

  const [submittedReport, setSubmittedReport] =
    useState<AccessibilityReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const locationInputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledTriggerRef = useRef<number>(0);

  async function analyzeIssueText(textToParse: string) {
    const trimmed = textToParse.trim();
    if (!trimmed || isParsing) return;

    setIsParsing(true);
    setErrorMsg(null);
    setSubmittedReport(null);
    onProcessingStart();

    try {
      const res = await fetch("/api/reports/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const data = (await res.json()) as {
        draft?: ParsedIssueDraft;
        error?: string;
      };

      if (!res.ok || !data.draft) {
        const msg = data.error ?? "Could not organize the accessibility issue.";
        setErrorMsg(msg);
        onError(msg);
        return;
      }

      const d = data.draft;
      setCategory(d.category);
      setLocation(d.location ?? "");
      setDescription(d.description);
      setNeedsLocationPrompt(d.needsLocation || !d.location);
      setConfidenceNote(d.confidenceNote);
      setDraftReady(true);

      if (d.needsLocation || !d.location) {
        const promptSpeech = `I categorized this as ${d.category}. Please provide or speak the exact building or landmark location, then review and confirm your report.`;
        onResponseReady(promptSpeech, "Report location needed");
        setTimeout(() => locationInputRef.current?.focus(), 60);
      } else {
        const confirmSpeech = `Prepared a ${d.category} report at ${d.location}. Description: ${d.description}. Please confirm to submit your report.`;
        onResponseReady(confirmSpeech, "Report ready for confirmation");
      }
    } catch {
      const msg = "Network error while analyzing your report details.";
      setErrorMsg(msg);
      onError(msg);
    } finally {
      setIsParsing(false);
    }
  }

  useEffect(() => {
    if (
      initialBarrierText &&
      initialTriggerKey &&
      initialTriggerKey !== lastHandledTriggerRef.current
    ) {
      lastHandledTriggerRef.current = initialTriggerKey;
      setRawInput(initialBarrierText);
      void analyzeIssueText(initialBarrierText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBarrierText, initialTriggerKey]);

  function handleSpeakIssue() {
    if (isListening) {
      onStopVoiceInput();
      return;
    }
    onStartVoiceInput((transcript) => {
      setRawInput(transcript);
      void analyzeIssueText(transcript);
    });
  }

  function handleSpeakLocation() {
    if (isListening) {
      onStopVoiceInput();
      return;
    }
    onStartVoiceInput((transcript) => {
      setLocation(transcript.trim());
      setNeedsLocationPrompt(false);
      onResponseReady(
        `Location set to ${transcript.trim()}. Review details and press Confirm and Submit Report.`,
        "Location updated"
      );
    });
  }

  function handleParseSubmit(e: FormEvent) {
    e.preventDefault();
    void analyzeIssueText(rawInput);
  }

  async function handleAttachCapturedFrame() {
    const dataUrl = await onGetCapturedFrameDataUrl();
    if (!dataUrl) {
      const msg = "No camera frame is currently captured.";
      setErrorMsg(msg);
      onError(msg);
      return;
    }
    setAttachedImageDataUrl(dataUrl);
    setAttachedImageLabel("Attached captured camera frame");
  }

  async function handleAttachUploadFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      if (dataUrl.length > 2 * 1024 * 1024) {
        const msg =
          "Please select a smaller photo (under 1.5 MB) to attach to the report.";
        setErrorMsg(msg);
        onError(msg);
        return;
      }
      setAttachedImageDataUrl(dataUrl);
      setAttachedImageLabel(`Attached image: ${file.name}`);
      setErrorMsg(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not attach selected file.";
      setErrorMsg(msg);
      onError(msg);
    } finally {
      e.target.value = "";
    }
  }

  async function handleConfirmSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanLocation = location.trim();
    const cleanDescription = description.trim();

    if (!cleanLocation) {
      setNeedsLocationPrompt(true);
      const msg =
        "Please enter or speak the campus location before submitting the report.";
      setErrorMsg(msg);
      onError(msg);
      locationInputRef.current?.focus();
      return;
    }

    if (!cleanDescription) {
      const msg = "Please include a short description of the barrier.";
      setErrorMsg(msg);
      onError(msg);
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    onProcessingStart();

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          location: cleanLocation,
          description: cleanDescription,
          imageDataUrl: attachedImageDataUrl ?? undefined,
        }),
      });

      const data = (await res.json()) as {
        report?: AccessibilityReport;
        error?: string;
      };

      if (!res.ok || !data.report) {
        const msg = data.error ?? "Failed to save accessibility report.";
        setErrorMsg(msg);
        onError(msg);
        return;
      }

      setSubmittedReport(data.report);
      setDraftReady(false);
      onReportCreated(data.report);

      const confirmSpeech = `Accessibility report saved with ID ${data.report.id}. Category: ${data.report.category} at ${data.report.location}. Status is Pending.`;
      onResponseReady(confirmSpeech, "Accessibility report submitted");
    } catch {
      const msg = "Network error while saving your accessibility report.";
      setErrorMsg(msg);
      onError(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleReset() {
    setRawInput("");
    setDraftReady(false);
    setCategory("Other Barrier");
    setLocation("");
    setDescription("");
    setNeedsLocationPrompt(false);
    setConfidenceNote(null);
    setAttachedImageDataUrl(null);
    setAttachedImageLabel(null);
    setSubmittedReport(null);
    setErrorMsg(null);
  }

  const submittedSpeech = submittedReport
    ? `Accessibility report saved with ID ${submittedReport.id}. Category: ${submittedReport.category} at ${submittedReport.location}. Status is ${submittedReport.status}.`
    : "";

  return (
    <section
      aria-labelledby="report-issue-heading"
      className="flex flex-col gap-5"
    >
      <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
              Improve Campus Access
            </p>
            <h2
              id="report-issue-heading"
              tabIndex={-1}
              className="mt-1 text-2xl font-bold text-[var(--lukas-text)] focus:outline-none"
            >
              Report Accessibility Issue
            </h2>
            <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
              Speak or type a barrier on campus so facilities staff can review
              and address it.
            </p>
          </div>
          <button
            type="button"
            onClick={onReturnHome}
            className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
          >
            Return home
          </button>
        </div>

        {!submittedReport && (
          <form onSubmit={handleParseSubmit} className="mt-5 flex flex-col gap-3">
            <label
              htmlFor="issue-voice-or-text"
              className="text-sm font-semibold text-[var(--lukas-text)]"
            >
              Describe the barrier and where it is located
            </label>
            <textarea
              id="issue-voice-or-text"
              rows={3}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder='Example: "The ramp near the library is blocked"'
              className="w-full rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-3 text-base text-[var(--lukas-text)] placeholder:text-[var(--lukas-text-muted)]"
            />
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              {isSpeechInputSupported && (
                <button
                  type="button"
                  onClick={handleSpeakIssue}
                  disabled={isParsing || isTranscribing}
                  aria-pressed={isListening}
                  className="min-h-[54px] flex-1 rounded-2xl bg-[var(--lukas-primary)] px-5 py-3 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
                >
                  {isListening
                    ? "Stop Speaking"
                    : isTranscribing
                      ? "Transcribing Voice…"
                      : "Speak Issue Details"}
                </button>
              )}

              <button
                type="submit"
                disabled={isParsing || !rawInput.trim()}
                className="min-h-[54px] flex-1 rounded-2xl border border-[var(--lukas-primary)] bg-[var(--lukas-surface-muted)] px-5 py-3 text-base font-bold text-[var(--lukas-text)] hover:bg-[var(--lukas-primary-soft)] disabled:opacity-50"
              >
                {isParsing ? "Preparing Report…" : "Prepare Report for Review"}
              </button>

              {!draftReady && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftReady(true);
                    setErrorMsg(null);
                  }}
                  className="min-h-[54px] rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-3 text-sm font-semibold text-[var(--lukas-text)]"
                >
                  Fill Fields Manually
                </button>
              )}
            </div>
          </form>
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

      {draftReady && !submittedReport && (
        <form
          onSubmit={handleConfirmSubmit}
          aria-labelledby="review-confirm-heading"
          className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm"
        >
          <h3
            id="review-confirm-heading"
            className="text-xl font-bold text-[var(--lukas-text)]"
          >
            Review &amp; Confirm Report
          </h3>
          {confidenceNote && (
            <p className="mt-1 text-xs text-[var(--lukas-text-muted)]">
              {confidenceNote}
            </p>
          )}

          {needsLocationPrompt && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 rounded-xl border border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] px-4 py-3 text-sm font-medium text-[var(--lukas-badge-warn-text)]"
            >
              Location needed: please enter or speak the campus building, gate,
              or landmark where this barrier is located.
            </div>
          )}

          <div className="mt-4 flex flex-col gap-4">
            <div>
              <label
                htmlFor="report-category-select"
                className="block text-sm font-semibold text-[var(--lukas-text)]"
              >
                Issue Category
              </label>
              <select
                id="report-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-2.5 text-base text-[var(--lukas-text)]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-location-input"
                className="block text-sm font-semibold text-[var(--lukas-text)]"
              >
                Campus Location (Required)
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  ref={locationInputRef}
                  id="report-location-input"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    if (e.target.value.trim()) setNeedsLocationPrompt(false);
                  }}
                  placeholder="e.g. Library North Entrance, Engineering Block B Lift"
                  className="min-h-[48px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-2.5 text-base text-[var(--lukas-text)] placeholder:text-[var(--lukas-text-muted)]"
                />
                {isSpeechInputSupported && (
                  <button
                    type="button"
                    onClick={handleSpeakLocation}
                    className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2 text-sm font-bold text-[var(--lukas-text)]"
                  >
                    Speak Location
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="report-description-input"
                className="block text-sm font-semibold text-[var(--lukas-text)]"
              >
                Barrier Description (Required)
              </label>
              <textarea
                id="report-description-input"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-3 text-base text-[var(--lukas-text)]"
              />
            </div>

            <details className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
              <summary className="cursor-pointer py-1 text-sm font-semibold text-[var(--lukas-text)]">
                Optional: Attach supporting photo
              </summary>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {hasCapturedFrame && (
                  <button
                    type="button"
                    onClick={() => void handleAttachCapturedFrame()}
                    className="min-h-[44px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)]"
                  >
                    Attach Captured Frame
                  </button>
                )}
                <label className="sr-only" htmlFor="report-photo-upload">
                  Attach optional photo file
                </label>
                <input
                  id="report-photo-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAttachUploadFile}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-3 py-2 text-xs text-[var(--lukas-text)] file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--lukas-primary)] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[var(--lukas-primary-ink)]"
                />
                {attachedImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachedImageDataUrl(null);
                      setAttachedImageLabel(null);
                    }}
                    className="min-h-[44px] rounded-xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] px-3 py-2 text-xs font-semibold text-[var(--lukas-badge-error-text)]"
                  >
                    Remove Photo
                  </button>
                )}
              </div>
              {attachedImageLabel && (
                <p className="mt-2 text-xs font-medium text-[var(--lukas-primary)]">
                  {attachedImageLabel}
                </p>
              )}
            </details>

            <div className="mt-2 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[54px] flex-1 sm:flex-none rounded-2xl bg-[var(--lukas-primary)] px-6 py-3 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
              >
                {isSubmitting ? "Submitting Report…" : "Confirm & Submit Report"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isSubmitting}
                className="min-h-[54px] rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-5 py-3 text-base font-semibold text-[var(--lukas-text)]"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {submittedReport && (
        <article
          role="status"
          aria-live="polite"
          className="flex flex-col gap-4 rounded-3xl border-2 border-[var(--lukas-badge-verified-border)] bg-[var(--lukas-badge-verified-bg)] p-5 sm:p-6 shadow-sm"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-badge-verified-text)]">
              Report Submitted
            </p>
            <h3 className="mt-1 text-2xl font-bold text-[var(--lukas-text)]">
              Thank you — Report {submittedReport.id} Saved
            </h3>
            <p
              className={`mt-2 text-[var(--lukas-text)] ${SCALE_TEXT[textScale]}`}
            >
              Your <strong>{submittedReport.category}</strong> report for{" "}
              <strong>{submittedReport.location}</strong> is saved with status{" "}
              <strong>{submittedReport.status}</strong>.
            </p>
          </div>

          <ResponsePlaybackControls
            hasContent={true}
            isSpeaking={isSpeaking}
            isPaused={isPaused}
            isSpeechSupported={isSpeechOutputSupported}
            onListen={() => onListenText(submittedSpeech)}
            onPauseOrResume={onPauseOrResume}
            onStop={onStopSpeaking}
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[48px] rounded-2xl bg-[var(--lukas-primary)] px-5 py-3 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)]"
            >
              Report Another Issue
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="min-h-[48px] rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-5 py-3 text-base font-semibold text-[var(--lukas-text)]"
            >
              Return home
            </button>
          </div>
        </article>
      )}
    </section>
  );
}
