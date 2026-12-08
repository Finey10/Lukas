let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(frequency: number, durationMs: number, delayMs = 0, gainPeak = 0.06) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const startTime = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationMs / 1000 + 0.02);
  } catch {
    // Ignore Web Audio failures in muted or unsupported environments
  }
}

export function playProcessingStartTone(enabled: boolean) {
  if (!enabled) return;
  playTone(520, 90, 0);
}

export function playProcessingSuccessTone(enabled: boolean) {
  if (!enabled) return;
  playTone(587, 80, 0);
  playTone(784, 110, 90);
}

export function playErrorTone(enabled: boolean) {
  if (!enabled) return;
  playTone(300, 120, 0);
  playTone(220, 150, 130);
}

export function triggerHapticFeedback(
  enabled: boolean,
  pattern: number | number[] = 30
) {
  if (!enabled || typeof navigator === "undefined") return;
  if (typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration failures in restricted environments
    }
  }
}
