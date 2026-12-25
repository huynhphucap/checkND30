"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, FileText, Loader2, Minus, TrendingDown, TrendingUp, UploadCloud } from "lucide-react";
import type { CheckReport, DocType, PreviousCheckSummary, RuleResult } from "@/lib/checkers/types";
import { DOC_TYPE_LABELS, DOC_TYPE_OPTIONS } from "@/lib/checkers/docTypeLabels";
import { getFirebaseAuth } from "@/lib/firebase/client";
import ReportCard from "@/components/ReportCard";
import ShareButton from "@/components/ShareButton";
import DocumentPreview from "@/components/DocumentPreview";

const CHECK_TOAST_ID = "docx-check";

interface CheckResponse {
  fileName: string;
  report: CheckReport;
  paragraphs?: string[];
  previousCheck?: PreviousCheckSummary | null;
}

function formatCompareDate(iso: string | null) {
  if (!iso) return "lần trước";
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** So trạng thái từng tiêu chí (theo id, ổn định trong cùng 1 loại văn bản) với lần kiểm tra
 * trước để đếm số lỗi đã sửa / số lỗi mới phát sinh. */
function compareWithPrevious(current: RuleResult[], previous: PreviousCheckSummary) {
  const prevStatusById = new Map(previous.results.map((r) => [r.id, r.status]));
  let fixedCount = 0;
  let newIssueCount = 0;
  for (const r of current) {
    const prevStatus = prevStatusById.get(r.id);
    if (prevStatus === undefined) continue;
    const wasIssue = prevStatus === "fail" || prevStatus === "warning";
    const isIssue = r.status === "fail" || r.status === "warning";
    if (wasIssue && !isIssue) fixedCount++;
    if (!wasIssue && isIssue) newIssueCount++;
  }
  return { fixedCount, newIssueCount };
}

export default function UploadChecker() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [docType, setDocType] = useState<DocType | "">("");
  const [docTypeError, setDocTypeError] = useState(false);
  const [focusedRule, setFocusedRule] = useState<RuleResult | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function validateDocType(): boolean {
    if (docType === "") {
      setDocTypeError(true);
      toast.error("Vui lòng chọn loại văn bản", {
        description: "Chọn Công văn hoặc Quyết định trước khi kiểm tra.",
      });
      return false;
    }
    return true;
  }

  async function handleFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".docx")) {
      toast.error("Chỉ hỗ trợ file .docx", {
        description: `"${file.name}" không đúng định dạng yêu cầu.`,
      });
      return;
    }

    setLoading(true);
    setResult(null);
    setFocusedRule(null);
    setShowPreview(false);
    setFileName(file.name);
    toast.loading("Đang phân tích thể thức văn bản...", { id: CHECK_TOAST_ID });

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("docType", docType);

      const currentUser = getFirebaseAuth().currentUser;
      const idToken = currentUser ? await currentUser.getIdToken() : null;

      const res = await fetch("/api/check", {
        method: "POST",
        body: formData,
        headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Có lỗi xảy ra khi kiểm tra file.", { id: CHECK_TOAST_ID });
        return;
      }
      const checkResult = data as CheckResponse;
      setResult(checkResult);

      const okCount = checkResult.report.results.filter((r) => r.status === "pass").length;
      const total = checkResult.report.results.length;
      if (checkResult.report.passed) {
        toast.success("Đạt thể thức văn bản!", {
          id: CHECK_TOAST_ID,
          description: `${okCount}/${total} tiêu chí đạt yêu cầu.`,
        });
      } else {
        toast.warning("Văn bản chưa đạt thể thức", {
          id: CHECK_TOAST_ID,
          description: `${okCount}/${total} tiêu chí đạt - xem chi tiết bên dưới để chỉnh sửa.`,
        });
      }
    } catch {
      toast.error("Không thể kết nối tới máy chủ. Vui lòng thử lại.", { id: CHECK_TOAST_ID });
    } finally {
      setLoading(false);
    }
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (!validateDocType()) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  const comparison =
    result?.previousCheck ? compareWithPrevious(result.report.results, result.previousCheck) : null;
  const scoreDelta =
    result?.previousCheck ? result.report.score - result.previousCheck.score : 0;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      <div className="flex items-center justify-center gap-2">
        <label htmlFor="doc-type-select" className="text-sm text-black/50 dark:text-white/50">
          Loại văn bản:
        </label>
        <select
          id="doc-type-select"
          value={docType}
          onChange={(e) => {
            setDocType(e.target.value as DocType);
            setDocTypeError(false);
          }}
          disabled={loading}
          className={`text-sm font-medium rounded-md bg-[var(--card)] border px-3 py-1.5 focus:outline-none focus:ring-2 ${
            docTypeError
              ? "border-red-500 ring-2 ring-red-500/30"
              : "border-[var(--border)] focus:ring-[var(--accent)]/30 focus:border-[var(--accent)]"
          }`}
        >
          <option value="" disabled>
            -- Chọn loại văn bản --
          </option>
          {DOC_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {docTypeError && (
        <p className="-mt-4 text-center text-sm font-medium text-red-600 dark:text-red-400">
          Vui lòng chọn loại văn bản trước khi kiểm tra
        </p>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!loading) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          if (!loading) onDrop(e);
          else e.preventDefault();
        }}
        onClick={() => {
          if (!loading && validateDocType()) inputRef.current?.click();
        }}
        className={`relative overflow-hidden rounded-2xl bg-[var(--accent)] p-10 md:p-14 text-center transition-[filter] duration-150 ${
          loading ? "cursor-wait brightness-95" : "cursor-pointer"
        } ${dragActive ? "brightness-90" : ""}`}
      >
        <div
          className={`absolute inset-3 md:inset-4 rounded-xl border-2 border-dashed pointer-events-none transition-colors ${
            dragActive ? "border-white/70" : "border-white/30"
          }`}
        />
        <input
          ref={inputRef}
          type="file"
          accept=".docx"
          className="hidden"
          onChange={onInputChange}
          disabled={loading}
        />
        <div className="relative flex flex-col items-center">
          <div className="mb-4 w-14 h-14 rounded-full flex items-center justify-center bg-white/15 text-white">
            {loading ? (
              <Loader2 className="w-7 h-7 animate-spin" strokeWidth={2} />
            ) : (
              <UploadCloud className="w-7 h-7" strokeWidth={2} />
            )}
          </div>
          <p className="font-semibold text-white text-lg">
            {loading ? "Đang phân tích thể thức văn bản..." : "Kéo thả file .docx vào đây"}
          </p>
          <p className="text-sm text-white/75 mt-1 mb-6">
            {loading ? "Vui lòng chờ trong giây lát" : "Chỉ hỗ trợ file .docx, tối đa 10MB"}
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={(e) => {
              e.stopPropagation();
              if (validateDocType()) inputRef.current?.click();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-white text-[var(--accent)] text-sm font-semibold px-5 py-2.5 transition-colors hover:bg-white/90 disabled:opacity-50 disabled:pointer-events-none"
          >
            <UploadCloud className="w-4 h-4" strokeWidth={2.25} />
            Chọn file để kiểm tra
          </button>
          {fileName && (
            <p className="flex max-w-full items-center gap-1.5 text-sm mt-5 font-mono bg-white/15 text-white rounded px-3 py-1">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span className="min-w-0 truncate">{fileName}</span>
            </p>
          )}
        </div>
      </div>

      {result && comparison && result.previousCheck && (
        <div
          className={`flex items-start gap-3 rounded-lg border p-4 text-sm animate-fade-in-up ${
            scoreDelta < 0 || comparison.newIssueCount > 0
              ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
              : scoreDelta > 0 || comparison.fixedCount > 0
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                : "border-[var(--border)] bg-[var(--card)] text-black/60 dark:text-white/60"
          }`}
        >
          {scoreDelta > 0 ? (
            <TrendingUp className="w-5 h-5 shrink-0 mt-0.5" />
          ) : scoreDelta < 0 ? (
            <TrendingDown className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <Minus className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-semibold">
              So với lần kiểm tra trước ({formatCompareDate(result.previousCheck.createdAt)}): điểm{" "}
              {result.previousCheck.score} → {result.report.score}
              {scoreDelta !== 0 ? ` (${scoreDelta > 0 ? "+" : ""}${scoreDelta})` : ""}
            </p>
            <p className="mt-0.5 opacity-90">
              Đã sửa {comparison.fixedCount} lỗi
              {comparison.newIssueCount > 0 ? `, phát sinh ${comparison.newIssueCount} lỗi mới` : ""}.
            </p>
          </div>
        </div>
      )}

      {result && (
        <>
          <ReportCard
            fileName={result.fileName}
            report={result.report}
            docTypeLabel={DOC_TYPE_LABELS[result.report.docType]}
            onRetry={() => validateDocType() && inputRef.current?.click()}
            headerActions={<ShareButton fileName={result.fileName} report={result.report} />}
            onRuleFocus={
              result.paragraphs
                ? (rule) => {
                    setFocusedRule(rule);
                    setShowPreview(true);
                  }
                : undefined
            }
            focusedRuleId={focusedRule?.id}
          />

          {result.paragraphs && result.paragraphs.length > 0 && (
            <div className="rounded-xl border border-[var(--accent)]/25 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="w-full flex items-center gap-2 px-4 py-3 text-sm font-medium text-black/70 dark:text-white/70 bg-[var(--accent-soft)] hover:bg-[var(--accent)]/10 transition-colors"
              >
                <FileText className="w-4 h-4 shrink-0 text-[var(--accent)]" />
                <span className="flex-1 text-left">
                  {showPreview ? "Ẩn văn bản gốc" : "Xem văn bản gốc (highlight lỗi)"}
                </span>
                <ChevronDown className={`w-4 h-4 shrink-0 text-[var(--accent)] transition-transform ${showPreview ? "rotate-180" : ""}`} />
              </button>
              {showPreview && (
                <div className="border-t border-[var(--accent)]/15">
                  <DocumentPreview
                    paragraphs={result.paragraphs}
                    highlightIndexes={new Set(focusedRule?.evidenceParagraphIndexes ?? [])}
                    highlightStatus={focusedRule?.status ?? null}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
