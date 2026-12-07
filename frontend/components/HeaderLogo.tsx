export function HeaderLogo() {
  return (
    <header className="flex flex-col gap-3 border-b border-cyan-500/20 pb-5">
      <div className="flex items-center gap-3.5">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/40 bg-[#0B142B] shadow-[0_0_24px_rgba(34,211,238,0.18)]"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 36"
            className="h-7 w-7 text-cyan-400"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4 18C7.2 11.8 12.2 8.5 18 8.5C23.8 8.5 28.8 11.8 32 18C28.8 24.2 23.8 27.5 18 27.5C12.2 27.5 7.2 24.2 4 18Z"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="18"
              cy="18"
              r="4.5"
              stroke="currentColor"
              strokeWidth="2.4"
            />
            <circle cx="18" cy="18" r="1.8" fill="currentColor" />
            <path
              d="M28.5 8.5C30.3 10.2 31.5 12.2 32.2 14.3"
              stroke="#67E8F9"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Lukas <span className="text-cyan-400">AI</span>
          </h1>
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            Voice-First Visual Assistant
          </p>
        </div>
      </div>

      <p className="max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
        Welcome to Lukas AI. Point your camera ahead to scan your surroundings,
        read nearby text aloud, or ask Lukas a question by voice.
      </p>
    </header>
  );
}
