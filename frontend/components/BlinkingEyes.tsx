"use client";

/**
 * Minimalist luxury blinking eyes indicator shown while Lukas AI is scanning.
 */
export function BlinkingEyes() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center gap-2 select-none"
    >
      <div className="flex items-center gap-4 rounded-full border border-[#C8AD7F]/45 bg-[#1B1614]/90 px-6 py-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md">
        {[0, 1].map((eyeIndex) => (
          <div
            key={eyeIndex}
            className="lukas-eye-blink relative flex h-8 w-10 items-center justify-center overflow-hidden rounded-[999px] border border-[#C8AD7F]/70 bg-[#110E0D]"
          >
            <div className="lukas-pupil-glance relative flex h-5 w-5 items-center justify-center rounded-full border border-[#C8AD7F]/80 bg-[#5E1921]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#110E0D]" />
              <span className="absolute right-1 top-1 h-1 w-1 rounded-full bg-[#F4EFE6]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
