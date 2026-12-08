import Groq, {
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  NotFoundError,
  PermissionDeniedError,
  RateLimitError,
} from "groq-sdk";
import {
  buildIntentInstruction,
  LUKAS_HYBRID_SYSTEM_PROMPT,
  LUKAS_SYSTEM_PROMPT,
} from "@ai/prompts";
import type {
  AnalysisIntent,
  AnalyzeApiErrorCode,
  AnalyzeApiSuccessResponse,
  DetectedObject,
  ObjectPosition,
} from "@backend/types";

const GROQ_TIMEOUT_MS = 25_000;
const VALID_POSITIONS = new Set<ObjectPosition>([
  "left",
  "center",
  "right",
  "unknown",
]);

// Rate limiting: retry a couple of times inside the request budget instead of
// failing the whole capture. Groq's free tier resets per minute, so a short
// backoff often succeeds without the student having to capture the photo again.
const MAX_RATE_LIMIT_RETRIES = 2;
const MAX_RETRY_WAIT_MS = 4_000;
const MIN_RETRY_WAIT_MS = 600;
const DEFAULT_RETRY_WAIT_MS = 1_500;

export class GroqServiceError extends Error {
  readonly code: AnalyzeApiErrorCode;
  readonly status: number;
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    code: AnalyzeApiErrorCode,
    status: number,
    retryAfterMs?: number
  ) {
    super(message);
    this.name = "GroqServiceError";
    this.code = code;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function isRateLimitError(error: unknown): boolean {
  if (error instanceof RateLimitError) return true;
  return error instanceof APIError && error.status === 429;
}

function parseGroqDuration(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const unitPattern = /(\d+(?:\.\d+)?)(ms|h|m|s)/gi;
  let totalMs = 0;
  let matched = false;

  for (const match of trimmed.matchAll(unitPattern)) {
    const value = Number(match[1]);
    if (!Number.isFinite(value)) continue;
    matched = true;
    switch (match[2].toLowerCase()) {
      case "h":
        totalMs += value * 60 * 60 * 1000;
        break;
      case "m":
        totalMs += value * 60 * 1000;
        break;
      case "s":
        totalMs += value * 1000;
        break;
      case "ms":
        totalMs += value;
        break;
    }
  }

  return matched ? totalMs : null;
}

/** Reads how long Groq asked us to wait before retrying a rate-limited call. */
function getRetryAfterMs(error: unknown): number | null {
  const headers = (error as { headers?: { get?: unknown } } | null)?.headers;
  if (!headers || typeof headers.get !== "function") return null;

  const readHeader = (name: string): string | null => {
    try {
      return (headers.get as (name: string) => string | null).call(headers, name);
    } catch {
      return null;
    }
  };

  const retryAfter = readHeader("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.round(seconds * 1000);
    }
    const parsed = parseGroqDuration(retryAfter);
    if (parsed !== null) return Math.round(parsed);
  }

  for (const name of [
    "x-ratelimit-reset-requests",
    "x-ratelimit-reset-tokens",
  ]) {
    const raw = readHeader(name);
    if (!raw) continue;
    const parsed = parseGroqDuration(raw);
    if (parsed !== null) return Math.round(parsed);
  }

  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Runs a Groq call, waiting out rate limits before giving up. */
async function withRateLimitRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isRateLimitError(error)) throw error;
      lastError = error;

      if (attempt === MAX_RATE_LIMIT_RETRIES) break;

      const suggested =
        getRetryAfterMs(error) ?? DEFAULT_RETRY_WAIT_MS * (attempt + 1);
      const waitMs = Math.min(Math.max(suggested, MIN_RETRY_WAIT_MS), MAX_RETRY_WAIT_MS);
      await sleep(waitMs);
    }
  }

  throw lastError;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function normalizeObjectPosition(value: unknown): ObjectPosition {
  if (typeof value !== "string") return "unknown";
  const lowered = value.trim().toLowerCase();
  if (lowered === "centre") return "center";
  if (VALID_POSITIONS.has(lowered as ObjectPosition)) {
    return lowered as ObjectPosition;
  }
  return "unknown";
}

