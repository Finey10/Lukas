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
        containerClass: "border-[#C8AD7F]/30 bg-[#1B1614]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-emerald-400",
      };
    case "initializing":
      return {
        label: "Camera: Starting",
        containerClass: "border-[#C8AD7F]/35 bg-[#1B1614]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-[#C8AD7F] animate-pulse",
      };
    case "stopped":
      return {
        label: "Camera: Stopped",
        containerClass: "border-[#C8AD7F]/20 bg-[#1B1614]/75 text-[#C2B8A3] backdrop-blur-md",
        dotClass: "bg-[#C2B8A3]/60",
      };
    case "denied":
      return {
        label: "Camera: Permission Denied",
        containerClass: "border-[#C8AD7F]/45 bg-[#5E1921]/70 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-[#C8AD7F]",
      };
    case "unavailable":
      return {
        label: "Camera: Unavailable",
        containerClass: "border-[#C8AD7F]/45 bg-[#5E1921]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-rose-400",
      };
    case "error":
      return {
        label: "Camera: Error",
        containerClass: "border-[#C8AD7F]/45 bg-[#5E1921]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-rose-400",
      };
  }
}

function getMicrophoneBadge(status: MicrophoneStatus): BadgeStyle {
  switch (status) {
    case "ready":
      return {
        label: "Microphone: Ready",
        containerClass: "border-[#C8AD7F]/30 bg-[#1B1614]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-emerald-400",
      };
    case "listening":
      return {
        label: "Microphone: Listening",
        containerClass: "border-[#C8AD7F] bg-[#5E1921] text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-[#C8AD7F] animate-ping",
      };
    case "denied":
      return {
        label: "Microphone: Permission Denied",
        containerClass: "border-[#C8AD7F]/45 bg-[#5E1921]/70 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-[#C8AD7F]",
      };
    case "unsupported":
      return {
        label: "Microphone: Voice Unsupported",
        containerClass: "border-[#C8AD7F]/45 bg-[#5E1921]/70 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-[#C8AD7F]",
      };
    case "error":
      return {
        label: "Microphone: Retry Needed",
        containerClass: "border-[#C8AD7F]/45 bg-[#5E1921]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-rose-400",
      };
  }
}

function getYoloBadge(status: YoloStatus): BadgeStyle {
  switch (status) {
    case "ready":
      return {
        label: "Vision: YOLO Ready",
        containerClass: "border-[#C8AD7F]/30 bg-[#1B1614]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-emerald-400",
      };
    case "loading":
      return {
        label: "Vision: Loading YOLO",
        containerClass: "border-[#C8AD7F]/35 bg-[#1B1614]/85 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-[#C8AD7F] animate-pulse",
      };
    case "error":
      return {
        label: "Vision: Groq Fallback",
        containerClass: "border-[#C8AD7F]/45 bg-[#5E1921]/70 text-[#F4EFE6] backdrop-blur-md",
        dotClass: "bg-[#C8AD7F]",
      };
  }
}

function getStageBadge(stage: VoiceInteractionStage): BadgeStyle | null {
  switch (stage) {
    case "listening":
      return {
        label: "Status: Listening",
        containerClass: "border-[#C8AD7F] bg-[#5E1921] text-[#F4EFE6]",
        dotClass: "bg-[#C8AD7F] animate-ping",
      };
    case "thinking":
      return {
        label: "Status: Thinking",
        containerClass: "border-[#C8AD7F]/60 bg-[#1B1614]/90 text-[#C8AD7F]",
        dotClass: "bg-[#C8AD7F] animate-pulse",
      };
    case "speaking":
      return {
        label: "Status: Speaking",
        containerClass: "border-[#C8AD7F]/50 bg-[#1B1614]/90 text-[#F4EFE6]",
        dotClass: "bg-emerald-400 animate-pulse",
      };
    case "paused":
      return {
        label: "Status: Speech Paused",
        containerClass: "border-amber-300 bg-amber-500/20 text-amber-100",
        dotClass: "bg-amber-300",
      };
    case "error":
      return {
        label: "Status: Attention Needed",
        containerClass: "border-[#C8AD7F]/50 bg-[#5E1921]/85 text-[#F4EFE6]",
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
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#C8AD7F]/55 bg-[#5E1921] px-4 py-1.5 text-sm font-medium text-[#F4EFE6] transition hover:border-[#C8AD7F] hover:bg-[#6D1E27] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
        >
          {cameraStatus === "stopped" ? "Start Camera" : "Retry Camera"}
        </button>
      )}
    </section>
  );
}
