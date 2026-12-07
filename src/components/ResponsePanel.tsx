import type { LukasInteractionResult, LukasMode } from "@/types/lukas";

interface ResponsePanelProps {
  result: LukasInteractionResult | null;
  isAnalyzing: boolean;
  activeMode: LukasMode | null;
  errorMessage: string | null;
  isSpeaking: boolean;
}

const MODE_LABELS: Record<LukasMode, string> = {
  scan: "Scene Scan",
  ask: "Ask Lukas",
  read_text: "Read Text",
};

function formatTime(isoTimestamp: string): string {
  try {
    return new Date(isoTimestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function ResponsePanel({
  result,
  isAnalyzing,
  activeMode,
  errorMessage,
  isSpeaking,
}: ResponsePanelProps) {
  return (
    <section
      aria-labelledby="response-heading"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-2xl border-2 border-cyan-500/30 bg-[#0B142B] p-5 shadow-[0_12px_36px_rgba(0,0,0,0.4)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="response-heading"
          className="text-base font-semibold text-slate-100"
        >
          Lukas AI Response
        </h2>

        <div className="flex items-center gap-2">
          {isSpeaking && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/50 bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-200">
              <span
                className="h-2 w-2 rounded-full bg-cyan-300 animate-pulse"
                aria-hidden="true"
              />
              Speaking
            </span>
          )}
          {result && !isAnalyzing && (
            <span className="rounded-full border border-cyan-500/35 bg-[#111D3D] px-3 py-1 text-xs font-semibold text-cyan-300">
              {MODE_LABELS[result.mode]}
              {result.timestamp ? ` · ${formatTime(result.timestamp)}` : ""}
            </span>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-400/60 bg-rose-950/60 p-4 text-sm leading-relaxed text-rose-100"
        >
          <p className="font-bold text-rose-200">Notice</p>
          <p className="mt-1">{errorMessage}</p>
        </div>
      )}

      {isAnalyzing && (
        <div className="space-y-3 py-2" aria-busy="true">
          <p className="text-sm font-semibold text-cyan-300">
            {activeMode === "read_text"
              ? "Reading visible text from the camera…"
              : activeMode === "ask"
              ? "Analyzing the camera view for your answer…"
              : "Scanning your surroundings…"}
          </p>
          <div className="space-y-2" aria-hidden="true">
            <div className="h-4 w-11/12 animate-pulse rounded bg-cyan-500/20" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-cyan-500/15" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-cyan-500/10" />
          </div>
        </div>
      )}

      {!isAnalyzing && result && (
        <div className="space-y-3">
          {result.question && (
            <p className="rounded-xl border border-cyan-500/25 bg-[#050A18]/70 px-3.5 py-2.5 text-sm text-cyan-200">
              <span className="font-semibold text-cyan-300">You asked: </span>
              “{result.question}”
            </p>
          )}
          <p className="text-lg leading-relaxed font-medium text-white">
            {result.description}
          </p>
        </div>
      )}

      {!isAnalyzing && !result && !errorMessage && (
        <p className="text-base leading-relaxed text-slate-300">
          Ready to assist. Tap <strong className="text-white">Scan Surroundings</strong>,{" "}
          <strong className="text-white">Ask Lukas</strong>, or{" "}
          <strong className="text-white">Read Text</strong> and Lukas will
          describe what your camera sees and speak the answer aloud.
        </p>
      )}
    </section>
  );
}
