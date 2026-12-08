import Link from "next/link";

interface HeaderLogoProps {
  mode?: "student" | "admin";
  onOpenSettings?: () => void;
  onGoHome?: () => void;
}

export function HeaderLogo({
  mode = "student",
  onOpenSettings,
  onGoHome,
}: HeaderLogoProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lukas-border)] pb-4">
      <div className="flex items-center gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 36"
            className="h-6 w-6"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M5 18C8.2 12.2 12.8 9 18 9C23.2 9 27.8 12.2 31 18C27.8 23.8 23.2 27 18 27C12.8 27 8.2 23.8 5 18Z"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="18"
              cy="18"
              r="4.2"
              stroke="currentColor"
              strokeWidth="2.4"
            />
            <circle cx="18" cy="18" r="1.7" fill="currentColor" />
          </svg>
        </div>

        <div>
          {onGoHome ? (
            <button
              type="button"
              onClick={onGoHome}
              className="text-left focus-visible:outline-none"
            >
              <span
                className="block text-3xl font-semibold tracking-tight text-[var(--lukas-text)] sm:text-4xl"
                style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
              >
                Lukas
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--lukas-primary)]">
                Accessible Campus Companion
              </span>
            </button>
          ) : (
            <div>
              <p
                className="text-3xl font-semibold tracking-tight text-[var(--lukas-text)] sm:text-4xl"
                style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
              >
                {mode === "admin" ? "Lukas Administration" : "Lukas"}
              </p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--lukas-primary)]">
                Accessible Campus Companion
              </p>
            </div>
          )}
        </div>
      </div>

      {mode === "student" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] transition hover:border-[var(--lukas-primary)]"
          >
            Camera View
          </Link>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open accessibility and speech settings"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] transition hover:border-[var(--lukas-primary)]"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
                />
              </svg>
              <span>Settings</span>
            </button>
          )}
        </div>
      ) : (
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] transition hover:border-[var(--lukas-primary)]"
        >
          Student Companion
        </Link>
      )}
    </header>
  );
}
