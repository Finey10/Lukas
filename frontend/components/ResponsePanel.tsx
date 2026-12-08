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
      className={`flex flex-col gap-4 rounded-3xl bg-[#1B1614]/92 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-md sm:p-6 ${
        highContrastBorders
          ? "border-2 border-[#D6BE96]"
          : "border border-[#C8AD7F]/30"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="response-panel-heading"
          className="text-lg font-semibold tracking-tight text-[#F4EFE6] sm:text-xl"
          style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
        >
          Scene Description
        </h2>

        <div className="flex items-center gap-2">
          {panelState === "loading" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8AD7F]/45 bg-[#5E1921]/70 px-3 py-1 text-xs font-medium text-[#F4EFE6]">
              <span
                className="h-2 w-2 rounded-full bg-[#C8AD7F] animate-pulse"
                aria-hidden="true"
              />
              Thinking
            </span>
          )}

          {isSpeaking && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8AD7F]/45 bg-[#110E0D]/80 px-3 py-1 text-xs font-medium text-[#F4EFE6]">
              <span
                className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"
                aria-hidden="true"
              />
              Speaking
            </span>
          )}

          {hasSuccessText && (
            <span className="rounded-full border border-[#C8AD7F]/35 bg-[#110E0D]/80 px-3 py-1 text-xs font-medium text-[#C8AD7F]">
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
        <div className="rounded-2xl border border-[#C8AD7F]/20 bg-[#110E0D]/60 p-4">
          <p className={`${TEXT_SCALE_CLASSES[textScale]} text-[#C2B8A3]`}>
            No scene description yet. Capture an image or tap{" "}
            <strong className="font-semibold text-[#F4EFE6]">Scan Surroundings</strong>,{" "}
            <strong className="font-semibold text-[#F4EFE6]">Ask Lukas</strong>, or{" "}
            <strong className="font-semibold text-[#F4EFE6]">Read Text</strong> to hear what your
            camera sees.
          </p>
        </div>
      )}

      {/* Thinking / Loading State */}
      {panelState === "loading" && (
        <div className="space-y-3 rounded-2xl border border-[#C8AD7F]/20 bg-[#110E0D]/60 p-4" aria-busy="true">
          <p className="text-sm font-medium text-[#C8AD7F]">
            {loadingMode === "read_text"
              ? "Thinking… Reading visible text with Lukas AI…"
              : loadingMode === "ask"
              ? "Thinking… Answering your question with Lukas AI…"
              : "Thinking… Analyzing surroundings with Lukas AI…"}
          </p>
          <div className="space-y-2.5" aria-hidden="true">
            <div className="h-4 w-11/12 animate-pulse rounded-md bg-[#C8AD7F]/20" />
            <div className="h-4 w-5/6 animate-pulse rounded-md bg-[#C8AD7F]/15" />
            <div className="h-4 w-2/3 animate-pulse rounded-md bg-[#C8AD7F]/10" />
          </div>
        </div>
      )}

      {/* Error State with Retry */}
      {panelState === "error" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-[#C8AD7F]/35 bg-[#5E1921]/35 p-4 text-[#F4EFE6]"
        >
          <div className="space-y-1">
            <p className="text-base font-semibold text-[#F4EFE6]">
              Unable to Complete Request
            </p>
            <p className="text-sm leading-relaxed text-[#C2B8A3]">
              {errorMessage ??
                "Something went wrong. Please check your permissions or connection and try again."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onRetryAction && (
              <button
                type="button"
                onClick={onRetryAction}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#C8AD7F]/50 bg-[#5E1921] px-4 py-2 text-sm font-semibold text-[#F4EFE6] transition hover:border-[#C8AD7F] hover:bg-[#6D1E27] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
              >
                Try Again
              </button>
            )}
            {onClearError && (
              <button
                type="button"
                onClick={onClearError}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#C8AD7F]/30 bg-[#110E0D]/70 px-4 py-2 text-sm font-medium text-[#F4EFE6] transition hover:border-[#C8AD7F] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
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
            <p className="rounded-xl border border-[#C8AD7F]/25 bg-[#110E0D]/65 px-3.5 py-2.5 text-sm text-[#F4EFE6]">
              <span className="font-semibold text-[#C8AD7F]">You asked: </span>
              “{responseItem.question}”
            </p>
          )}

          <p className={`${TEXT_SCALE_CLASSES[textScale]} font-normal text-[#F4EFE6]`}>
            {responseItem.description}
          </p>

          {responseItem.caution && (
            <div
              role="note"
              className="rounded-xl border border-[#C8AD7F]/40 bg-[#5E1921]/30 px-3.5 py-2.5 text-sm leading-relaxed text-[#F4EFE6]"
            >
              <span className="font-semibold text-[#C8AD7F]">Note: </span>
              {responseItem.caution}
            </div>
          )}

          {responseItem.detectedText && responseItem.detectedText.length > 0 && (
            <div className="rounded-xl border border-[#C8AD7F]/25 bg-[#110E0D]/65 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8AD7F]">
                Detected Text
              </p>
              <ul className="mt-2 space-y-1 text-sm text-[#F4EFE6]/90">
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
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8AD7F]">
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C8AD7F]/30 bg-[#110E0D]/75 px-3 py-1 text-xs font-medium text-[#F4EFE6]"
                  >
                    <span>{obj.name}</span>
                    <span className="text-[#C8AD7F]">· {obj.position}</span>
                    {obj.source === "yolo" && (
                      <span className="text-[#C2B8A3]">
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
          className={`flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl border px-5 py-3 text-base font-semibold tracking-wide transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 disabled:cursor-not-allowed disabled:border-[#C8AD7F]/15 disabled:bg-[#110E0D]/45 disabled:text-[#C2B8A3]/40 ${
            isSpeaking
              ? "border-[#C8AD7F]/65 bg-[#5E1921] text-[#F4EFE6] hover:bg-[#6D1E27]"
              : "border-[#C8AD7F]/40 bg-[#110E0D]/80 text-[#F4EFE6] hover:border-[#C8AD7F] hover:bg-[#241D1A]"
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
