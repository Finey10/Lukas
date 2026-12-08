import type {
  AccessibilityPreferences,
  TextScaleOption,
  VoiceOption,
} from "@backend/types";

interface AccessibilityControlsProps {
  preferences: AccessibilityPreferences;
  canRepeatResponse: boolean;
  isSpeaking: boolean;
  isSpeechOutputSupported: boolean;
  voices: VoiceOption[];
  selectedVoiceURI: string;
  onSelectVoiceURI: (voiceURI: string) => void;
  onTestVoice: () => void;
  onToggleAutoSpeak: () => void;
  onChangeTextScale: (scale: TextScaleOption) => void;
  onToggleHighContrastBorders: () => void;
  onRepeatOrStop: () => void;
}

const TEXT_SCALE_OPTIONS: { value: TextScaleOption; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
  { value: "xl", label: "XL" },
];

export function AccessibilityControls({
  preferences,
  canRepeatResponse,
  isSpeaking,
  isSpeechOutputSupported,
  voices,
  selectedVoiceURI,
  onSelectVoiceURI,
  onTestVoice,
  onToggleAutoSpeak,
  onChangeTextScale,
  onToggleHighContrastBorders,
  onRepeatOrStop,
}: AccessibilityControlsProps) {
  return (
    <section
      aria-labelledby="accessibility-controls-heading"
      className={`flex flex-col gap-4 rounded-3xl bg-[#1B1614]/92 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.4)] backdrop-blur-md ${
        preferences.highContrastBorders
          ? "border-2 border-[#D6BE96]"
          : "border border-[#C8AD7F]/25"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="accessibility-controls-heading"
          className="text-lg font-semibold tracking-tight text-[#F4EFE6]"
          style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
        >
          Accessibility Controls
        </h2>
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C8AD7F]">
          Speech &amp; Readability
        </span>
      </div>

      {/* Speech & Display Preferences */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onToggleAutoSpeak}
          aria-pressed={preferences.autoSpeak}
          className={`flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 ${
            preferences.autoSpeak
              ? "border-[#C8AD7F]/55 bg-[#110E0D]/80 text-[#F4EFE6]"
              : "border-[#C8AD7F]/20 bg-[#110E0D]/45 text-[#C2B8A3] hover:border-[#C8AD7F]/45"
          }`}
        >
          <span>Auto-Speak Output</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              preferences.autoSpeak
                ? "bg-[#C8AD7F] text-[#110E0D]"
                : "bg-[#241D1A] text-[#C2B8A3]"
            }`}
          >
            {preferences.autoSpeak ? "ON" : "OFF"}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleHighContrastBorders}
          aria-pressed={preferences.highContrastBorders}
          className={`flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 ${
            preferences.highContrastBorders
              ? "border-[#C8AD7F]/55 bg-[#110E0D]/80 text-[#F4EFE6]"
              : "border-[#C8AD7F]/20 bg-[#110E0D]/45 text-[#C2B8A3] hover:border-[#C8AD7F]/45"
          }`}
        >
          <span>High-Contrast Borders</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              preferences.highContrastBorders
                ? "bg-[#C8AD7F] text-[#110E0D]"
                : "bg-[#241D1A] text-[#C2B8A3]"
            }`}
          >
            {preferences.highContrastBorders ? "ON" : "OFF"}
          </span>
        </button>
      </div>

      {/* Voice Preference Selector */}
      {isSpeechOutputSupported && (
        <div className="flex flex-col gap-2 rounded-2xl border border-[#C8AD7F]/20 bg-[#110E0D]/60 p-3.5">
          <label
            htmlFor="lukas-voice-select"
            className="text-sm font-medium text-[#F4EFE6]"
          >
            Voice Preference
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              id="lukas-voice-select"
              value={selectedVoiceURI}
              onChange={(e) => onSelectVoiceURI(e.target.value)}
              disabled={voices.length === 0}
              className="min-h-[44px] w-full rounded-xl border border-[#C8AD7F]/30 bg-[#1B1614] px-3 py-2 text-sm text-[#F4EFE6] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 disabled:opacity-60"
            >
              {voices.length === 0 ? (
                <option value="">Default Browser Voice</option>
              ) : (
                voices.map((voice, index) => (
                  <option key={`${voice.voiceURI}-${index}`} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={onTestVoice}
              className="min-h-[44px] shrink-0 rounded-xl border border-[#C8AD7F]/45 bg-[#5E1921] px-4 py-2 text-sm font-semibold text-[#F4EFE6] transition hover:border-[#C8AD7F] hover:bg-[#6D1E27] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
            >
              Test Voice
            </button>
          </div>
        </div>
      )}

      {/* Text Size & Quick Audio Playback */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Response text size"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="mr-1 text-sm font-medium text-[#C2B8A3]">
            Text Size:
          </span>
          {TEXT_SCALE_OPTIONS.map((opt) => {
            const active = preferences.textScale === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeTextScale(opt.value)}
                aria-pressed={active}
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 ${
                  active
                    ? "border-[#C8AD7F] bg-[#C8AD7F] text-[#110E0D]"
                    : "border-[#C8AD7F]/30 bg-[#110E0D]/70 text-[#F4EFE6] hover:border-[#C8AD7F]/70"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onRepeatOrStop}
          disabled={!canRepeatResponse || !isSpeechOutputSupported}
          aria-pressed={isSpeaking}
          className="min-h-[44px] rounded-xl border border-[#C8AD7F]/40 bg-[#110E0D]/80 px-4 py-2 text-sm font-semibold text-[#F4EFE6] transition hover:border-[#C8AD7F] hover:bg-[#241D1A] disabled:cursor-not-allowed disabled:border-[#C8AD7F]/15 disabled:bg-[#110E0D]/40 disabled:text-[#C2B8A3]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60"
        >
          {isSpeaking ? "Stop Audio" : "Speak Again"}
        </button>
      </div>
    </section>
  );
}
