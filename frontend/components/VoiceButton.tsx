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
      className={`flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left shadow-[0_10px_28px_rgba(0,0,0,0.3)] backdrop-blur-md transition active:scale-[0.99] disabled:cursor-not-allowed disabled:border-[#C8AD7F]/15 disabled:bg-[#1B1614]/50 disabled:text-[#C2B8A3]/45 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 ${
        isListening
          ? "border-[#C8AD7F] bg-[#5E1921] text-[#F4EFE6] shadow-[0_0_28px_rgba(200,173,127,0.22)]"
          : highContrastBorders
          ? "border-2 border-[#D6BE96] bg-[#1B1614]/90 text-[#F4EFE6] hover:bg-[#241D1A]"
          : "border-[#C8AD7F]/25 bg-[#1B1614]/90 text-[#F4EFE6] hover:border-[#C8AD7F]/65 hover:bg-[#241D1A]"
      }`}
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${
          isListening
            ? "border-[#C8AD7F]/60 bg-[#110E0D]/55 text-[#C8AD7F]"
            : "border-[#C8AD7F]/25 bg-[#110E0D]/70 text-[#C8AD7F]"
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
        <span
          className={`mt-1 block text-xs font-normal leading-snug ${
            isListening ? "text-[#F4EFE6]/85" : "text-[#C2B8A3]"
          }`}
        >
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
