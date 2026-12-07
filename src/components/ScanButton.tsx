interface ScanButtonProps {
  variant?: "scan" | "read_text";
  isLoading?: boolean;
  disabled?: boolean;
  highContrastBorders?: boolean;
  onClick: () => void;
}

export function ScanButton({
  variant = "scan",
  isLoading = false,
  disabled = false,
  highContrastBorders = false,
  onClick,
}: ScanButtonProps) {
  const isPrimaryScan = variant === "scan";

  const title = isPrimaryScan
    ? isLoading
      ? "Scanning Surroundings…"
      : "Scan Surroundings"
    : isLoading
    ? "Reading Text…"
    : "Read Text";

  const subtitle = isPrimaryScan
    ? "Describe objects, people, and paths ahead"
    : "Read signs, labels, or documents aloud";

  if (isPrimaryScan) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        className={`flex min-h-[76px] w-full items-center gap-4 rounded-2xl bg-cyan-400 px-5 py-4 text-left text-[#050A18] shadow-[0_8px_30px_rgba(34,211,238,0.28)] transition hover:bg-cyan-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300 disabled:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white ${
          highContrastBorders ? "ring-2 ring-white/70" : ""
        }`}
      >
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#050A18]/15"
          aria-hidden="true"
        >
          {isLoading ? (
            <span className="h-6 w-6 animate-spin rounded-full border-3 border-[#050A18]/30 border-t-[#050A18]" />
          ) : (
            <svg
              viewBox="0 0 24 24"
              className="h-7 w-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 8V5a2 2 0 0 1 2-2h3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M21 16v3a2 2 0 0 1-2 2h-3"
              />
              <circle cx="12" cy="12" r="3.5" />
            </svg>
          )}
        </span>

        <div>
          <span className="block text-lg font-extrabold leading-tight">
            {title}
          </span>
          <span className="mt-1 block text-sm font-semibold opacity-85">
            {subtitle}
          </span>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border-2 bg-[#0B142B] px-4 py-3.5 text-left text-white transition hover:border-cyan-300 hover:bg-[#111D3D] active:scale-[0.99] disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800/70 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${
        highContrastBorders ? "border-cyan-300" : "border-cyan-400/50"
      }`}
    >
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300"
        aria-hidden="true"
      >
        {isLoading ? (
          <span className="h-5 w-5 animate-spin rounded-full border-3 border-cyan-300/30 border-t-cyan-300" />
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 7V5h16v2M12 5v14M9 19h6"
            />
          </svg>
        )}
      </span>

      <div>
        <span className="block text-base font-bold leading-tight">{title}</span>
        <span className="mt-1 block text-xs font-medium leading-snug text-slate-300">
          {subtitle}
        </span>
      </div>
    </button>
  );
}
