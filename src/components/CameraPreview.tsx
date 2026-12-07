import type { CameraFacingMode, CameraStatus } from "@/types/lukas";

interface CameraPreviewProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  facingMode: CameraFacingMode;
  hasMultipleCameras: boolean;
  errorMessage: string | null;
  isAnalyzing: boolean;
  activeModeLabel: string | null;
  onRetryCamera: () => void;
  onSwitchCamera: () => void;
}

export function CameraPreview({
  videoRef,
  status,
  facingMode,
  hasMultipleCameras,
  errorMessage,
  isAnalyzing,
  activeModeLabel,
  onRetryCamera,
  onSwitchCamera,
}: CameraPreviewProps) {
  const isReady = status === "ready";
  const isInitializing = status === "initializing";

  return (
    <section
      aria-labelledby="camera-section-heading"
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="camera-section-heading"
          className="text-base font-semibold text-slate-100"
        >
          Camera Preview
        </h2>

        {isReady && hasMultipleCameras && (
          <button
            type="button"
            onClick={onSwitchCamera}
            aria-label={`Switch camera. Currently using ${
              facingMode === "environment" ? "rear" : "front"
            } camera.`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-500/40 bg-[#0B142B] px-3.5 py-2 text-sm font-semibold text-cyan-200 transition hover:border-cyan-400 hover:bg-[#111D3D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-cyan-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 13a3 3 0 0 1 5.12-2.12M15 13a3 3 0 0 1-5.12 2.12"
              />
            </svg>
            <span>{facingMode === "environment" ? "Rear" : "Front"} Camera</span>
          </button>
        )}
      </div>

      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-cyan-500/30 bg-[#0B142B] shadow-[0_12px_40px_rgba(0,0,0,0.45)] sm:aspect-video"
        aria-busy={isAnalyzing}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Live smartphone camera feed for Lukas AI scene analysis"
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            isReady ? "opacity-100" : "opacity-0"
          } ${facingMode === "user" ? "-scale-x-100" : ""}`}
        />

        {/* Subtle corner reticle for low-vision framing cues */}
        {isReady && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-xl border border-cyan-400/20"
          />
        )}

        {/* Initializing state */}
        {isInitializing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0B142B] p-6 text-center">
            <div
              className="h-10 w-10 animate-spin rounded-full border-4 border-cyan-400/30 border-t-cyan-400"
              aria-hidden="true"
            />
            <p className="text-base font-medium text-slate-100">
              Starting camera preview…
            </p>
            <p className="max-w-sm text-sm text-slate-300">
              Please allow camera access if prompted by your browser.
            </p>
          </div>
        )}

        {/* Denied / Unavailable / Error fallback */}
        {!isReady && !isInitializing && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#0B142B] p-6 text-center"
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/40 bg-amber-950/60 text-amber-300"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                />
              </svg>
            </div>
            <div className="space-y-1.5">
              <p className="text-base font-semibold text-white">
                Camera Preview Unavailable
              </p>
              <p className="max-w-md text-sm leading-relaxed text-slate-200">
                {errorMessage ??
                  "Lukas AI needs camera access to describe your surroundings."}
              </p>
            </div>
            <button
              type="button"
              onClick={onRetryCamera}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-cyan-400 px-5 py-2.5 text-base font-bold text-[#050A18] transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
            >
              Retry Camera Access
            </button>
          </div>
        )}

        {/* Active Gemini analysis overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#050A18]/75 backdrop-blur-xs">
            <div
              className="h-12 w-12 animate-spin rounded-full border-4 border-cyan-300/30 border-t-cyan-300"
              aria-hidden="true"
            />
            <p className="rounded-full border border-cyan-400/40 bg-[#0B142B]/90 px-4 py-1.5 text-sm font-semibold text-cyan-200">
              {activeModeLabel ?? "Analyzing surroundings…"}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
