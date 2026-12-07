"use client";

import { useState } from "react";

interface AskFallbackInputProps {
  canCapture: boolean;
  isAnalyzing: boolean;
  isVoicePreferredFallback: boolean;
  onSubmitQuestion: (question: string) => void;
}

export function AskFallbackInput({
  canCapture,
  isAnalyzing,
  isVoicePreferredFallback,
  onSubmitQuestion,
}: AskFallbackInputProps) {
  const [question, setQuestion] = useState("");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || !canCapture || isAnalyzing) return;
    onSubmitQuestion(trimmed);
    setQuestion("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Ask Lukas with typed text"
      className={`rounded-2xl border p-3.5 ${
        isVoicePreferredFallback
          ? "border-amber-400/50 bg-amber-950/20"
          : "border-cyan-500/25 bg-[#0B142B]"
      }`}
    >
      <label
        htmlFor="lukas-text-question"
        className="block text-sm font-semibold text-slate-200"
      >
        {isVoicePreferredFallback
          ? "Type a question for Lukas (voice input unavailable)"
          : "Or type a question about the camera view"}
      </label>

      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="lukas-text-question"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Example: Is there a chair ahead?"
          maxLength={500}
          disabled={!canCapture || isAnalyzing}
          className="min-h-[48px] w-full rounded-xl border border-cyan-500/35 bg-[#050A18] px-3.5 py-2 text-base text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!canCapture || isAnalyzing || question.trim().length === 0}
          className="min-h-[48px] shrink-0 rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-5 py-2 text-base font-bold text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
        >
          Ask
        </button>
      </div>
    </form>
  );
}