function normalizeFallbackObjects(raw: unknown): DetectedObject[] {
  if (!Array.isArray(raw)) return [];
  const objects: DetectedObject[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const name =
      typeof record.name === "string" ? record.name.trim() : "";
    if (!name) continue;
    objects.push({
      name,
      position: normalizeObjectPosition(record.position),
      confidence: 0,
      source: "groq-fallback",
    });
  }

  return objects;
}

function normalizeDetectedText(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function parseGroqStructuredResponse(
  rawContent: string,
  yoloContext?: { yoloUsed: boolean; detections: DetectedObject[] }
): AnalyzeApiSuccessResponse {
  const cleaned = stripJsonCodeFences(rawContent);

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new GroqServiceError(
      "Lukas received an unreadable response from the AI model. Please try again.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new GroqServiceError(
      "Lukas received an invalid response format from the AI model.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  const record = parsed as Record<string, unknown>;
  const summary =
    typeof record.summary === "string" ? record.summary.trim() : "";
  const answer =
    typeof record.answer === "string" ? record.answer.trim() : "";

  if (!summary && !answer) {
    throw new GroqServiceError(
      "The AI model returned an empty description. Please capture another image and try again.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  const caution =
    typeof record.caution === "string" && record.caution.trim().length > 0
      ? record.caution.trim()
      : null;

  // Anti-hallucination rule: when YOLO ran, objects MUST come strictly from YOLO detections
  const objects: DetectedObject[] = yoloContext?.yoloUsed
    ? yoloContext.detections
    : normalizeFallbackObjects(record.objects);

  return {
    summary: summary || answer,
    objects,
    detectedText: normalizeDetectedText(record.detectedText),
    answer: answer || summary,
    caution,
  };
}

export async function analyzeImageWithGroq(params: {
  imageDataUrl: string;
  intent: AnalysisIntent;
  question?: string;
  yoloUsed?: boolean;
  yoloDetections?: DetectedObject[];
}): Promise<AnalyzeApiSuccessResponse> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey === "your_groq_api_key") {
    throw new GroqServiceError(
      "Server configuration error: GROQ_API_KEY is missing or not configured.",
      "MISSING_API_KEY",
      503
    );
  }

  const model = process.env.GROQ_MODEL?.trim();
  if (!model) {
    throw new GroqServiceError(
      "Server configuration error: GROQ_MODEL is not configured.",
      "MISSING_MODEL",
      503
    );
  }

  const client = new Groq({
    apiKey,
    timeout: GROQ_TIMEOUT_MS,
    maxRetries: 0,
  });

  const yoloContext = {
    yoloUsed: Boolean(params.yoloUsed),
    detections: params.yoloDetections ?? [],
  };

  const systemPrompt = yoloContext.yoloUsed
    ? LUKAS_HYBRID_SYSTEM_PROMPT
    : LUKAS_SYSTEM_PROMPT;

  const userInstruction = buildIntentInstruction(
    params.intent,
    params.question,
    yoloContext
  );

  try {
    // maxRetries is 0 on the client: withRateLimitRetry owns the backoff so we
    // can honour Groq's retry-after header instead of blind exponential waits.
    const completion = await withRateLimitRetry(() =>
      client.chat.completions.create({
      model,
      temperature: params.intent === "READ_TEXT" ? 0.1 : 0.2,
      max_completion_tokens: 550,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: userInstruction,
            },
            {
              type: "image_url",
              image_url: {
                url: params.imageDataUrl,
              },
            },
          ],
        },
      ],
      })
    );

    const content = completion.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      throw new GroqServiceError(
        "The AI model did not return a description for this image.",
        "INVALID_AI_RESPONSE",
        502
      );
    }

    return parseGroqStructuredResponse(content, yoloContext);
  } catch (error) {
    if (error instanceof GroqServiceError) {
      throw error;
    }

    if (isRateLimitError(error)) {
      throw new GroqServiceError(
        "Lukas AI is receiving too many requests right now. Please wait a moment and try again.",
        "RATE_LIMIT_EXCEEDED",
        429,
        getRetryAfterMs(error) ?? undefined
      );
    }

    if (error instanceof APIConnectionTimeoutError) {
      throw new GroqServiceError(
        "The vision request timed out. Please check your connection and try again.",
        "NETWORK_TIMEOUT",
        504
      );
    }

    if (error instanceof NotFoundError) {
      throw new GroqServiceError(
        "The configured Groq vision model is currently unavailable.",
        "MODEL_UNAVAILABLE",
        503
      );
    }

    if (
      error instanceof AuthenticationError ||
      error instanceof PermissionDeniedError
    ) {
      throw new GroqServiceError(
        "Groq API authentication failed. Please verify the server API key.",
        "GROQ_API_ERROR",
        502
      );
    }

    if (error instanceof APIError) {
      const status =
        typeof error.status === "number" && error.status >= 400
          ? error.status
          : 502;
      if (status === 429) {
        throw new GroqServiceError(
          "Lukas AI rate limit reached. Please wait a moment and try again.",
          "RATE_LIMIT_EXCEEDED",
          429,
          getRetryAfterMs(error) ?? undefined
        );
      }
      if (status === 404 || /model/i.test(error.message)) {
        throw new GroqServiceError(
          "The configured Groq vision model is unavailable or could not process this request.",
          "MODEL_UNAVAILABLE",
          503
        );
      }
      throw new GroqServiceError(
        "Unable to analyze the image right now. Please try again.",
        "GROQ_API_ERROR",
        502
      );
    }

    throw new GroqServiceError(
      "An unexpected error occurred while contacting Groq Vision AI.",
      "GROQ_API_ERROR",
      500
    );
  }
}

