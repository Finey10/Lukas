const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Keep raw base64 under ~6 MB so mobile uploads and API routes remain fast and safe
const MAX_BASE64_LENGTH = 8 * 1024 * 1024;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export type AllowedImageMimeType = "image/jpeg" | "image/png" | "image/webp";

export interface ValidatedImageInput {
  base64Data: string;
  mimeType: AllowedImageMimeType;
}

export function validateImagePayload(
  rawBase64: unknown,
  rawMimeType: unknown
): { ok: true; data: ValidatedImageInput } | { ok: false; error: string } {
  if (typeof rawBase64 !== "string" || rawBase64.trim().length === 0) {
    return { ok: false, error: "A captured camera image is required." };
  }

  let normalizedBase64 = rawBase64.trim();
  let detectedMimeType: string | undefined;

  // Accept either raw base64 or a full data URL (e.g. data:image/jpeg;base64,...)
  if (normalizedBase64.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/s.exec(normalizedBase64);
    if (!match) {
      return { ok: false, error: "Invalid image data URL format." };
    }
    detectedMimeType = match[1].toLowerCase();
    normalizedBase64 = match[2].trim();
  }

  const candidateMime =
    typeof rawMimeType === "string" && rawMimeType.trim().length > 0
      ? rawMimeType.trim().toLowerCase()
      : detectedMimeType;

  if (!candidateMime || !ALLOWED_MIME_TYPES.has(candidateMime)) {
    return {
      ok: false,
      error: "Unsupported image format. Please capture a JPEG, PNG, or WebP frame.",
    };
  }

  const compactBase64 = normalizedBase64.replace(/\s+/g, "");
  if (compactBase64.length < 32 || compactBase64.length > MAX_BASE64_LENGTH) {
    return {
      ok: false,
      error: "Captured image size is invalid or exceeds the upload limit.",
    };
  }

  if (compactBase64.length % 4 !== 0 || !BASE64_PATTERN.test(compactBase64)) {
    return {
      ok: false,
      error: "Captured image payload is not valid base64 data.",
    };
  }

  return {
    ok: true,
    data: {
      base64Data: compactBase64,
      mimeType: candidateMime as AllowedImageMimeType,
    },
  };
}
