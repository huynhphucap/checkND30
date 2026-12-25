"use client";

import { useEffect, useRef } from "react";
import type { RuleStatus } from "@/lib/checkers/types";

const STATUS_BG: Record<RuleStatus, string> = {
  fail: "bg-red-500/10 ring-1 ring-red-500/30",
  warning: "bg-amber-500/10 ring-1 ring-amber-500/30",
  pass: "bg-emerald-500/10 ring-1 ring-emerald-500/30",
};

export default function DocumentPreview({
  paragraphs,
  highlightIndexes,
  highlightStatus,
}: {
  paragraphs: string[];
  highlightIndexes: Set<number>;
  highlightStatus: RuleStatus | null;
}) {
  const refs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    if (highlightIndexes.size === 0) return;
    const firstIdx = Math.min(...highlightIndexes);
    refs.current[firstIdx]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightIndexes]);

  return (
    <div className="max-h-[32rem] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 flex flex-col gap-0.5 text-sm font-mono whitespace-pre-wrap">
      {paragraphs.map((text, i) => {
        const highlighted = highlightIndexes.has(i);
        const isBlank = text.trim().length === 0;
        return (
          <div
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={`rounded px-2 py-1 transition-colors ${
              highlighted && highlightStatus ? STATUS_BG[highlightStatus] : ""
            }`}
          >
            {isBlank ? "\u00A0" : text}
          </div>
        );
      })}
    </div>
  );
}