export async function transcribeAudioWithGroq(
  audioFile: File
): Promise<{ text: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey === "your_groq_api_key") {
    throw new GroqServiceError(
      "Server configuration error: GROQ_API_KEY is missing or not configured.",
      "MISSING_API_KEY",
      503
    );
  }

  const whisperModel = process.env.GROQ_WHISPER_MODEL?.trim();
  if (!whisperModel) {
    throw new GroqServiceError(
      "Server configuration error: GROQ_WHISPER_MODEL is not configured.",
      "MISSING_MODEL",
      503
    );
  }

  const client = new Groq({
    apiKey,
    timeout: GROQ_TIMEOUT_MS,
    maxRetries: 0,
  });

  try {
    const transcription = await withRateLimitRetry(() =>
      client.audio.transcriptions.create({
        model: whisperModel,
        file: audioFile,
        language: "en",
        response_format: "json",
      })
    );

    const text = transcription.text?.trim() ?? "";
    if (!text) {
      throw new GroqServiceError(
        "No clear speech was detected in the recording. Please try again or type your question.",
        "INVALID_AI_RESPONSE",
        422
      );
    }

    return { text };
  } catch (error) {
    if (error instanceof GroqServiceError) {
      throw error;
    }
    if (isRateLimitError(error)) {
      throw new GroqServiceError(
        "Speech transcription rate limit reached. Please wait a moment and try again.",
        "RATE_LIMIT_EXCEEDED",
        429,
        getRetryAfterMs(error) ?? undefined
      );
    }
    if (error instanceof APIConnectionTimeoutError) {
      throw new GroqServiceError(
        "Speech transcription timed out. Please try again.",
        "NETWORK_TIMEOUT",
        504
      );
    }
    if (
      error instanceof AuthenticationError ||
      error instanceof PermissionDeniedError
    ) {
      throw new GroqServiceError(
        "Groq API authentication failed. Please verify the server API key.",
        "GROQ_API_ERROR",
        502
      );
    }

    throw new GroqServiceError(
      "Unable to transcribe speech right now. Please try again or type your question.",
      "GROQ_API_ERROR",
      502
    );
  }
}
