export type LukasMode = "scan" | "ask" | "read_text";

export type CameraStatus =
  | "initializing"
  | "ready"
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

export type CameraFacingMode = "environment" | "user";

export type LukasApiErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_REQUEST"
  | "INVALID_IMAGE"
  | "EMPTY_RESPONSE"
  | "GEMINI_API_ERROR";

export interface AnalyzeRequestPayload {
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  mode: LukasMode;
  question?: string;
}

export interface AnalyzeSuccessResponse {
  mode: LukasMode;
  description: string;
  question?: string;
  model: string;
  timestamp: string;
}

export interface AnalyzeErrorResponse {
  error: string;
  code: LukasApiErrorCode;
}

export interface LukasInteractionResult {
  id: string;
  mode: LukasMode;
  description: string;
  question?: string;
  model: string;
  timestamp: string;
}

export interface AnnouncementMessage {
  id: number;
  text: string;
  priority: "polite" | "assertive";
}
