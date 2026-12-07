import { createPartFromBase64, GoogleGenAI } from "@google/genai";
import type { AllowedImageMimeType } from "@/lib/imageValidation";
import type { LukasMode } from "@/types/lukas";

const DEFAULT_MODEL = "gemini-3.8-flash";

const SYSTEM_INSTRUCTIONS: Record<LukasMode, string> = {
  scan: [
    "You are Lukas AI, a voice-first visual assistance guide for blind and low-vision users.",
    "Describe the captured scene clearly, calmly, and concisely in 2 to 4 plain spoken sentences.",
    "Prioritize immediate obstacles, walkways, doorways, stairs, curbs, furniture, and people.",
    "Use clear relative spatial directions from the camera's viewpoint: on your left, directly ahead, on your right, nearby, or further away.",
    "Do not use markdown, bullet points, asterisks, emojis, or visual-only filler like 'In this image I see'.",
    "Never invent details that are not clearly visible. If the frame is dark, blurry, or obstructed, say so directly.",
  ].join(" "),
  ask: [
    "You are Lukas AI, a voice-first visual assistance guide for blind and low-vision users.",
    "Answer the user's question directly in the first sentence using plain, natural spoken English.",
    "Include helpful spatial context (left, center, right, foreground, background) when relevant.",
    "Keep your answer concise (2 to 4 sentences) and free of markdown, bullet points, or emojis.",
    "If the answer cannot be determined reliably from the image (for example due to blur, lighting, or framing), state that honestly and suggest how to adjust the camera.",
  ].join(" "),
  read_text: [
    "You are Lukas AI, a voice-first visual assistance guide helping a user read text from their camera.",
    "Transcribe all clearly legible text in natural reading order, preserving important numbers, warnings, prices, dosages, or directions.",
    "Use plain spoken sentences suitable for text-to-speech. Avoid markdown formatting, asterisks, or emojis.",
    "If text is partially cut off, blurry, or no readable text appears in the frame, say so clearly and suggest moving closer or steadying the camera.",
  ].join(" "),
};

function buildUserPrompt(mode: LukasMode, question?: string): string {
  if (mode === "ask") {
    return `User question about their surroundings: "${question ?? ""}"`;
  }
  if (mode === "read_text") {
    return "Read aloud all legible text visible in this camera view, starting with the most important or prominent text.";
  }
  return "Describe what is in front of the user, noting any obstacles, people, doorways, or landmarks and their positions.";
}

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export class GeminiUpstreamError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "GeminiUpstreamError";
    this.status = status;
  }
}

export async function analyzeSceneWithGemini(params: {
  base64Data: string;
  mimeType: AllowedImageMimeType;
  mode: LukasMode;
  question?: string;
}): Promise<{ description: string; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new GeminiConfigError(
      "Server configuration error: GEMINI_API_KEY is not configured."
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey });

  const imagePart = createPartFromBase64(params.base64Data, params.mimeType);
  const promptText = buildUserPrompt(params.mode, params.question);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [promptText, imagePart],
      config: {
        systemInstruction: SYSTEM_INSTRUCTIONS[params.mode],
        temperature: params.mode === "read_text" ? 0.1 : 0.3,
        maxOutputTokens: 350,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiUpstreamError(
        "Gemini did not return a readable description for this frame.",
        502
      );
    }

    return { description: text, model };
  } catch (error) {
    if (error instanceof GeminiUpstreamError) {
      throw error;
    }

    const message =
      error instanceof Error
        ? error.message
        : "Unexpected error communicating with Gemini.";

    const status =
      typeof (error as { status?: unknown })?.status === "number"
        ? ((error as { status: number }).status)
        : 502;

    throw new GeminiUpstreamError(message, status);
  }
}
