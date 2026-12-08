import type {
  AccessibilityPreferences,
  CameraStatus,
  MicrophoneStatus,
  TextScaleOption,
  VoiceOption,
  YoloStatus,
} from "@backend/types";

interface AccessibilityControlsProps {
  preferences: AccessibilityPreferences;
  isSpeechOutputSupported: boolean;
  voices: VoiceOption[];
  availableLanguages: string[];
  selectedVoiceURI: string;
  cameraStatus: CameraStatus;
  microphoneStatus: MicrophoneStatus;
  yoloStatus: YoloStatus;
  onSelectVoiceURI: (voiceURI: string) => void;
  onTestVoice: () => void;
  onUpdatePreferences: (patch: Partial<AccessibilityPreferences>) => void;
  onReturnHome: () => void;
}

const TEXT_SCALE_OPTIONS: { value: TextScaleOption; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
  { value: "xl", label: "Extra Large" },
];

const SPEECH_SPEED_OPTIONS: { value: number; label: string }[] = [
  { value: 0.85, label: "Slow (0.85×)" },
  { value: 1.0, label: "Normal (1.0×)" },
  { value: 1.2, label: "Fast (1.2×)" },
  { value: 1.4, label: "Faster (1.4×)" },
];

function SettingToggleButton({
  label,
  description,
  pressed,
  onClick,
}: {
  label: string;
  description: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`flex min-h-[60px] w-full items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-left transition ${
        pressed
          ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary-soft)]"
          : "border-[var(--lukas-border)] bg-[var(--lukas-bg)] hover:border-[var(--lukas-primary)]"
      }`}
    >
      <div>
        <span className="block text-base font-semibold text-[var(--lukas-text)]">
          {label}
        </span>
        <span className="mt-0.5 block text-xs text-[var(--lukas-text-muted)]">
          {description}
        </span>
      </div>
      <span
        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
          pressed
            ? "bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
            : "border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] text-[var(--lukas-text)]"
        }`}
      >
        {pressed ? "On" : "Off"}
      </span>
    </button>
  );
}

export function AccessibilityControls({
  preferences,
  isSpeechOutputSupported,
  voices,
  availableLanguages,
  selectedVoiceURI,
  cameraStatus,
  microphoneStatus,
  yoloStatus,
  onSelectVoiceURI,
  onTestVoice,
  onUpdatePreferences,
  onReturnHome,
}: AccessibilityControlsProps) {
  function handleToggleLowVision() {
    const next = !preferences.lowVisionMode;
    onUpdatePreferences({
      lowVisionMode: next,
      textScale: next ? "xl" : "normal",
      highContrastBorders: next,
    });
  }

  return (
    <section
      aria-labelledby="accessibility-controls-heading"
      className="flex flex-col gap-5"
    >
      <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
              Preferences
            </p>
            <h2
              id="accessibility-controls-heading"
              tabIndex={-1}
              className="mt-1 text-2xl font-bold text-[var(--lukas-text)] focus:outline-none"
            >
              Accessibility &amp; Speech Settings
            </h2>
            <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
              Settings are saved automatically on this device.
            </p>
          </div>

          <button
            type="button"
            onClick={onReturnHome}
            className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
          >
            Return home
          </button>
        </div>

        {/* Speech Settings */}
        <div className="mt-6 flex flex-col gap-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--lukas-text-muted)]">
            Speech &amp; Screen Reader Coordination
          </h3>

          <SettingToggleButton
            label="Automatic spoken responses"
            description="Lukas speaks results aloud after campus queries, notice reads, and scene scans."
            pressed={preferences.autoSpeak}
            onClick={() =>
              onUpdatePreferences({ autoSpeak: !preferences.autoSpeak })
            }
          />

          <SettingToggleButton
            label="Screen reader safe mode (avoid duplicate audio)"
            description="Turns off browser auto-speech while keeping full aria-live announcements so TalkBack, VoiceOver, or NVDA reads without echo. Browsers cannot automatically detect TalkBack reliably."
            pressed={preferences.screenReaderMode}
            onClick={() =>
              onUpdatePreferences({
                screenReaderMode: !preferences.screenReaderMode,
              })
            }
          />

          {isSpeechOutputSupported && (
            <div className="flex flex-col gap-4 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-bg)] p-4">
              <div>
                <p className="text-sm font-semibold text-[var(--lukas-text)]">
                  Speech speed
                </p>
                <div
                  role="group"
                  aria-label="Speech speed"
                  className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {SPEECH_SPEED_OPTIONS.map((opt) => {
                    const active =
                      Math.abs(preferences.speechRate - opt.value) < 0.05;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({ speechRate: opt.value })
                        }
                        aria-pressed={active}
                        className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition ${
                          active
                            ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
                            : "border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] text-[var(--lukas-text)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="lukas-language-select"
                  className="block text-sm font-semibold text-[var(--lukas-text)]"
                >
                  Speech &amp; recognition language (from device voices)
                </label>
                <select
                  id="lukas-language-select"
                  value={preferences.language}
                  onChange={(e) =>
                    onUpdatePreferences({ language: e.target.value })
                  }
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                >
                  <option value="">Device Default Language</option>
                  {availableLanguages.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="lukas-voice-select"
                  className="block text-sm font-semibold text-[var(--lukas-text)]"
                >
                  Available speech voice
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <select
                    id="lukas-voice-select"
                    value={selectedVoiceURI}
                    onChange={(e) => onSelectVoiceURI(e.target.value)}
                    disabled={voices.length === 0}
                    className="min-h-[48px] flex-1 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-3 py-2 text-sm text-[var(--lukas-text)] disabled:opacity-60"
                  >
                    {voices.length === 0 ? (
                      <option value="">Default Browser Voice</option>
                    ) : (
                      voices.map((voice, index) => (
                        <option
                          key={`${voice.voiceURI}-${index}`}
                          value={voice.voiceURI}
                        >
                          {voice.name} ({voice.lang})
                        </option>
                      ))
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={onTestVoice}
                    className="min-h-[48px] shrink-0 rounded-xl bg-[var(--lukas-primary)] px-4 py-2 text-sm font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)]"
                  >
                    Test Voice
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Low Vision & Display Preferences */}
        <div className="mt-6 flex flex-col gap-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--lukas-text-muted)]">
            Display &amp; Low Vision Experience
          </h3>

          <div className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-bg)] p-4">
            <span className="block text-sm font-semibold text-[var(--lukas-text)]">
              Appearance Theme
            </span>
            <div
              role="group"
              aria-label="Color theme"
              className="mt-2 grid grid-cols-2 gap-2"
            >
              {(
                [
                  { id: "light", label: "Espresso & Gold" },
                  { id: "dark", label: "Deep Night" },
                ] as const
              ).map((opt) => {
                const active = preferences.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ theme: opt.id })}
                    aria-pressed={active}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                      active
                        ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
                        : "border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] text-[var(--lukas-text)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <SettingToggleButton
            label="Low Vision experience"
            description="Enables extra-large text, high-contrast outlines, and stronger visual separation."
            pressed={preferences.lowVisionMode}
            onClick={handleToggleLowVision}
          />

          <SettingToggleButton
            label="High contrast outlines"
            description="Increases border contrast and ink clarity across cards and controls."
            pressed={preferences.highContrastBorders}
            onClick={() =>
              onUpdatePreferences({
                highContrastBorders: !preferences.highContrastBorders,
              })
            }
          />

          <div className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-bg)] p-4">
            <span className="block text-sm font-semibold text-[var(--lukas-text)]">
              Text size
            </span>
            <div
              role="group"
              aria-label="Text size"
              className="mt-2 grid grid-cols-3 gap-2"
            >
              {TEXT_SCALE_OPTIONS.map((opt) => {
                const active = preferences.textScale === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({ textScale: opt.value })
                    }
                    aria-pressed={active}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                      active
                        ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
                        : "border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] text-[var(--lukas-text)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <SettingToggleButton
            label="Reduced motion"
            description="Minimizes animations and screen transitions."
            pressed={preferences.reducedMotion}
            onClick={() =>
              onUpdatePreferences({ reducedMotion: !preferences.reducedMotion })
            }
          />

          <SettingToggleButton
            label="Audio cues"
            description="Plays short calm tones when listening or processing starts and finishes."
            pressed={preferences.earconsEnabled}
            onClick={() =>
              onUpdatePreferences({
                earconsEnabled: !preferences.earconsEnabled,
              })
            }
          />

          <SettingToggleButton
            label="Haptic feedback"
            description="Triggers gentle device vibration on supported mobile browsers when activating controls."
            pressed={preferences.hapticFeedback}
            onClick={() =>
              onUpdatePreferences({
                hapticFeedback: !preferences.hapticFeedback,
              })
            }
          />
        </div>

        {/* Optional Diagnostics (hidden from Student Home) */}
        <details className="mt-6 rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-bg)] p-4">
          <summary className="cursor-pointer py-1 text-sm font-semibold text-[var(--lukas-text)]">
            System Diagnostics (Optional troubleshooting)
          </summary>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-3">
              <dt className="text-xs font-semibold uppercase text-[var(--lukas-text-muted)]">
                Camera State
              </dt>
              <dd className="mt-1 font-medium text-[var(--lukas-text)]">
                {cameraStatus}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-3">
              <dt className="text-xs font-semibold uppercase text-[var(--lukas-text-muted)]">
                Microphone State
              </dt>
              <dd className="mt-1 font-medium text-[var(--lukas-text)]">
                {microphoneStatus}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-3">
              <dt className="text-xs font-semibold uppercase text-[var(--lukas-text-muted)]">
                Local Object Detector
              </dt>
              <dd className="mt-1 font-medium text-[var(--lukas-text)]">
                {yoloStatus === "ready"
                  ? "YOLO Ready"
                  : yoloStatus === "loading"
                  ? "Loading"
                  : "Groq Fallback"}
              </dd>
            </div>
          </dl>
        </details>
      </div>
    </section>
  );
}
