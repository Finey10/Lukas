import type {
  CameraDeviceOption,
  CameraFacingMode,
  CameraStatus,
  CapturedImage,
} from "@backend/types";

interface CameraViewProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  facingMode: CameraFacingMode;
  hasMultipleCameras: boolean;
  availableCameras: CameraDeviceOption[];
  selectedDeviceId: string;
  errorMessage: string | null;
  capturedImage: CapturedImage | null;
  isCapturing: boolean;
  isLoading: boolean;
  loadingLabel?: string;
  highContrastBorders?: boolean;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onSwitchCamera: () => void;
  onSelectCamera: (deviceId: string) => void;
  onCaptureImage: () => void;
  onRetakeImage: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function CameraView({
  videoRef,
  status,
  facingMode,
  hasMultipleCameras,
  availableCameras,
  selectedDeviceId,
  errorMessage,
  capturedImage,
  isCapturing,
  isLoading,
  loadingLabel = "Scanning surroundings…",
  highContrastBorders = false,
  onStartCamera,
  onStopCamera,
  onSwitchCamera,
  onSelectCamera,
  onCaptureImage,
  onRetakeImage,
}: CameraViewProps) {
  const isReady = status === "ready";
  const isInitializing = status === "initializing";
  const isStopped = status === "stopped";
  const hasErrorState =
    status === "denied" || status === "unavailable" || status === "error";
  const hasCapturedPreview = capturedImage !== null;

  return (
    <section
      aria-labelledby="camera-view-heading"
      className="flex flex-col gap-3"
    >
      {/* Header Row with Camera Start/Stop & Switch Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2
          id="camera-view-heading"
          className="text-base font-semibold text-slate-100"
        >
          {hasCapturedPreview ? "Captured Frame Preview" : "Camera Preview"}
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {isReady && hasMultipleCameras && !hasCapturedPreview && (
            <button
              type="button"
              onClick={onSwitchCamera}
              aria-label={`Switch camera. Currently using ${
                facingMode === "environment" ? "rear" : "front"
              } camera.`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/50 bg-[#0B142B] px-3.5 py-2 text-sm font-semibold text-cyan-200 transition hover:border-cyan-300 hover:bg-[#111D3D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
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
              <span>
                {facingMode === "environment" ? "Rear" : "Front"} Camera
              </span>
            </button>
          )}

          {isReady ? (
            <button
              type="button"
              onClick={onStopCamera}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-950/40 px-3.5 py-2 text-sm font-semibold text-rose-200 transition hover:border-rose-300 hover:bg-rose-900/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
            >
              <span
                className="h-2.5 w-2.5 rounded-xs bg-rose-400"
                aria-hidden="true"
              />
              <span>Stop Camera</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartCamera}
              disabled={isInitializing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-3.5 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
            >
              <span
                className="h-2.5 w-2.5 rounded-full bg-cyan-300"
                aria-hidden="true"
              />
              <span>{isInitializing ? "Starting…" : "Start Camera"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Camera Source Selector (allows picking Iriun Webcam or phone/USB cameras directly) */}
      {availableCameras.length > 0 && (
        <div className="flex flex-col gap-1.5 rounded-2xl border border-cyan-500/25 bg-[#0B142B] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <label
            htmlFor="lukas-camera-select"
            className="shrink-0 text-xs font-semibold uppercase tracking-wider text-cyan-300"
          >
            Camera Source
          </label>
          <select
            id="lukas-camera-select"
            value={selectedDeviceId}
            onChange={(e) => onSelectCamera(e.target.value)}
            disabled={isInitializing || isLoading}
            className="min-h-[44px] w-full rounded-xl border border-cyan-500/35 bg-[#050A18] px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 disabled:opacity-60"
          >
            {availableCameras.map((cam, index) => (
              <option key={`${cam.deviceId}-${index}`} value={cam.deviceId}>
                {cam.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Viewport Box */}
      <div
        className={`relative min-h-[280px] aspect-[4/3] w-full overflow-hidden rounded-3xl bg-[#0B142B] shadow-[0_16px_44px_rgba(0,0,0,0.5)] sm:min-h-[340px] lg:min-h-[400px] ${
          highContrastBorders
            ? "border-2 border-cyan-300"
            : "border-2 border-cyan-500/35"
        }`}
        aria-busy={isLoading || isCapturing}
      >
        {/* Keep video mounted so stream stays attached while inspecting captured frame */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Live camera preview for Lukas AI"
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            isReady && !hasCapturedPreview ? "opacity-100" : "opacity-0"
          } ${facingMode === "user" ? "-scale-x-100" : ""}`}
        />

        {/* Captured JPEG Preview */}
        {hasCapturedPreview && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={capturedImage.previewUrl}
              alt={`Captured camera image, ${capturedImage.width} by ${capturedImage.height} pixels`}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute left-4 top-4 inline-flex flex-wrap items-center gap-2 rounded-full border border-cyan-300/60 bg-[#050A18]/85 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 backdrop-blur-xs">
              <span
                className="h-2 w-2 rounded-full bg-cyan-300"
                aria-hidden="true"
              />
              <span>
                Captured JPEG · {formatFileSize(capturedImage.sizeBytes)} ·{" "}
                {capturedImage.width}×{capturedImage.height}
              </span>
            </div>
          </>
        )}

        {/* Framing corners on live view */}
        {isReady && !hasCapturedPreview && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-2xl border border-cyan-300/25"
            >
              <span className="absolute -left-0.5 -top-0.5 h-6 w-6 rounded-tl-xl border-l-3 border-t-3 border-cyan-400/70" />
              <span className="absolute -right-0.5 -top-0.5 h-6 w-6 rounded-tr-xl border-r-3 border-t-3 border-cyan-400/70" />
              <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-3 border-l-3 border-cyan-400/70" />
              <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-3 border-r-3 border-cyan-400/70" />
            </div>

            {!isLoading && (
              <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-[#050A18]/80 px-3 py-1 text-xs font-semibold text-cyan-200 backdrop-blur-xs">
                <span
                  className="h-2 w-2 rounded-full bg-emerald-400"
                  aria-hidden="true"
                />
                <span>Live View</span>
              </div>
            )}
          </>
        )}

        {/* Initializing state */}
        {isInitializing && !hasCapturedPreview && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0B142B] p-6 text-center">
            <div
              className="h-11 w-11 animate-spin rounded-full border-4 border-cyan-400/30 border-t-cyan-400"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-white">
              Starting camera preview…
            </p>
            <p className="max-w-sm text-sm text-slate-300">
              Please allow camera access if prompted by your browser.
            </p>
          </div>
        )}

        {/* Stopped state */}
        {isStopped && !hasCapturedPreview && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#0B142B] p-6 text-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/40 bg-[#111D3D] text-cyan-300"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-7 w-7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14M4 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <p className="text-lg font-bold text-white">Camera Paused</p>
              <p className="max-w-sm text-sm text-slate-300">
                Your camera stream is stopped. Tap Start Camera whenever you
                are ready to resume live preview.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartCamera}
              className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-cyan-400 px-6 py-3 text-base font-bold text-[#050A18] transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
            >
              Start Camera
            </button>
          </div>
        )}

        {/* Permission denied / Unavailable / Error fallback */}
        {hasErrorState && !hasCapturedPreview && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#0B142B] p-6 text-center"
          >
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-950/60 text-amber-300"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-7 w-7"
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
              <p className="text-lg font-bold text-white">
                Camera Preview Unavailable
              </p>
              <p className="max-w-md text-sm leading-relaxed text-slate-200">
                {errorMessage ??
                  "Lukas AI needs camera access to preview your surroundings."}
              </p>
            </div>

            <button
              type="button"
              onClick={onStartCamera}
              className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-cyan-400 px-6 py-3 text-base font-bold text-[#050A18] transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
            >
              Retry Camera Access
            </button>
          </div>
        )}

        {/* Loading overlay */}
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#050A18]/80 backdrop-blur-xs">
            <div
              className="h-12 w-12 animate-spin rounded-full border-4 border-cyan-300/30 border-t-cyan-300"
              aria-hidden="true"
            />
            <p className="rounded-full border border-cyan-400/50 bg-[#0B142B] px-4 py-2 text-sm font-semibold text-cyan-200">
              {loadingLabel}
            </p>
          </div>
        )}
      </div>

      {/* Primary Camera Action Row: Capture Image / Retake Image */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {!hasCapturedPreview ? (
          <button
            type="button"
            onClick={onCaptureImage}
            disabled={!isReady || isCapturing || isLoading}
            className={`sm:col-span-2 flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 text-base font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-[#0B142B]/60 disabled:text-slate-500 ${
              highContrastBorders
                ? "border-cyan-300 bg-[#111D3D] text-cyan-100 hover:bg-[#172852]"
                : "border-cyan-400/60 bg-[#111D3D] text-cyan-100 hover:border-cyan-300 hover:bg-[#172852]"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0 text-cyan-300"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"
              />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            <span>{isCapturing ? "Capturing JPEG…" : "Capture Image"}</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onRetakeImage}
              disabled={isLoading}
              className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-amber-400/70 bg-amber-500/20 px-5 py-3 text-base font-bold text-amber-100 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"
                />
              </svg>
              <span>Retake Image</span>
            </button>

            <button
              type="button"
              onClick={onCaptureImage}
              disabled={!isReady || isCapturing || isLoading}
              className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-cyan-400/50 bg-[#111D3D] px-5 py-3 text-base font-bold text-cyan-100 transition hover:border-cyan-300 hover:bg-[#172852] disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
            >
              <span>
                {isCapturing ? "Capturing…" : "Capture New Frame"}
              </span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
