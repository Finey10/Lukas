interface VoiceButtonProps {
  isListening: boolean;
  isTranscribing?: boolean;
  isThinking?: boolean;
  isUnsupported?: boolean;
  disabled?: boolean;
  interimTranscript?: string;
  highContrastBorders?: boolean;
  onClick: () => void;
}

export function VoiceButton({
  isListening,
  isTranscribing = false,
  isThinking = false,
  isUnsupported = false,
  disabled = false,
  interimTranscript = "",
  highContrastBorders = false,
  onClick,
}: VoiceButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isThinking || isTranscribing}
      aria-pressed={isListening}
      aria-busy={isThinking || isTranscribing}
      className={`flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800/70 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${
        isListening
          ? "border-cyan-300 bg-cyan-500/25 text-white shadow-[0_0_24px_rgba(34,211,238,0.28)]"
          : highContrastBorders
          ? "border-cyan-300 bg-[#0B142B] text-white hover:bg-[#111D3D]"
          : "border-cyan-400/50 bg-[#0B142B] text-white hover:border-cyan-300 hover:bg-[#111D3D]"
      }`}
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
          isListening
            ? "bg-cyan-400 text-[#050A18]"
            : "bg-cyan-400/15 text-cyan-300"
        }`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"
          />
        </svg>
      </span>

      <div className="min-w-0">
        <span className="block text-base font-bold leading-tight">
          {isListening
            ? "Listening… Tap to Stop"
            : isTranscribing
            ? "Transcribing Speech…"
            : isThinking
            ? "Thinking…"
            : isUnsupported
            ? "Ask Lukas (Voice Unavailable)"
            : "Ask Lukas"}
        </span>
        <span className="mt-1 block text-xs font-medium leading-snug text-slate-300">
          {isListening
            ? interimTranscript || "Speak your question clearly now"
            : isTranscribing
            ? "Converting speech to text"
            : isUnsupported
            ? "Type your question in the box below"
            : "Tap to speak, then review or edit"}
        </span>
      </div>
    </button>
  );
}
