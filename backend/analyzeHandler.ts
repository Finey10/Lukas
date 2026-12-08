import { NextResponse } from "next/server";
import { analyzeImageWithGroq, GroqServiceError } from "@ai/groq";
import type {
  AnalysisIntent,
  AnalyzeApiErrorCode,
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
  DetectedObject,
  ObjectPosition,
} from "@backend/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const VALID_INTENTS = new Set<AnalysisIntent>([
  "SCAN_SURROUNDINGS",
  "READ_TEXT",
  "ASK_LUKAS",
]);

const VALID_POSITIONS = new Set<ObjectPosition>([
  "left",
  "center",
  "right",
  "unknown",
]);

// Limit decoded image payload to 4 MB (~5.33 MB base64)
const MAX_DECODED_IMAGE_BYTES = 4 * 1024 * 1024;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function getServerConfidenceThreshold(): number {
  const parsed = Number(process.env.YOLO_CONFIDENCE_THRESHOLD);
  if (Number.isFinite(parsed) && parsed > 0 && parsed < 1) {
    return parsed;
  }
  return 0.45;
}

function errorResponse(
  error: string,
  code: AnalyzeApiErrorCode,
  status: number,
  retryAfterMs?: number
) {
  const body: AnalyzeApiErrorResponse = { error, code };
  if (typeof retryAfterMs === "number" && retryAfterMs > 0) {
    body.retryAfterMs = retryAfterMs;
  }
  return NextResponse.json(body, { status });
}

function normalizeAndValidateImage(
  rawImage: unknown,
  rawMimeType?: unknown
):
  | { ok: true; dataUrl: string }
  | { ok: false; error: string; code: AnalyzeApiErrorCode; status: number } {
  if (typeof rawImage !== "string" || rawImage.trim().length === 0) {
    return {
      ok: false,
      error: "A captured image is required.",
      code: "INVALID_IMAGE",
      status: 400,
    };
  }

  const trimmed = rawImage.trim();
  let mimeType: string;
  let base64Body: string;

  if (trimmed.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/s.exec(trimmed);
    if (!match) {
      return {
        ok: false,
        error: "Invalid image data URL format.",
        code: "INVALID_IMAGE",
        status: 400,
      };
    }
    mimeType = match[1].trim().toLowerCase();
    base64Body = match[2].replace(/\s+/g, "");
  } else {
    mimeType =
      typeof rawMimeType === "string"
        ? rawMimeType.trim().toLowerCase()
        : "image/jpeg";
    base64Body = trimmed.replace(/\s+/g, "");
  }

  if (mimeType === "image/jpg") {
    mimeType = "image/jpeg";
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: "Unsupported image format. Please use JPEG, PNG, or WebP.",
      code: "INVALID_IMAGE",
      status: 400,
    };
  }

  if (
    base64Body.length < 32 ||
    base64Body.length % 4 !== 0 ||
    !BASE64_PATTERN.test(base64Body)
  ) {
    return {
      ok: false,
      error: "Captured image payload is not valid base64 data.",
      code: "INVALID_IMAGE",
      status: 400,
    };
  }

  const padding = base64Body.endsWith("==")
    ? 2
    : base64Body.endsWith("=")
    ? 1
    : 0;
  const decodedBytes = Math.floor((base64Body.length * 3) / 4) - padding;

  if (decodedBytes <= 0 || decodedBytes > MAX_DECODED_IMAGE_BYTES) {
    return {
      ok: false,
      error: "Captured image exceeds the 4 MB size limit. Please capture a smaller frame.",
      code: "IMAGE_TOO_LARGE",
      status: 413,
    };
  }

  return {
    ok: true,
    dataUrl: `data:${mimeType};base64,${base64Body}`,
  };
}

function validateYoloDetections(rawDetections: unknown): DetectedObject[] {
  if (!Array.isArray(rawDetections)) return [];
  const minConfidence = getServerConfidenceThreshold();
  const validated: DetectedObject[] = [];

  for (const entry of rawDetections.slice(0, 25)) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    const confidence =
      typeof rec.confidence === "number" && Number.isFinite(rec.confidence)
        ? rec.confidence
        : -1;
    const rawPos =
      typeof rec.position === "string"
        ? rec.position.trim().toLowerCase()
        : "unknown";
    const position: ObjectPosition = VALID_POSITIONS.has(
      rawPos as ObjectPosition
    )
      ? (rawPos as ObjectPosition)
      : "unknown";

    if (!name || confidence < minConfidence || confidence > 1) continue;

    validated.push({
      name,
      position,
      confidence: Number(confidence.toFixed(3)),
      source: "yolo",
    });
  }

  return validated;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(
      "Request body must be valid JSON.",
      "INVALID_REQUEST",
      400
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return errorResponse("Invalid request payload.", "INVALID_REQUEST", 400);
  }

  const record = body as Record<string, unknown>;
  const rawIntent = record.intent;

  if (
    typeof rawIntent !== "string" ||
    !VALID_INTENTS.has(rawIntent as AnalysisIntent)
  ) {
    return errorResponse(
      "Invalid analysis intent. Expected SCAN_SURROUNDINGS, READ_TEXT, or ASK_LUKAS.",
      "INVALID_REQUEST",
      400
    );
  }

  const intent = rawIntent as AnalysisIntent;
  const question =
    typeof record.question === "string" ? record.question.trim() : undefined;

  if (intent === "ASK_LUKAS" && (!question || question.length === 0)) {
    return errorResponse(
      "Please ask a question when using Ask Lukas.",
      "INVALID_REQUEST",
      400
    );
  }

  if (question && question.length > 500) {
    return errorResponse(
      "Question is too long. Please keep it under 500 characters.",
      "INVALID_REQUEST",
      400
    );
  }

  const imageCheck = normalizeAndValidateImage(
    record.image,
    record.mimeType
  );
  if (!imageCheck.ok) {
    return errorResponse(imageCheck.error, imageCheck.code, imageCheck.status);
  }

  const yoloUsed = record.yoloUsed === true;
  const yoloDetections = yoloUsed
    ? validateYoloDetections(record.detections)
    : [];

  try {
    const result = await analyzeImageWithGroq({
      imageDataUrl: imageCheck.dataUrl,
      intent,
      question,
      yoloUsed,
      yoloDetections,
    });

    return NextResponse.json<AnalyzeApiSuccessResponse>(result, { status: 200 });
  } catch (error) {
    if (error instanceof GroqServiceError) {
      return errorResponse(
        error.message,
        error.code,
        error.status,
        error.retryAfterMs
      );
    }

    return errorResponse(
      "An unexpected server error occurred while analyzing the image.",
      "GROQ_API_ERROR",
      500
    );
  }
}
