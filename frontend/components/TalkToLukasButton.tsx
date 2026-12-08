"use client";

import { useState, type FormEvent } from "react";
import type { TalkToLukasState } from "@backend/types";

interface TalkToLukasButtonProps {
  state: TalkToLukasState;
  isSpeechInputSupported: boolean;
  interimTranscript: string;
  errorMessage: string | null;
  lastCommandText: string | null;
  onActivateVoice: () => void;
  onSubmitTextCommand: (text: string) => void;
  onStopSpeaking: () => void;
}

const STATE_LABEL: Record<TalkToLukasState, string> = {
  ready: "Ready",
  listening: "Listening",
  processing: "Processing",
  speaking: "Speaking",
  error: "Attention needed",
};

const STATE_SUBTITLE: Record<TalkToLukasState, string> = {
  ready:
    "Double-tap or press to speak a command, such as “Find the library” or “Read this notice”.",
  listening: "Listening carefully. Speak now, or press again to stop.",
  processing: "Understanding your request. Please wait.",
  speaking: "Speaking response. Press to ask something else, or stop audio.",
  error: "Voice input had an issue. Try again or type a command below.",
};

export function TalkToLukasButton({
  state,
  isSpeechInputSupported,
  interimTranscript,
  errorMessage,
  lastCommandText,
  onActivateVoice,
  onSubmitTextCommand,
  onStopSpeaking,
}: TalkToLukasButtonProps) {
  const [showTextFallback, setShowTextFallback] = useState(false);
  const [commandInput, setCommandInput] = useState("");

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) return;
    setCommandInput("");
    onSubmitTextCommand(trimmed);
  }

  const isListening = state === "listening";
  const isProcessing = state === "processing";
  const isSpeaking = state === "speaking";

  return (
    <section
      aria-labelledby="talk-to-lukas-heading"
      className="flex flex-col gap-3"
    >
      <h2 id="talk-to-lukas-heading" className="sr-only">
        Voice Command Assistant
      </h2>

      <button
        type="button"
        onClick={onActivateVoice}
        disabled={isProcessing}
        aria-pressed={isListening}
        aria-label={`Talk to Lukas. Status: ${STATE_LABEL[state]}. ${STATE_SUBTITLE[state]}`}
        className={`flex min-h-[108px] w-full flex-col items-start justify-between gap-3 rounded-3xl border-2 px-6 py-5 text-left shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
          isListening
            ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary-hover)] text-[var(--lukas-primary-ink)]"
            : state === "error"
            ? "border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] text-[var(--lukas-badge-error-text)]"
            : "border-[var(--lukas-primary)] bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)]"
        }`}
      >
        <div className="flex w-full items-center justify-between gap-3">
          <span className="inline-flex items-center gap-3">
            <svg
              viewBox="0 0 24 24"
              className="h-7 w-7 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v3m-4 0h8"
              />
            </svg>
            <span className="text-2xl font-bold tracking-tight">
              {isListening
                ? "Listening… Tap to Stop"
                : isProcessing
                ? "Processing Request…"
                : "Talk to Lukas"}
            </span>
          </span>

          <span className="rounded-full border border-current/35 px-3 py-1 text-xs font-bold uppercase tracking-wider">
            {STATE_LABEL[state]}
          </span>
        </div>

        <span className="text-sm font-medium opacity-95">
          {interimTranscript
            ? `Heard: “${interimTranscript}”`
            : !isSpeechInputSupported
            ? "Microphone recognition is unavailable in this browser. Use Type a command below."
            : STATE_SUBTITLE[state]}
        </span>
      </button>

      {isSpeaking && (
        <button
          type="button"
          onClick={onStopSpeaking}
          className="min-h-[48px] w-full rounded-2xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-3 text-sm font-bold text-[var(--lukas-text)] transition hover:border-[var(--lukas-primary)]"
        >
          Stop Speaking
        </button>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] px-4 py-3 text-sm font-medium text-[var(--lukas-badge-error-text)]"
        >
          {errorMessage}
        </div>
      )}

      {lastCommandText && (
        <p
          role="status"
          aria-live="polite"
          className="px-1 text-xs font-medium text-[var(--lukas-text-muted)]"
        >
          Last voice command: &ldquo;{lastCommandText}&rdquo;
        </p>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setShowTextFallback((prev) => !prev)}
          aria-expanded={showTextFallback}
          className="min-h-[48px] self-start rounded-xl px-2 py-2 text-sm font-semibold text-[var(--lukas-primary)] underline underline-offset-4 hover:opacity-85"
        >
          {showTextFallback
            ? "Hide typed command input"
            : "Prefer typing? Type a command for Lukas"}
        </button>

        {showTextFallback && (
          <form
            onSubmit={handleFormSubmit}
            className="flex flex-col gap-2.5 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-4 sm:flex-row"
          >
            <label htmlFor="lukas-command-fallback" className="sr-only">
              Type a command or question for Lukas
            </label>
            <input
              id="lukas-command-fallback"
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder='Try "Find the library", "Read this notice", or "Describe my surroundings"'
              className="min-h-[48px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-2 text-base text-[var(--lukas-text)] placeholder:text-[var(--lukas-text-muted)]"
            />
            <button
              type="submit"
              disabled={!commandInput.trim() || isProcessing}
              className="min-h-[48px] rounded-xl bg-[var(--lukas-primary)] px-5 py-2 text-base font-bold text-[var(--lukas-primary-ink)] transition hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
            >
              Run Command
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
