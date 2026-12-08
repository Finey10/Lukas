import { NextResponse } from "next/server";
import {
  answerNoticeFollowUpWithGroq,
  extractStructuredNoticeWithGroq,
} from "@ai/campusAi";
import { GroqServiceError } from "@ai/groq";
import type { StructuredNotice } from "@backend/types";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_DECODED_IMAGE_BYTES = 4 * 1024 * 1024;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function validateImageDataUrl(rawImage: unknown): string | null {
  if (typeof rawImage !== "string") return null;
  const trimmed = rawImage.trim();
  const match = /^data:([^;]+);base64,(.+)$/s.exec(trimmed);
  if (!match) return null;
  let mime = match[1].trim().toLowerCase();
  if (mime === "image/jpg") mime = "image/jpeg";
  if (!ALLOWED_MIME_TYPES.has(mime)) return null;
  const body = match[2].replace(/\s+/g, "");
  if (body.length < 32 || body.length % 4 !== 0 || !BASE64_PATTERN.test(body))
    return null;
  const padding = body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0;
  const bytes = Math.floor((body.length * 3) / 4) - padding;
  if (bytes <= 0 || bytes > MAX_DECODED_IMAGE_BYTES) return null;
  return `data:${mime};base64,${body}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const r = body as Record<string, unknown>;
  const action = r.action;

  try {
    if (action === "extract") {
      const dataUrl = validateImageDataUrl(r.image);
      if (!dataUrl) {
        return NextResponse.json(
          {
            error:
              "Please provide a valid JPEG, PNG, or WebP notice image under 4 MB.",
          },
          { status: 400 }
        );
      }
      const notice = await extractStructuredNoticeWithGroq(dataUrl);
      return NextResponse.json({ notice }, { status: 200 });
    }

    if (action === "followup") {
      const question =
        typeof r.question === "string" ? r.question.trim() : "";
      const notice = r.notice as StructuredNotice | undefined;
      if (!question || !notice || typeof notice !== "object") {
        return NextResponse.json(
          { error: "A follow-up question and extracted notice are required." },
          { status: 400 }
        );
      }
      const reply = await answerNoticeFollowUpWithGroq(question, notice);
      return NextResponse.json(reply, { status: 200 });
    }

    return NextResponse.json(
      { error: "Invalid notice action. Expected 'extract' or 'followup'." },
      { status: 400 }
    );
  } catch (error) {
    if (error instanceof GroqServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unable to process notice right now. Please try again." },
      { status: 500 }
    );
  }
}
