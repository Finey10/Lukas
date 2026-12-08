import type {
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
} from "@backend/types";

export type AnalyzePayload = AnalyzeApiSuccessResponse | AnalyzeApiErrorResponse;

export interface AnalyzeResult {
  ok: boolean;
  status: number;
  payload: AnalyzePayload | null;
}

const DEFAULT_RATE_LIMIT_WAIT_MS = 4_000;
const MIN_RATE_LIMIT_WAIT_MS = 1_000;
const MAX_RATE_LIMIT_WAIT_MS = 8_000;

function clampWaitMs(value: unknown): number {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : NaN;
  if (!Number.isFinite(parsed)) return DEFAULT_RATE_LIMIT_WAIT_MS;
  return Math.min(Math.max(parsed, MIN_RATE_LIMIT_WAIT_MS), MAX_RATE_LIMIT_WAIT_MS);
}

function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const timerId = window.setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, ms);

    function handleAbort() {
      window.clearTimeout(timerId);
      signal?.removeEventListener("abort", handleAbort);
      reject(new DOMException("Aborted", "AbortError"));
    }

    signal?.addEventListener("abort", handleAbort, { once: true });
  });
}

async function sendAnalyzeRequest(
  body: unknown,
  signal?: AbortSignal
): Promise<AnalyzeResult> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

  let payload: AnalyzePayload | null = null;
  try {
    payload = (await response.json()) as AnalyzePayload;
  } catch {
    payload = null;
  }

  return { ok: response.ok && Boolean(payload), status: response.status, payload };
}

/**
 * Posts a capture to /api/analyze. When the AI provider reports a rate limit the
 * request is retried once automatically after the provider's suggested delay, so a
 * brief spike does not force the student to capture the image again.
 */
export async function postAnalyze(
  body: unknown,
  signal?: AbortSignal,
  onRateLimitWait?: (retryInMs: number) => void
): Promise<AnalyzeResult> {
  let result = await sendAnalyzeRequest(body, signal);

  const payload = result.payload;
  const rateLimited =
    !result.ok &&
    !!payload &&
    "code" in payload &&
    payload.code === "RATE_LIMIT_EXCEEDED";

  if (!rateLimited || !payload || !("code" in payload)) {
    return result;
  }

  const retryInMs = clampWaitMs(payload.retryAfterMs);
  onRateLimitWait?.(retryInMs);
  await waitWithAbort(retryInMs, signal);

  result = await sendAnalyzeRequest(body, signal);
  return result;
}
