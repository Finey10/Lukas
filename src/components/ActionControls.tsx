import type { LukasMode } from "@/types/lukas";

interface ActionControlsProps {
  canCapture: boolean;
  isAnalyzing: boolean;
  activeMode: LukasMode | null;
  isListening: boolean;
  interimTranscript: string;
  hasResponse: boolean;
  isSpeaking: boolean;
  isSpeechOutputSupported: boolean;
  onScanSurroundings: () => void;
  onAskLukasVoice: () => void;
  onReadText: () => void;
  onRepeatOrStop: () => void;
}

export function ActionControls({
  canCapture,
  isAnalyzing,
  activeMode,
  isListening,
  interimTranscript,
  hasResponse,
  isSpeaking,
  isSpeechOutputSupported,
  onScanSurroundings,
  onAskLukasVoice,
  onReadText,
  onRepeatOrStop,
}: ActionControlsProps) {
  const disableVisionActions = !canCapture || isAnalyzing;

  return (
    <section
      id="action-controls"
      aria-labelledby="controls-heading"
      className="flex flex-col gap-3"
    >
      <h2 id="controls-heading" className="text-base font-semibold text-slate-100">
        Voice &amp; Vision Controls
      </h2>

      {/* Primary CTA: Scan Surroundings */}
      <button
        type="button"
        onClick={onScanSurroundings}
        disabled={disableVisionActions || isListening}
        aria-busy={isAnalyzing && activeMode === "scan"}
        className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-2xl bg-cyan-400 px-5 py-4 text-left text-[#050A18] shadow-[0_8px_30px_rgba(34,211,238,0.28)] transition hover:bg-cyan-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300 disabled:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
      >
        <div className="flex items-center gap-4">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#050A18]/15"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 8V5a2 2 0 0 1 2-2h3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M21 16v3a2 2 0 0 1-2 2h-3"
              />
              <circle cx="12" cy="12" r="3.5" />
            </svg>
          </span>
          <div>
            <span className="block text-lg font-extrabold leading-tight">
              {isAnalyzing && activeMode === "scan"
                ? "Scanning Surroundings…"
                : "Scan Surroundings"}
            </span>
            <span className="mt-0.5 block text-sm font-medium opacity-85">
              Describe objects, people, and paths ahead
            </span>
          </div>
        </div>
      </button>

      {/* Secondary row: Ask Lukas + Read Text */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onAskLukasVoice}
          disabled={!canCapture || isAnalyzing}
          aria-pressed={isListening}
          aria-busy={isAnalyzing && activeMode === "ask"}
          className={`flex min-h-[68px] w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800/70 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${
            isListening
              ? "border-cyan-300 bg-cyan-500/25 text-white shadow-[0_0_24px_rgba(34,211,238,0.25)]"
              : "border-cyan-400/50 bg-[#0B142B] text-white hover:border-cyan-300 hover:bg-[#111D3D]"
          }`}
        >
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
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
                : isAnalyzing && activeMode === "ask"
                ? "Answering…"
                : "Ask Lukas"}
            </span>
            <span className="mt-0.5 block text-xs font-medium text-slate-300">
              {isListening
                ? interimTranscript || "Speak your question now"
                : "Ask by voice about what you see"}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onReadText}
          disabled={disableVisionActions || isListening}
          aria-busy={isAnalyzing && activeMode === "read_text"}
          className="flex min-h-[68px] w-full items-center gap-3.5 rounded-2xl border-2 border-cyan-400/50 bg-[#0B142B] px-4 py-3.5 text-left text-white transition hover:border-cyan-300 hover:bg-[#111D3D] active:scale-[0.99] disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800/70 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
        >
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 7V5h16v2M12 5v14M9 19h6"
              />
            </svg>
          </span>
          <div>
            <span className="block text-base font-bold leading-tight">
              {isAnalyzing && activeMode === "read_text"
                ? "Reading Text…"
                : "Read Text"}
            </span>
            <span className="mt-0.5 block text-xs font-medium text-slate-300">
              Read signs, labels, or documents
            </span>
          </div>
        </button>
      </div>

      {/* Repeat Response / Stop Speaking */}
      <button
        type="button"
        onClick={onRepeatOrStop}
        disabled={!hasResponse || !isSpeechOutputSupported}
        aria-pressed={isSpeaking}
        className={`flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl border px-5 py-3 text-base font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-[#0B142B]/60 disabled:text-slate-500 ${
          isSpeaking
            ? "border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
            : "border-cyan-500/40 bg-[#111D3D] text-cyan-100 hover:border-cyan-300 hover:bg-[#172852]"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          aria-hidden="true"
        >
          {isSpeaking ? (
            <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
          ) : (
            <>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11 5 6 9H3v6h3l5 4V5Z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
              />
            </>
          )}
        </svg>
        <span>
          {!isSpeechOutputSupported
            ? "Voice Playback Unsupported"
            : isSpeaking
            ? "Stop Speaking"
            : "Repeat Response"}
        </span>
      </button>
    </section>
  );
}
