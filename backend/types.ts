export type AnalysisIntent = "SCAN_SURROUNDINGS" | "READ_TEXT" | "ASK_LUKAS";

export type LukasMode = "scan" | "ask" | "read_text";

export type ObjectPosition = "left" | "center" | "right" | "unknown";

export type DetectionSource = "yolo" | "groq-fallback";

export interface DetectedObject {
  name: string;
  position: ObjectPosition;
  confidence: number;
  source: DetectionSource;
}

export interface YoloDetection extends DetectedObject {
  source: "yolo";
  bbox: [number, number, number, number];
}

export type YoloStatus = "loading" | "ready" | "error";

export interface AnalyzeApiSuccessResponse {
  summary: string;
  objects: DetectedObject[];
  detectedText: string[];
  answer: string;
  caution: string | null;
}

export type AnalyzeApiErrorCode =
  | "MISSING_API_KEY"
  | "MISSING_MODEL"
  | "INVALID_REQUEST"
  | "INVALID_IMAGE"
  | "IMAGE_TOO_LARGE"
  | "RATE_LIMIT_EXCEEDED"
  | "MODEL_UNAVAILABLE"
  | "NETWORK_TIMEOUT"
  | "INVALID_AI_RESPONSE"
  | "GROQ_API_ERROR";

export interface AnalyzeApiErrorResponse {
  error: string;
  code: AnalyzeApiErrorCode;
}

export type CameraStatus =
  | "initializing"
  | "ready"
  | "stopped"
  | "denied"
  | "unavailable"
  | "error";

export type MicrophoneStatus =
  | "ready"
  | "listening"
  | "denied"
  | "unsupported"
  | "error";

export type SpeechOutputStatus = "idle" | "speaking" | "unsupported";

export type VoiceInteractionStage =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "error";

export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

export type CameraFacingMode = "environment" | "user";

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

export type TextScaleOption = "normal" | "large" | "xl";

export type ResponsePanelState = "empty" | "loading" | "success" | "error";

export interface CapturedImage {
  blob: Blob;
  previewUrl: string;
  mimeType: "image/jpeg";
  width: number;
  height: number;
  sizeBytes: number;
  capturedAt: string;
}

export interface LukasResponseItem {
  id: string;
  mode: LukasMode;
  description: string;
  summary?: string;
  objects?: DetectedObject[];
  detectedText?: string[];
  caution?: string | null;
  question?: string;
  timestamp: string;
}

export interface AccessibilityPreferences {
  autoSpeak: boolean;
  textScale: TextScaleOption;
  highContrastBorders: boolean;
}

export interface AnnouncementMessage {
  id: number;
  text: string;
  priority: "polite" | "assertive";
}
