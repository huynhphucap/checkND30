"use client";

import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, XCircle } from "lucide-react";
import type { CheckReport, RuleResult, RuleStatus } from "@/lib/checkers/types";

const STATUS_META: Record<
  RuleStatus,
  {
    label: string;
    badgeClass: string;
    borderClass: string;
    bgTintClass: string;
    icon: typeof CheckCircle2;
    iconClass: string;
  }
> = {
  pass: {
    label: "Đạt",
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-500/20",
    borderClass: "border-l-emerald-500",
    bgTintClass: "bg-emerald-500/[0.04]",
    icon: CheckCircle2,
    iconClass: "text-emerald-600 dark:text-emerald-500",
  },
  fail: {
    label: "Không đạt",
    badgeClass: "bg-red-500/10 text-red-700 dark:text-red-400 ring-1 ring-red-500/20",
    borderClass: "border-l-red-500",
    bgTintClass: "bg-red-500/[0.04]",
    icon: XCircle,
    iconClass: "text-red-600 dark:text-red-500",
  },
  warning: {
    label: "Cần kiểm tra",
    badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-1 ring-amber-500/20",
    borderClass: "border-l-amber-500",
    bgTintClass: "bg-amber-500/[0.04]",
    icon: AlertTriangle,
    iconClass: "text-amber-600 dark:text-amber-500",
  },
};

// Thứ tự ưu tiên hiển thị: lỗi nặng trước, để không phải cuộn nhiều mới thấy vấn đề.
const STATUS_ORDER: RuleStatus[] = ["fail", "warning", "pass"];

type FilterValue = "all" | RuleStatus;

function scoreRingColor(score: number) {
  if (score >= 80) return "#10b981";
  if (score >= 50) return "#f59e0b";
  return "#ef4444";
}

export interface ReportCardProps {
  fileName: string;
  report: CheckReport;
  docTypeLabel?: string;
  /** Hiện nút "Sửa xong, kiểm tra lại" khi văn bản chưa đạt, và gọi callback này khi bấm. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Slot thêm nút hành động cạnh nút tải PDF (VD nút "Chia sẻ" ở feature 6). */
  headerActions?: React.ReactNode;
  showPdfButton?: boolean;
  className?: string;
  /** Khi có, các tiêu chí có evidenceParagraphIndexes trở thành bấm được để highlight trên bản xem trước văn bản gốc. */
  onRuleFocus?: (rule: RuleResult) => void;
  focusedRuleId?: string | null;
}

