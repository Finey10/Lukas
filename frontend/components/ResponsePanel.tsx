import type {
  LukasMode,
  LukasResponseItem,
  ResponsePanelState,
  TextScaleOption,
} from "@backend/types";

interface ResponsePanelProps {
  panelState: ResponsePanelState;
  responseItem: LukasResponseItem | null;
  loadingMode: LukasMode | null;
  errorMessage: string | null;
  isSpeaking: boolean;
  isSpeechOutputSupported: boolean;
  textScale: TextScaleOption;
  highContrastBorders: boolean;
  onRepeatResponse: () => void;
  onStopSpeaking: () => void;
  onRetryAction?: () => void;
  onClearError?: () => void;
}

const MODE_LABELS: Record<LukasMode, string> = {
  scan: "Scene Scan",
  ask: "Ask Lukas",
  read_text: "Read Text",
};

const TEXT_SCALE_CLASSES: Record<TextScaleOption, string> = {
  normal: "text-base sm:text-lg leading-relaxed",
  large: "text-lg sm:text-xl leading-relaxed",
  xl: "text-xl sm:text-2xl leading-relaxed",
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
  panelState,
  responseItem,
  loadingMode,
  errorMessage,
  isSpeaking,
  isSpeechOutputSupported,
  textScale,
  highContrastBorders,
  onRepeatResponse,
  onStopSpeaking,
  onRetryAction,
  onClearError,
}: ResponsePanelProps) {
  const hasSuccessText =
    panelState === "success" && responseItem !== null;

  return (
    <section
      aria-labelledby="response-panel-heading"
      aria-live="polite"
      className={`flex flex-col gap-4 rounded-3xl bg-[#0B142B] p-5 shadow-[0_14px_40px_rgba(0,0,0,0.42)] sm:p-6 ${
        highContrastBorders
          ? "border-2 border-cyan-300"
          : "border-2 border-cyan-500/35"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="response-panel-heading"
          className="text-base font-bold text-white sm:text-lg"
        >
          Scene Description
        </h2>

        <div className="flex items-center gap-2">
          {panelState === "loading" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/60 bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-200">
              <span
                className="h-2 w-2 rounded-full bg-sky-300 animate-pulse"
                aria-hidden="true"
              />
              Thinking
            </span>
          )}

          {isSpeaking && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200">
              <span
                className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse"
                aria-hidden="true"
              />
              Speaking
            </span>
          )}

          {hasSuccessText && (
            <span className="rounded-full border border-cyan-500/40 bg-[#111D3D] px-3 py-1 text-xs font-semibold text-cyan-300">
              {MODE_LABELS[responseItem.mode]}
              {responseItem.timestamp
                ? ` · ${formatTime(responseItem.timestamp)}`
                : ""}
            </span>
          )}
        </div>
      </div>

      {/* Empty State */}
      {panelState === "empty" && (
        <div className="rounded-2xl border border-dashed border-cyan-500/30 bg-[#050A18]/60 p-4">
          <p className={`${TEXT_SCALE_CLASSES[textScale]} text-slate-200`}>
            No scene description yet. Capture an image or tap{" "}
            <strong className="text-white">Scan Surroundings</strong>,{" "}
            <strong className="text-white">Ask Lukas</strong>, or{" "}
            <strong className="text-white">Read Text</strong> to hear what your
            camera sees.
          </p>
        </div>
      )}

      {/* Thinking / Loading State */}
      {panelState === "loading" && (
        <div className="space-y-3 py-1" aria-busy="true">
          <p className="text-sm font-semibold text-cyan-300">
            {loadingMode === "read_text"
              ? "Thinking… Reading visible text with Lukas AI…"
              : loadingMode === "ask"
              ? "Thinking… Answering your question with Lukas AI…"
              : "Thinking… Analyzing surroundings with Lukas AI…"}
          </p>
          <div className="space-y-2.5" aria-hidden="true">
            <div className="h-4 w-11/12 animate-pulse rounded-md bg-cyan-400/25" />
            <div className="h-4 w-5/6 animate-pulse rounded-md bg-cyan-400/20" />
            <div className="h-4 w-2/3 animate-pulse rounded-md bg-cyan-400/15" />
          </div>
        </div>
      )}

      {/* Error State with Retry */}
      {panelState === "error" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-400/60 bg-rose-950/60 p-4 text-rose-100"
        >
          <div className="space-y-1">
            <p className="text-base font-bold text-rose-200">
              Unable to Complete Request
            </p>
            <p className="text-sm leading-relaxed text-rose-100">
              {errorMessage ??
                "Something went wrong. Please check your permissions or connection and try again."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onRetryAction && (
              <button
                type="button"
                onClick={onRetryAction}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-cyan-400 px-4 py-2 text-sm font-bold text-[#050A18] transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
              >
                Try Again
              </button>
            )}
            {onClearError && (
              <button
                type="button"
                onClick={onClearError}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-300/60 bg-rose-900/50 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-800/70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* Success State */}
      {hasSuccessText && (
        <div className="space-y-3.5">
          {responseItem.question && (
            <p className="rounded-xl border border-cyan-500/25 bg-[#050A18]/75 px-3.5 py-2.5 text-sm text-cyan-200">
              <span className="font-semibold text-cyan-300">You asked: </span>
              “{responseItem.question}”
            </p>
          )}

          <p className={`${TEXT_SCALE_CLASSES[textScale]} font-medium text-white`}>
            {responseItem.description}
          </p>

          {responseItem.caution && (
            <div
              role="note"
              className="rounded-xl border border-amber-400/60 bg-amber-950/55 px-3.5 py-2.5 text-sm leading-relaxed text-amber-100"
            >
              <span className="font-bold text-amber-200">Note: </span>
              {responseItem.caution}
            </div>
          )}

          {responseItem.detectedText && responseItem.detectedText.length > 0 && (
            <div className="rounded-xl border border-cyan-500/30 bg-[#050A18]/75 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Detected Text
              </p>
              <ul className="mt-2 space-y-1 text-sm text-slate-100">
                {responseItem.detectedText.map((line, idx) => (
                  <li key={`${idx}-${line}`} className="leading-snug">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {responseItem.objects && responseItem.objects.length > 0 && (
            <div aria-label="Identified objects">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                Detected Objects (
                {responseItem.objects[0]?.source === "yolo"
                  ? "YOLO Grounded"
                  : "Fallback"}
                )
              </p>
              <div className="flex flex-wrap gap-2">
                {responseItem.objects.map((obj, idx) => (
                  <span
                    key={`${idx}-${obj.name}-${obj.position}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-[#111D3D] px-3 py-1 text-xs font-semibold text-slate-100"
                  >
                    <span>{obj.name}</span>
                    <span className="text-cyan-300">· {obj.position}</span>
                    {obj.source === "yolo" && (
                      <span className="text-slate-300">
                        · {Math.round(obj.confidence * 100)}%
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Repeat Response / Stop Speaking Control */}
      <div className="pt-1">
        <button
          type="button"
          onClick={isSpeaking ? onStopSpeaking : onRepeatResponse}
          disabled={!hasSuccessText || !isSpeechOutputSupported}
          aria-pressed={isSpeaking}
          className={`flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl border px-5 py-3 text-base font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-[#050A18]/60 disabled:text-slate-500 ${
            isSpeaking
              ? "border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
              : "border-cyan-400/50 bg-[#111D3D] text-cyan-100 hover:border-cyan-300 hover:bg-[#172852]"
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
              <rect
                x="6"
                y="6"
                width="12"
                height="12"
                rx="2"
                fill="currentColor"
              />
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
      </div>
    </section>
  );
}
