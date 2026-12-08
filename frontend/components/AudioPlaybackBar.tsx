interface AudioPlaybackBarProps {
  hasSpokenText: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isSpeechSupported: boolean;
  lastSpokenLabel?: string;
  onRepeat: () => void;
  onPauseOrResume: () => void;
  onStop: () => void;
}

export function AudioPlaybackBar({
  hasSpokenText,
  isSpeaking,
  isPaused,
  isSpeechSupported,
  lastSpokenLabel,
  onRepeat,
  onPauseOrResume,
  onStop,
}: AudioPlaybackBarProps) {
  if (!isSpeechSupported) return null;

  return (
    <section
      aria-label="Spoken response playback controls"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/35 bg-[#0B142B] p-3.5"
    >
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
          Voice Output Controls
        </p>
        <p className="truncate text-sm text-slate-200">
          {isSpeaking
            ? "Speaking latest response…"
            : isPaused
            ? "Speech paused"
            : hasSpokenText
            ? lastSpokenLabel || "Latest response ready to replay"
            : "Responses will be spoken aloud automatically"}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onRepeat}
          disabled={!hasSpokenText}
          className="min-h-[44px] rounded-xl border border-cyan-400/50 bg-[#111D3D] px-4 py-2 text-sm font-bold text-cyan-100 transition hover:border-cyan-300 hover:bg-[#172852] disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
        >
          Repeat Response
        </button>

        <button
          type="button"
          onClick={onPauseOrResume}
          disabled={!isSpeaking && !isPaused}
          aria-pressed={isPaused}
          className="min-h-[44px] rounded-xl border border-cyan-400/50 bg-[#050A18] px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-cyan-300 disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
        >
          {isPaused ? "Resume Speech" : "Pause Speech"}
        </button>

        <button
          type="button"
          onClick={onStop}
          disabled={!isSpeaking && !isPaused}
          className="min-h-[44px] rounded-xl border border-amber-400/60 bg-amber-500/20 px-4 py-2 text-sm font-bold text-amber-100 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-transparent disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
        >
          Stop Speaking
        </button>
      </div>
    </section>
  );
}
