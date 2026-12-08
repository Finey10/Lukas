export function HeaderLogo() {
  return (
    <header className="flex flex-col gap-3.5 border-b border-[#C8AD7F]/25 pb-6">
      <div className="flex items-center gap-4">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C8AD7F]/45 bg-[#1B1614]/90 shadow-[0_10px_30px_rgba(0,0,0,0.4)] backdrop-blur-md"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 36"
            className="h-7 w-7 text-[#C8AD7F]"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4 18C7.2 11.8 12.2 8.5 18 8.5C23.8 8.5 28.8 11.8 32 18C28.8 24.2 23.8 27.5 18 27.5C12.2 27.5 7.2 24.2 4 18Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="18"
              cy="18"
              r="4.5"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle cx="18" cy="18" r="1.8" fill="currentColor" />
            <path
              d="M28.5 8.5C30.3 10.2 31.5 12.2 32.2 14.3"
              stroke="#F4EFE6"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div>
          <h1
            className="text-3xl font-semibold tracking-tight text-[#F4EFE6] sm:text-4xl"
            style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
          >
            Lukas <span className="text-[#C8AD7F]">AI</span>
          </h1>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8AD7F]/90">
            Voice-First Visual Assistant
          </p>
        </div>
      </div>

      <p className="max-w-2xl text-sm leading-relaxed text-[#C2B8A3] sm:text-base">
        Welcome to Lukas AI. Point your camera ahead to scan your surroundings,
        read nearby text aloud, or ask Lukas a question by voice.
      </p>
    </header>
  );
}
