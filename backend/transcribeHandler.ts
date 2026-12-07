import { NextResponse } from "next/server";
import { GroqServiceError, transcribeAudioWithGroq } from "@ai/groq";
import type { AnalyzeApiErrorResponse } from "@backend/types";

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

function errorResponse(
  error: string,
  code: AnalyzeApiErrorResponse["code"],
  status: number
) {
  return NextResponse.json<AnalyzeApiErrorResponse>(
    { error, code },
    { status }
  );
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(
      "Audio upload must be multipart/form-data.",
      "INVALID_REQUEST",
      400
    );
  }

  const audioEntry = formData.get("audio");
  if (!(audioEntry instanceof File)) {
    return errorResponse(
      "An audio recording file is required.",
      "INVALID_REQUEST",
      400
    );
  }

  if (audioEntry.size === 0) {
    return errorResponse(
      "Recorded audio was empty. Please speak clearly and try again.",
      "INVALID_REQUEST",
      400
    );
  }

  if (audioEntry.size > MAX_AUDIO_BYTES) {
    return errorResponse(
      "Audio recording exceeds the 5 MB limit. Please ask a shorter question.",
      "IMAGE_TOO_LARGE",
      413
    );
  }

  try {
    const result = await transcribeAudioWithGroq(audioEntry);
    return NextResponse.json<{ text: string }>(result, { status: 200 });
  } catch (error) {
    if (error instanceof GroqServiceError) {
      return errorResponse(error.message, error.code, error.status);
    }

    return errorResponse(
      "Unexpected error transcribing audio.",
      "GROQ_API_ERROR",
      500
    );
  }
}
