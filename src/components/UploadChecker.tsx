"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, FileText, Loader2, UploadCloud } from "lucide-react";
import type { CheckReport, DocType, RuleResult } from "@/lib/checkers/types";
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
}

export default function UploadChecker() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [docType, setDocType] = useState<DocType>("cong_van");
  const [focusedRule, setFocusedRule] = useState<RuleResult | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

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
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      <div className="flex items-center justify-center gap-2">
        <label htmlFor="doc-type-select" className="text-sm text-black/50 dark:text-white/50">
          Loại văn bản:
        </label>
        <select
          id="doc-type-select"
          value={docType}
          onChange={(e) => setDocType(e.target.value as DocType)}
          disabled={loading}
          className="text-sm font-medium rounded-full bg-[var(--card)] border border-[var(--border)] px-3 py-1.5 shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
        >
          {DOC_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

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
        onClick={() => !loading && inputRef.current?.click()}
        className={`group rounded-2xl border-2 border-dashed p-10 md:p-12 text-center transition-all duration-200 ${
          loading
            ? "cursor-wait border-black/10 dark:border-white/10 bg-[var(--card)]/50"
            : "cursor-pointer"
        } ${
          dragActive
            ? "border-[var(--accent)] bg-[var(--accent-soft)] scale-[1.01]"
            : loading
              ? ""
              : "border-black/15 dark:border-white/15 bg-[var(--card)]/50 hover:border-[var(--accent)]/50 hover:bg-[var(--accent-soft)]/50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".docx"
          className="hidden"
          onChange={onInputChange}
          disabled={loading}
        />
        <div
          className={`mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center transition-transform duration-200 ${
            dragActive ? "scale-110" : "group-hover:scale-105"
          } bg-[var(--accent-soft)] text-[var(--accent)]`}
        >
          {loading ? (
            <Loader2 className="w-7 h-7 animate-spin" strokeWidth={2} />
          ) : (
            <UploadCloud className="w-7 h-7" strokeWidth={2} />
          )}
        </div>
        <p className="font-medium">
          {loading ? "Đang phân tích thể thức văn bản..." : "Kéo thả file .docx vào đây"}
        </p>
        <p className="text-sm text-black/50 dark:text-white/50 mt-1 mb-5">
          {loading ? "Vui lòng chờ trong giây lát" : "Chỉ hỗ trợ file .docx, tối đa 10MB"}
        </p>
        <button
          type="button"
          disabled={loading}
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[var(--accent)] to-fuchsia-500 text-white text-sm font-semibold px-5 py-2.5 shadow-md shadow-[var(--accent)]/20 transition-all hover:shadow-lg hover:shadow-[var(--accent)]/30 hover:-translate-y-0.5 disabled:opacity-50 disabled:pointer-events-none disabled:translate-y-0"
        >
          <UploadCloud className="w-4 h-4" strokeWidth={2.25} />
          Chọn file để kiểm tra
        </button>
        {fileName && (
          <p className="inline-flex items-center gap-1.5 text-sm mt-5 font-mono bg-black/5 dark:bg-white/10 rounded-full px-3 py-1">
            <FileText className="w-3.5 h-3.5" />
            {fileName}
          </p>
        )}
      </div>

      {result && (
        <>
          <ReportCard
            fileName={result.fileName}
            report={result.report}
            docTypeLabel={DOC_TYPE_LABELS[result.report.docType]}
            onRetry={() => inputRef.current?.click()}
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
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="self-start inline-flex items-center gap-1.5 text-sm font-medium text-black/60 dark:text-white/60 hover:text-[var(--accent)] transition-colors"
              >
                <ChevronDown className={`w-4 h-4 transition-transform ${showPreview ? "rotate-180" : ""}`} />
                {showPreview ? "Ẩn văn bản gốc" : "Xem văn bản gốc (highlight lỗi)"}
              </button>
              {showPreview && (
                <DocumentPreview
                  paragraphs={result.paragraphs}
                  highlightIndexes={new Set(focusedRule?.evidenceParagraphIndexes ?? [])}
                  highlightStatus={focusedRule?.status ?? null}
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
