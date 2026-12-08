"use client";

import { useEffect, useRef, useState } from "react";
import { ResponsePlaybackControls } from "@frontend/components/ResponsePlaybackControls";
import type { CampusAskResponse, TextScaleOption } from "@backend/types";

interface AskCampusSectionProps {
  initialQuery?: string;
  initialTriggerKey?: number;
  isListening: boolean;
  isTranscribing: boolean;
  isSpeechInputSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isSpeechOutputSupported: boolean;
  textScale: TextScaleOption;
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

const SAMPLE_QUESTIONS = [
  "Where is the examination office?",
  "Where is the library?",
  "Where is the CSE department?",
  "Where is an accessible washroom?",
  "Is there a lift in Engineering Block B?",
];

const SCALE_TEXT: Record<TextScaleOption, string> = {
  normal: "text-base sm:text-lg leading-relaxed",
  large: "text-lg sm:text-xl leading-relaxed",
  xl: "text-xl sm:text-2xl leading-relaxed",
};

export function AskCampusSection({
  initialQuery,
  initialTriggerKey,
  isListening,
  isTranscribing,
  isSpeechInputSupported,
  isSpeaking,
  isPaused,
  isSpeechOutputSupported,
  textScale,
  onStartVoiceQuestion,
  onStopVoiceQuestion,
  onProcessingStart,
  onResponseReady,
  onError,
  onListenText,
  onPauseOrResume,
  onStopSpeaking,
  onReturnHome,
}: AskCampusSectionProps) {
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<CampusAskResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledTriggerRef = useRef<number>(0);

  async function submitCampusQuestion(rawQuery: string) {
    const trimmed = rawQuery.trim();
    if (!trimmed || isLoading) return;

    setIsLoading(true);
    setErrorMsg(null);
    onProcessingStart();

    try {
      const res = await fetch("/api/campus/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });

      const data = (await res.json()) as CampusAskResponse & { error?: string };
      if (!res.ok || data.error) {
        const msg = data.error ?? "Unable to search the campus directory.";
        setErrorMsg(msg);
        onError(msg);
        return;
      }

      setResult(data);
      onResponseReady(data.answer, "Campus Directory answer");
    } catch {
      const msg = "Network error while checking the campus directory.";
      setErrorMsg(msg);
      onError(msg);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (
      initialQuery &&
      initialTriggerKey &&
      initialTriggerKey !== lastHandledTriggerRef.current
    ) {
      lastHandledTriggerRef.current = initialTriggerKey;
      setQuestion(initialQuery);
      void submitCampusQuestion(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery, initialTriggerKey]);

  function handlePushToTalk() {
    if (isListening) {
      onStopVoiceQuestion();
      return;
    }
    onStartVoiceQuestion((transcript) => {
      setQuestion(transcript);
      void submitCampusQuestion(transcript);
    });
  }

  return (
    <section
      aria-labelledby="ask-campus-heading"
      className="flex flex-col gap-5"
    >
      <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
              Discover Campus
            </p>
            <h2
              id="ask-campus-heading"
              tabIndex={-1}
              className="mt-1 text-2xl font-bold text-[var(--lukas-text)] focus:outline-none"
            >
              Ask Campus
            </h2>
            <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
              Find buildings, offices, lifts, ramps, and accessible washrooms
              from the verified campus directory.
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

        <div className="mt-5">
          <button
            type="button"
            onClick={handlePushToTalk}
            disabled={isLoading || isTranscribing}
            aria-pressed={isListening}
            className={`flex min-h-[60px] w-full items-center justify-center rounded-2xl px-5 py-3.5 text-base font-bold transition disabled:opacity-50 ${
              isListening
                ? "bg-[var(--lukas-primary-hover)] text-[var(--lukas-primary-ink)]"
                : "bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)]"
            }`}
          >
            {isListening
              ? "Listening… Tap to Stop"
              : isTranscribing
              ? "Transcribing speech…"
              : isSpeechInputSupported
              ? "Speak Campus Question"
              : "Voice Input Unavailable — Type Below"}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCampusQuestion(question);
          }}
          className="mt-4 flex flex-col gap-2"
        >
          <label
            htmlFor="campus-question-input"
            className="text-sm font-semibold text-[var(--lukas-text)]"
          >
            Or type your campus question
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              ref={inputRef}
              id="campus-question-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Example: Where is the examination office?"
              maxLength={400}
              disabled={isLoading}
              className="min-h-[48px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-2 text-base text-[var(--lukas-text)] placeholder:text-[var(--lukas-text-muted)]"
            />
            <button
              type="submit"
              disabled={isLoading || question.trim().length === 0}
              className="min-h-[48px] shrink-0 rounded-xl bg-[var(--lukas-primary)] px-6 py-2 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
            >
              {isLoading ? "Searching…" : "Ask Directory"}
            </button>
          </div>
        </form>

        <div className="mt-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--lukas-text-muted)]">
            Common Questions
          </p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuestion(q);
                  void submitCampusQuestion(q);
                }}
                disabled={isLoading}
                className="min-h-[44px] rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-3.5 py-2 text-left text-xs sm:text-sm font-medium text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] p-4 text-sm font-medium text-[var(--lukas-badge-error-text)]"
        >
          {errorMsg}
        </div>
      )}

      {result && (
        <article
          aria-live="polite"
          className="flex flex-col gap-4 rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[var(--lukas-text)]">
              Campus Directory Answer
            </h3>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold ${
                result.verified
                  ? "border-[var(--lukas-badge-verified-border)] bg-[var(--lukas-badge-verified-bg)] text-[var(--lukas-badge-verified-text)]"
                  : "border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] text-[var(--lukas-badge-warn-text)]"
              }`}
            >
              {result.sourceLabel}
            </span>
          </div>

          <p className={`${SCALE_TEXT[textScale]} font-medium text-[var(--lukas-text)]`}>
            {result.answer}
          </p>

          {result.matchedFacilities.length > 0 && (
            <div className="grid grid-cols-1 gap-3">
              {result.matchedFacilities.map((fac) => (
                <div
                  key={fac.id}
                  className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-base font-bold text-[var(--lukas-text)]">
                      {fac.name}
                    </h4>
                    <span className="text-xs font-semibold text-[var(--lukas-text-muted)]">
                      {fac.verified ? "Verified" : "Unverified"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
                    {fac.building} · {fac.floor} · Near {fac.landmark}
                  </p>
                  <p className="mt-2 text-sm text-[var(--lukas-text)]">
                    <strong className="font-semibold">Accessibility: </strong>
                    {fac.accessibilityInfo}
                  </p>
                </div>
              ))}
            </div>
          )}

          <ResponsePlaybackControls
            hasContent={true}
            isSpeaking={isSpeaking}
            isPaused={isPaused}
            isSpeechSupported={isSpeechOutputSupported}
            onListen={() => onListenText(result.answer)}
            onPauseOrResume={onPauseOrResume}
            onStop={onStopSpeaking}
            onAskFollowUp={() => inputRef.current?.focus()}
            followUpLabel="Ask another question"
          />
        </article>
      )}
    </section>
  );
}
