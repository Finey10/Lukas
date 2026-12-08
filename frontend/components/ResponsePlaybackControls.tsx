"use client";

interface ResponsePlaybackControlsProps {
  hasContent: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isSpeechSupported: boolean;
  onListen: () => void;
  onPauseOrResume: () => void;
  onStop: () => void;
  onAskFollowUp?: () => void;
  followUpLabel?: string;
}

export function ResponsePlaybackControls({
  hasContent,
  isSpeaking,
  isPaused,
  isSpeechSupported,
  onListen,
  onPauseOrResume,
  onStop,
  onAskFollowUp,
  followUpLabel = "Ask follow-up",
}: ResponsePlaybackControlsProps) {
  if (!hasContent) return null;

  return (
    <div
      role="group"
      aria-label="Response audio and follow-up controls"
      className="flex flex-wrap gap-2.5 border-t border-[var(--lukas-border)] pt-4"
    >
      {isSpeechSupported && (
        <>
          <button
            type="button"
            onClick={onListen}
            className="min-h-[48px] rounded-xl bg-[var(--lukas-primary)] px-4 py-2.5 text-sm font-bold text-[var(--lukas-primary-ink)] transition hover:bg-[var(--lukas-primary-hover)]"
          >
            {isSpeaking ? "Repeat response" : "Listen to response"}
          </button>

          {(isSpeaking || isPaused) && (
            <>
              <button
                type="button"
                onClick={onPauseOrResume}
                aria-pressed={isPaused}
                className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2.5 text-sm font-semibold text-[var(--lukas-text)] transition hover:border-[var(--lukas-primary)]"
              >
                {isPaused ? "Resume" : "Pause"}
              </button>

              <button
                type="button"
                onClick={onStop}
                className="min-h-[48px] rounded-xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--lukas-badge-error-text)] transition"
              >
                Stop speaking
              </button>
            </>
          )}
        </>
      )}

      {onAskFollowUp && (
        <button
          type="button"
          onClick={onAskFollowUp}
          className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--lukas-text)] transition hover:border-[var(--lukas-primary)]"
        >
          {followUpLabel}
        </button>
      )}
    </div>
  );
}
