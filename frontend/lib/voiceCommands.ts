export type VoiceCommandAction =
  | { type: "stop-speaking" }
  | { type: "repeat" }
  | { type: "go-home" }
  | { type: "scan-again" }
  | { type: "capture-image" }
  | { type: "open-explore"; autoStartCamera?: boolean }
  | { type: "open-notice" }
  | { type: "open-report"; initialText?: string }
  | { type: "open-my-reports" }
  | { type: "open-settings" }
  | { type: "ask-campus"; query: string };

export function parseVoiceCommand(rawTranscript: string): VoiceCommandAction {
  const cleaned = rawTranscript.trim();
  const q = cleaned.toLowerCase();

  if (
    /^(stop\s*(speaking|talking|audio|voice|reading)?|quiet|cancel\s*speech)$/.test(
      q
    ) ||
    q.includes("stop speaking")
  ) {
    return { type: "stop-speaking" };
  }

  if (
    /^(repeat|repeat response|say that again|listen again|play again)$/.test(
      q
    ) ||
    q.includes("repeat that")
  ) {
    return { type: "repeat" };
  }

  if (
    /^(go back|go home|home|return home|back to home|main menu)$/.test(q) ||
    q.startsWith("go back")
  ) {
    return { type: "go-home" };
  }

  if (/^(scan again|new scan|retake|retake photo|retake image)$/.test(q)) {
    return { type: "scan-again" };
  }

  if (
    /^(capture image|capture photo|take photo|take a photo|take picture|capture|snap)$/.test(
      q
    )
  ) {
    return { type: "capture-image" };
  }

  if (
    q.includes("my report") ||
    q.includes("check report") ||
    q.includes("report status")
  ) {
    return { type: "open-my-reports" };
  }

  if (
    q.includes("setting") ||
    q.includes("accessibility preference") ||
    q.includes("speech speed")
  ) {
    return { type: "open-settings" };
  }

  if (
    q.includes("read this notice") ||
    q.includes("read notice") ||
    q.includes("scan notice") ||
    q.includes("read document") ||
    q.includes("campus notice") ||
    q === "notice"
  ) {
    return { type: "open-notice" };
  }

  if (
    q.includes("describe my surroundings") ||
    q.includes("describe surroundings") ||
    q.includes("explore surroundings") ||
    q.includes("scan surroundings") ||
    q.includes("what is around me") ||
    q.includes("what's around me") ||
    q.includes("around me")
  ) {
    return { type: "open-explore", autoStartCamera: true };
  }

  if (
    q.includes("report an accessibility issue") ||
    q.includes("report accessibility issue") ||
    q.includes("report issue") ||
    q.includes("report a barrier") ||
    q.includes("report barrier")
  ) {
    const stripped = cleaned
      .replace(
        /^(please\s+)?report\s+(an?\s+)?(accessibility\s+)?(issue|barrier)(\s+(about|for|that))?\s*/i,
        ""
      )
      .trim();
    return {
      type: "open-report",
      initialText: stripped.length > 4 ? stripped : undefined,
    };
  }

  if (
    /(blocked ramp|broken lift|elevator broken|tactile paving|blocked path|inaccessible)/.test(
      q
    )
  ) {
    return { type: "open-report", initialText: cleaned };
  }

  return { type: "ask-campus", query: cleaned };
}
