import { NextResponse } from "next/server";
import {
  analyzeSceneWithGemini,
  GeminiConfigError,
  GeminiUpstreamError,
} from "@/lib/gemini";
import { validateImagePayload } from "@/lib/imageValidation";
import type {
  AnalyzeErrorResponse,
  AnalyzeSuccessResponse,
  LukasMode,
} from "@/types/lukas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_MODES = new Set<LukasMode>(["scan", "ask", "read_text"]);

function jsonError(
  error: string,
  code: AnalyzeErrorResponse["code"],
  status: number
) {
  return NextResponse.json<AnalyzeErrorResponse>({ error, code }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(
      "Request body must be valid JSON.",
      "INVALID_REQUEST",
      400
    );
  }

  if (!body || typeof body !== "object") {
    return jsonError("Invalid request payload.", "INVALID_REQUEST", 400);
  }

  const record = body as Record<string, unknown>;
  const mode = record.mode;
  if (typeof mode !== "string" || !VALID_MODES.has(mode as LukasMode)) {
    return jsonError(
      "Invalid mode. Expected 'scan', 'ask', or 'read_text'.",
      "INVALID_REQUEST",
      400
    );
  }

  const typedMode = mode as LukasMode;
  const rawQuestion =
    typeof record.question === "string" ? record.question.trim() : undefined;

  if (typedMode === "ask" && (!rawQuestion || rawQuestion.length === 0)) {
    return jsonError(
      "Please ask a question before submitting in Ask Lukas mode.",
      "INVALID_REQUEST",
      400
    );
  }

  if (rawQuestion && rawQuestion.length > 500) {
    return jsonError(
      "Question is too long. Please keep it under 500 characters.",
      "INVALID_REQUEST",
      400
    );
  }

  const imageResult = validateImagePayload(record.imageBase64, record.mimeType);
  if (!imageResult.ok) {
    return jsonError(imageResult.error, "INVALID_IMAGE", 400);
  }

  try {
    const { description, model } = await analyzeSceneWithGemini({
      base64Data: imageResult.data.base64Data,
      mimeType: imageResult.data.mimeType,
      mode: typedMode,
      question: rawQuestion,
    });

    return NextResponse.json<AnalyzeSuccessResponse>(
      {
        mode: typedMode,
        description,
        question: typedMode === "ask" ? rawQuestion : undefined,
        model,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof GeminiConfigError) {
      return jsonError(error.message, "MISSING_API_KEY", 503);
    }

    if (error instanceof GeminiUpstreamError) {
      const status =
        error.status === 429
          ? 429
          : error.status && error.status >= 400 && error.status < 600
          ? error.status
          : 502;
      const friendlyMessage =
        status === 429
          ? "Gemini API rate limit reached. Please wait a moment and try again."
          : "Unable to analyze the image right now. Please try again.";
      return jsonError(friendlyMessage, "GEMINI_API_ERROR", status);
    }

    return jsonError(
      "An unexpected server error occurred while analyzing the scene.",
      "GEMINI_API_ERROR",
      500
    );
  }
}
