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
      className={`flex flex-col gap-4 rounded-3xl bg-[#0B142B] p-5 ${
        preferences.highContrastBorders
          ? "border-2 border-cyan-300"
          : "border border-cyan-500/30"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="accessibility-controls-heading"
          className="text-base font-bold text-white"
        >
          Accessibility Controls
        </h2>
        <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          Speech &amp; Readability
        </span>
      </div>

      {/* Speech & Display Preferences */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onToggleAutoSpeak}
          aria-pressed={preferences.autoSpeak}
          className={`flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${
            preferences.autoSpeak
              ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-100"
              : "border-slate-700 bg-[#050A18] text-slate-200 hover:border-slate-500"
          }`}
        >
          <span>Auto-Speak Output</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              preferences.autoSpeak
                ? "bg-cyan-400 text-[#050A18]"
                : "bg-slate-700 text-slate-200"
            }`}
          >
            {preferences.autoSpeak ? "ON" : "OFF"}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleHighContrastBorders}
          aria-pressed={preferences.highContrastBorders}
          className={`flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${
            preferences.highContrastBorders
              ? "border-cyan-300 bg-cyan-500/15 text-cyan-100"
              : "border-slate-700 bg-[#050A18] text-slate-200 hover:border-slate-500"
          }`}
        >
          <span>High-Contrast Borders</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              preferences.highContrastBorders
                ? "bg-cyan-400 text-[#050A18]"
                : "bg-slate-700 text-slate-200"
            }`}
          >
            {preferences.highContrastBorders ? "ON" : "OFF"}
          </span>
        </button>
      </div>

      {/* Voice Preference Selector */}
      {isSpeechOutputSupported && (
        <div className="flex flex-col gap-2 rounded-2xl border border-cyan-500/25 bg-[#050A18]/65 p-3.5">
          <label
            htmlFor="lukas-voice-select"
            className="text-sm font-semibold text-slate-200"
          >
            Voice Preference
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              id="lukas-voice-select"
              value={selectedVoiceURI}
              onChange={(e) => onSelectVoiceURI(e.target.value)}
              disabled={voices.length === 0}
              className="min-h-[44px] w-full rounded-xl border border-cyan-500/35 bg-[#050A18] px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 disabled:opacity-60"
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
              className="min-h-[44px] shrink-0 rounded-xl border border-cyan-400/50 bg-[#111D3D] px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:border-cyan-300 hover:bg-[#172852] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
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
          <span className="mr-1 text-sm font-semibold text-slate-200">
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
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${
                  active
                    ? "border-cyan-300 bg-cyan-400 text-[#050A18]"
                    : "border-cyan-500/35 bg-[#050A18] text-slate-100 hover:border-cyan-400"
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
          className="min-h-[44px] rounded-xl border border-cyan-400/50 bg-[#111D3D] px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:border-cyan-300 hover:bg-[#172852] disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
        >
          {isSpeaking ? "Stop Audio" : "Speak Again"}
        </button>
      </div>
    </section>
  );
}
