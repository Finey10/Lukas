"use client";

import { ResponsePlaybackControls } from "@frontend/components/ResponsePlaybackControls";
import type {
  AccessibilityReport,
  ReportStatus,
  TextScaleOption,
} from "@backend/types";

interface MyReportsSectionProps {
  reports: AccessibilityReport[];
  isLoading: boolean;
  errorMsg: string | null;
  isSpeaking: boolean;
  isPaused: boolean;
  isSpeechOutputSupported: boolean;
  textScale: TextScaleOption;
  onRefresh: () => void;
  onSpeakReport: (spokenText: string, label: string) => void;
  onPauseOrResume: () => void;
  onStopSpeaking: () => void;
  onCreateNewReport: () => void;
  onReturnHome: () => void;
}

const STATUS_BADGE_STYLE: Record<ReportStatus, string> = {
  Pending:
    "border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] text-[var(--lukas-badge-warn-text)]",
  Acknowledged:
    "border-[var(--lukas-primary)] bg-[var(--lukas-primary-soft)] text-[var(--lukas-text)]",
  "In Progress":
    "border-[var(--lukas-primary)] bg-[var(--lukas-primary-soft)] text-[var(--lukas-text)]",
  Resolved:
    "border-[var(--lukas-badge-verified-border)] bg-[var(--lukas-badge-verified-bg)] text-[var(--lukas-badge-verified-text)]",
};

const SCALE_TEXT: Record<TextScaleOption, string> = {
  normal: "text-sm sm:text-base leading-relaxed",
  large: "text-base sm:text-lg leading-relaxed",
  xl: "text-lg sm:text-xl leading-relaxed",
};

export function MyReportsSection({
  reports,
  isLoading,
  errorMsg,
  isSpeaking,
  isPaused,
  isSpeechOutputSupported,
  textScale,
  onRefresh,
  onSpeakReport,
  onPauseOrResume,
  onStopSpeaking,
  onCreateNewReport,
  onReturnHome,
}: MyReportsSectionProps) {
  return (
    <section
      aria-labelledby="my-reports-heading"
      className="flex flex-col gap-5"
    >
      <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
              Issue Tracking
            </p>
            <h2
              id="my-reports-heading"
              tabIndex={-1}
              className="mt-1 text-2xl font-bold text-[var(--lukas-text)] focus:outline-none"
            >
              My Reports ({reports.length})
            </h2>
            <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
              Track campus administration updates from Pending to Resolved.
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

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] disabled:opacity-50"
          >
            {isLoading ? "Refreshing…" : "Refresh Status"}
          </button>
          <button
            type="button"
            onClick={onCreateNewReport}
            className="min-h-[48px] rounded-xl bg-[var(--lukas-primary)] px-4 py-2 text-sm font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)]"
          >
            + Report New Issue
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] px-4 py-3 text-sm text-[var(--lukas-badge-error-text)]"
          >
            {errorMsg}
          </div>
        )}
      </div>

      {reports.length === 0 ? (
        <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-6 text-center shadow-sm">
          <p className="text-base font-medium text-[var(--lukas-text)]">
            No accessibility reports have been submitted yet.
          </p>
          <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
            Use Report Accessibility Issue if you encounter a blocked ramp,
            broken lift, or barrier on campus.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4" aria-label="Submitted reports list">
          {reports.map((report) => {
            const spoken = `Report ${report.id}: ${report.category} at ${report.location}. Status is ${report.status}. Description: ${report.description}.${
              report.adminNote ? ` Administrator note: ${report.adminNote}` : ""
            }`;
            return (
              <li
                key={report.id}
                className="flex flex-col gap-3 rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[var(--lukas-text-muted)]">
                      {report.id} ·{" "}
                      {new Date(report.reportedAt).toLocaleString()}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-[var(--lukas-text)]">
                      {report.category} — {report.location}
                    </h3>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                      STATUS_BADGE_STYLE[report.status]
                    }`}
                  >
                    {report.status}
                  </span>
                </div>

                <p className={`text-[var(--lukas-text)] ${SCALE_TEXT[textScale]}`}>
                  {report.description}
                </p>

                {report.adminNote && (
                  <div className="rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-primary-soft)] px-4 py-3 text-sm text-[var(--lukas-text)]">
                    <strong className="font-bold">Admin Update: </strong>
                    {report.adminNote}
                  </div>
                )}

                <ResponsePlaybackControls
                  hasContent={true}
                  isSpeaking={isSpeaking}
                  isPaused={isPaused}
                  isSpeechSupported={isSpeechOutputSupported}
                  onListen={() =>
                    onSpeakReport(spoken, `Report ${report.id} summary`)
                  }
                  onPauseOrResume={onPauseOrResume}
                  onStop={onStopSpeaking}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
