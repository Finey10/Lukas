import type {
  CameraStatus,
  MicrophoneStatus,
  VoiceInteractionStage,
  YoloStatus,
} from "@backend/types";

interface StatusIndicatorsProps {
  cameraStatus: CameraStatus;
  microphoneStatus: MicrophoneStatus;
  yoloStatus: YoloStatus;
  interactionStage: VoiceInteractionStage;
  onStartCamera: () => void;
}

interface BadgeStyle {
  label: string;
  containerClass: string;
  dotClass: string;
}

function getCameraBadge(status: CameraStatus): BadgeStyle {
  switch (status) {
    case "ready":
      return {
        label: "Camera: Ready",
        containerClass: "border-emerald-400/40 bg-emerald-950/50 text-emerald-200",
        dotClass: "bg-emerald-400",
      };
    case "initializing":
      return {
        label: "Camera: Starting",
        containerClass: "border-cyan-400/40 bg-cyan-950/50 text-cyan-200",
        dotClass: "bg-cyan-400 animate-pulse",
      };
    case "stopped":
      return {
        label: "Camera: Stopped",
        containerClass: "border-slate-500/50 bg-slate-900/70 text-slate-200",
        dotClass: "bg-slate-400",
      };
    case "denied":
      return {
        label: "Camera: Permission Denied",
        containerClass: "border-amber-400/50 bg-amber-950/60 text-amber-200",
        dotClass: "bg-amber-400",
      };
    case "unavailable":
      return {
        label: "Camera: Unavailable",
        containerClass: "border-rose-400/50 bg-rose-950/60 text-rose-200",
        dotClass: "bg-rose-400",
      };
    case "error":
      return {
        label: "Camera: Error",
        containerClass: "border-rose-400/50 bg-rose-950/60 text-rose-200",
        dotClass: "bg-rose-400",
      };
  }
}

function getMicrophoneBadge(status: MicrophoneStatus): BadgeStyle {
  switch (status) {
    case "ready":
      return {
        label: "Microphone: Ready",
        containerClass: "border-emerald-400/40 bg-emerald-950/50 text-emerald-200",
        dotClass: "bg-emerald-400",
      };
    case "listening":
      return {
        label: "Microphone: Listening",
        containerClass: "border-cyan-300 bg-cyan-900/60 text-cyan-100",
        dotClass: "bg-cyan-300 animate-ping",
      };
    case "denied":
      return {
        label: "Microphone: Permission Denied",
        containerClass: "border-amber-400/50 bg-amber-950/60 text-amber-200",
        dotClass: "bg-amber-400",
      };
    case "unsupported":
      return {
        label: "Microphone: Voice Unsupported",
        containerClass: "border-amber-400/50 bg-amber-950/60 text-amber-200",
        dotClass: "bg-amber-400",
      };
    case "error":
      return {
        label: "Microphone: Retry Needed",
        containerClass: "border-rose-400/50 bg-rose-950/60 text-rose-200",
        dotClass: "bg-rose-400",
      };
  }
}

function getYoloBadge(status: YoloStatus): BadgeStyle {
  switch (status) {
    case "ready":
      return {
        label: "Vision: YOLO Ready",
        containerClass: "border-emerald-400/40 bg-emerald-950/50 text-emerald-200",
        dotClass: "bg-emerald-400",
      };
    case "loading":
      return {
        label: "Vision: Loading YOLO",
        containerClass: "border-cyan-400/40 bg-cyan-950/50 text-cyan-200",
        dotClass: "bg-cyan-400 animate-pulse",
      };
    case "error":
      return {
        label: "Vision: Groq Fallback",
        containerClass: "border-amber-400/50 bg-amber-950/60 text-amber-200",
        dotClass: "bg-amber-400",
      };
  }
}

function getStageBadge(stage: VoiceInteractionStage): BadgeStyle | null {
  switch (stage) {
    case "listening":
      return {
        label: "Status: Listening",
        containerClass: "border-cyan-300 bg-cyan-500/20 text-cyan-100",
        dotClass: "bg-cyan-300 animate-ping",
      };
    case "thinking":
      return {
        label: "Status: Thinking",
        containerClass: "border-sky-300 bg-sky-500/20 text-sky-100",
        dotClass: "bg-sky-300 animate-pulse",
      };
    case "speaking":
      return {
        label: "Status: Speaking",
        containerClass: "border-emerald-300 bg-emerald-500/20 text-emerald-100",
        dotClass: "bg-emerald-300 animate-pulse",
      };
    case "error":
      return {
        label: "Status: Attention Needed",
        containerClass: "border-rose-400/60 bg-rose-950/60 text-rose-200",
        dotClass: "bg-rose-400",
      };
    case "idle":
      return null;
  }
}

export function StatusIndicators({
  cameraStatus,
  microphoneStatus,
  yoloStatus,
  interactionStage,
  onStartCamera,
}: StatusIndicatorsProps) {
  const camBadge = getCameraBadge(cameraStatus);
  const micBadge = getMicrophoneBadge(microphoneStatus);
  const yoloBadge = getYoloBadge(yoloStatus);
  const stageBadge = getStageBadge(interactionStage);
  const showStartAction =
    cameraStatus === "stopped" ||
    cameraStatus === "denied" ||
    cameraStatus === "unavailable" ||
    cameraStatus === "error";

  return (
    <section
      aria-label="Device and assistant status"
      className="flex flex-wrap items-center gap-2.5"
    >
      <div
        role="status"
        className={`inline-flex min-h-[40px] items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-sm font-medium ${camBadge.containerClass}`}
      >
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${camBadge.dotClass}`}
          aria-hidden="true"
        />
        <span>{camBadge.label}</span>
      </div>

      <div
        role="status"
        className={`inline-flex min-h-[40px] items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-sm font-medium ${micBadge.containerClass}`}
      >
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${micBadge.dotClass}`}
          aria-hidden="true"
        />
        <span>{micBadge.label}</span>
      </div>

      <div
        role="status"
        className={`inline-flex min-h-[40px] items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-sm font-medium ${yoloBadge.containerClass}`}
      >
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${yoloBadge.dotClass}`}
          aria-hidden="true"
        />
        <span>{yoloBadge.label}</span>
      </div>

      {stageBadge && (
        <div
          role="status"
          className={`inline-flex min-h-[40px] items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-sm font-bold ${stageBadge.containerClass}`}
        >
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${stageBadge.dotClass}`}
            aria-hidden="true"
          />
          <span>{stageBadge.label}</span>
        </div>
      )}

      {showStartAction && (
        <button
          type="button"
          onClick={onStartCamera}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-cyan-400/60 bg-cyan-500/15 px-4 py-1.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
        >
          {cameraStatus === "stopped" ? "Start Camera" : "Retry Camera"}
        </button>
      )}
    </section>
  );
}