export default function ReportCard({
  fileName,
  report,
  docTypeLabel = "Công văn",
  onRetry,
  retryLabel = "Sửa xong, kiểm tra lại",
  headerActions,
  showPdfButton = true,
  className = "",
  onRuleFocus,
  focusedRuleId,
}: ReportCardProps) {
  const [filter, setFilter] = useState<FilterValue>("all");
  const printAreaRef = useRef<HTMLDivElement>(null);

  const results = report.results;
  const total = results.length;
  const counts = useMemo(() => {
    const c: Record<RuleStatus, number> = { pass: 0, fail: 0, warning: 0 };
    for (const r of results) c[r.status]++;
    return c;
  }, [results]);
  const passCount = counts.pass;

  const sortedResults = useMemo(
    () => [...results].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)),
    [results]
  );
  const visibleResults = filter === "all" ? sortedResults : sortedResults.filter((r) => r.status === filter);

  const filterOptions: Array<{ value: FilterValue; label: string; count: number }> = [
    { value: "all", label: "Tất cả", count: total },
    { value: "fail", label: STATUS_META.fail.label, count: counts.fail },
    { value: "warning", label: STATUS_META.warning.label, count: counts.warning },
    { value: "pass", label: STATUS_META.pass.label, count: counts.pass },
  ];

  function handlePrint() {
    const el = printAreaRef.current;
    if (!el) return;
    el.classList.add("print-only-this");
    const cleanup = () => {
      el.classList.remove("print-only-this");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  return (
    <div ref={printAreaRef} className={`flex flex-col gap-4 animate-fade-in-up ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-lg border border-[var(--border)] bg-[var(--card)] p-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative w-14 h-14 shrink-0">
            <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
              <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="3" className="text-black/8 dark:text-white/10" />
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke={scoreRingColor(report.score)}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={`${(report.score / 100) * 100.5} 200`}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
              {report.score}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{fileName}</p>
            <p className="text-sm text-black/50 dark:text-white/50">
              Loại văn bản: {docTypeLabel} · {passCount}/{total} tiêu chí đạt
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end sm:ml-auto shrink-0">
          <span
            className={`text-sm font-semibold px-3 py-1 rounded-full ${
              report.passed
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "bg-red-500/10 text-red-700 dark:text-red-400"
            }`}
          >
            {report.passed ? "Đạt thể thức" : "Chưa đạt"}
          </span>
          <div className="print:hidden flex items-center gap-2">
            {headerActions}
            {showPdfButton && (
              <button
                type="button"
                onClick={handlePrint}
                title="Tải/in báo cáo dạng PDF"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-black/60 dark:text-white/60 border border-[var(--border)] rounded-md px-2.5 py-1.5 transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--foreground)]"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={2} />
                Tải PDF
              </button>
            )}
            {onRetry && !report.passed && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] bg-[var(--accent-soft)] rounded-md px-2.5 py-1.5 transition-opacity hover:opacity-80"
              >
                {retryLabel}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="print:hidden flex flex-wrap gap-1.5">
        {filterOptions.map((opt) => {
          const active = filter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              disabled={opt.count === 0 && opt.value !== "all"}
              className={`inline-flex items-center gap-1.5 text-sm font-medium rounded-md px-3 py-1.5 border transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                active
                  ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                  : "bg-[var(--card)] text-black/70 dark:text-white/70 border-[var(--border)] hover:border-[var(--accent)]/50"
              }`}
            >
              {opt.label}
              <span
                className={`text-xs rounded px-1.5 ${
                  active ? "bg-white/20" : "bg-black/5 dark:bg-white/10"
                }`}
              >
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>

      {visibleResults.length === 0 ? (
        <p className="text-center text-sm text-black/50 dark:text-white/50 py-8">
          Không có tiêu chí nào ở mục này.
        </p>
      ) : (
        <ul className="flex flex-col gap-3 max-h-[32rem] overflow-y-auto pr-1 -mr-1 print:max-h-none print:overflow-visible">
          {visibleResults.map((r, i) => {
            const meta = STATUS_META[r.status];
            const Icon = meta.icon;
            const hasEvidence = !!onRuleFocus && (r.evidenceParagraphIndexes?.length ?? 0) > 0;
            const isFocused = focusedRuleId === r.id;
            return (
              <li
                key={r.id}
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                onClick={hasEvidence ? () => onRuleFocus(r) : undefined}
                className={`animate-fade-in-up rounded-lg border border-[var(--border)] border-l-4 ${meta.borderClass} ${meta.bgTintClass} p-4 flex flex-col gap-1.5 transition-colors print:break-inside-avoid ${
                  hasEvidence ? "cursor-pointer hover:brightness-95 dark:hover:brightness-125" : ""
                } ${isFocused ? "ring-2 ring-[var(--accent)]/50" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium inline-flex items-center gap-2">
                    <Icon className={`w-4 h-4 shrink-0 ${meta.iconClass}`} strokeWidth={2} />
                    {r.label}
                  </span>
                  <span className={`shrink-0 text-xs font-medium rounded-full px-2.5 py-1 ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="text-sm text-black/70 dark:text-white/70 pl-6">{r.message}</p>
                {r.suggestion && (
                  <p className="text-sm text-black/80 dark:text-white/80 pl-6 flex gap-1.5">
                    <span className="shrink-0 font-semibold text-[var(--accent)]">Giải pháp:</span>
                    <span>{r.suggestion}</span>
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 pl-6">
                  <p className="text-xs text-black/35 dark:text-white/35">{r.reference}</p>
                  {hasEvidence && (
                    <span className="print:hidden shrink-0 text-xs font-medium text-[var(--accent)]">
                      {isFocused ? "Đang xem trên văn bản ↓" : "Xem trên văn bản →"}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
