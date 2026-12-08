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
        className={`flex min-h-[76px] w-full items-center gap-4 rounded-2xl border bg-gradient-to-r from-[#5E1921] via-[#4D141B] to-[#3B0F14] px-5 py-4 text-left text-[#F4EFE6] shadow-[0_14px_34px_rgba(0,0,0,0.45)] transition hover:border-[#C8AD7F]/80 hover:from-[#6D1E27] hover:to-[#471319] active:scale-[0.99] disabled:cursor-not-allowed disabled:border-[#C8AD7F]/15 disabled:bg-[#241D1A]/60 disabled:from-[#241D1A]/60 disabled:to-[#241D1A]/60 disabled:text-[#C2B8A3]/45 disabled:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 ${
          highContrastBorders ? "border-2 border-[#D6BE96]" : "border-[#C8AD7F]/45"
        }`}
      >
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#C8AD7F]/35 bg-[#110E0D]/45 text-[#C8AD7F]"
          aria-hidden="true"
        >
          {isLoading ? (
            <span className="h-6 w-6 animate-spin rounded-full border-3 border-[#C8AD7F]/30 border-t-[#C8AD7F]" />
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
      className={`flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border bg-[#1B1614]/90 px-4 py-3.5 text-left text-[#F4EFE6] shadow-[0_10px_28px_rgba(0,0,0,0.3)] backdrop-blur-md transition hover:border-[#C8AD7F]/65 hover:bg-[#241D1A] active:scale-[0.99] disabled:cursor-not-allowed disabled:border-[#C8AD7F]/15 disabled:bg-[#1B1614]/50 disabled:text-[#C2B8A3]/45 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8AD7F]/60 ${
        highContrastBorders ? "border-2 border-[#D6BE96]" : "border-[#C8AD7F]/25"
      }`}
    >
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#C8AD7F]/25 bg-[#110E0D]/70 text-[#C8AD7F]"
        aria-hidden="true"
      >
        {isLoading ? (
          <span className="h-5 w-5 animate-spin rounded-full border-3 border-[#C8AD7F]/30 border-t-[#C8AD7F]" />
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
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
        <span className="block text-base font-semibold tracking-tight leading-tight">
          {title}
        </span>
        <span className="mt-1 block text-xs font-normal leading-snug text-[#C2B8A3]">
          {subtitle}
        </span>
      </div>
    </button>
  );
}
