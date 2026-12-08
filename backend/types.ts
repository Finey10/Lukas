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
  /** How long the AI provider asked us to wait before retrying (ms). */
  retryAfterMs?: number;
}

// --- Campus Intelligence System ---

export type FacilityCategory =
  | "Academic"
  | "Administration"
  | "Library"
  | "Washroom"
  | "Accessibility"
  | "Common Area"
  | "Other";

export interface CampusFacility {
  id: string;
  name: string;
  category: FacilityCategory;
  building: string;
  floor: string;
  landmark: string;
  description: string;
  accessibilityInfo: string;
  verified: boolean;
  lastVerifiedDate: string | null;
  isDemoSeed?: boolean;
}

export interface CampusAskResponse {
  answer: string;
  found: boolean;
  verified: boolean;
  sourceLabel: string;
  matchedFacilities: CampusFacility[];
}

// --- Smart Campus Notice Reader ---

export type NoticeConfidence = "high" | "medium" | "low";

export interface StructuredNotice {
  title: string | null;
  eventDescription: string | null;
  date: string | null;
  time: string | null;
  venue: string | null;
  registrationDeadline: string | null;
  contactInfo: string | null;
  importantInstructions: string[];
  rawText: string;
  spokenSummary: string;
  confidence: NoticeConfidence;
  uncertaintyNote: string | null;
}

export interface NoticeFollowUpResponse {
  answer: string;
  confidence: NoticeConfidence;
  uncertaintyNote: string | null;
}

// --- Accessibility Issue Reporting ---

export type IssueCategory =
  | "Blocked Ramp"
  | "Broken Lift"
  | "Obstructed Tactile Paving"
  | "Inaccessible Entrance"
  | "Unavailable Accessible Washroom"
  | "Other Barrier";

export type ReportStatus =
  | "Pending"
  | "Acknowledged"
  | "In Progress"
  | "Resolved";

export interface AccessibilityReport {
  id: string;
  location: string;
  category: IssueCategory;
  description: string;
  reportedAt: string;
  imageDataUrl?: string;
  status: ReportStatus;
  adminNote?: string;
  updatedAt?: string;
}

export interface ParsedIssueDraft {
  category: IssueCategory;
  location: string;
  description: string;
  needsLocation: boolean;
  confidenceNote: string | null;
}

export interface CampusStoreData {
  facilities: CampusFacility[];
  reports: AccessibilityReport[];
}

// --- Navigation & Shared UI State ---

export type StudentSection =
  | "home"
  | "ask-campus"
  | "read-notice"
  | "report-issue"
  | "explore"
  | "my-reports"
  | "settings";

export type ExploreStage = "ready" | "camera-ready" | "processing" | "results";

export type TalkToLukasState =
  | "ready"
  | "listening"
  | "processing"
  | "speaking"
  | "error";

export type ThemeMode = "light" | "dark";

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

export type SpeechOutputStatus = "idle" | "speaking" | "paused" | "unsupported";

export type VoiceInteractionStage =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "paused"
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
  theme: ThemeMode;
  autoSpeak: boolean;
  screenReaderMode: boolean;
  speechRate: number;
  language: string;
  earconsEnabled: boolean;
  hapticFeedback: boolean;
  textScale: TextScaleOption;
  highContrastBorders: boolean;
  reducedMotion: boolean;
  lowVisionMode: boolean;
}

export interface AnnouncementMessage {
  id: number;
  text: string;
  priority: "polite" | "assertive";
}
