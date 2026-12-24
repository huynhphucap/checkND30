"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileText,
  Loader2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import type { CheckReport, DocType } from "@/lib/checkers/types";
import { DOC_TYPE_LABELS, DOC_TYPE_OPTIONS } from "@/lib/checkers/docTypeLabels";
import { getFirebaseAuth } from "@/lib/firebase/client";
import ReportCard from "@/components/ReportCard";

const CONCURRENCY = 3;

type ItemStatus = "pending" | "checking" | "done" | "error";

interface BatchItem {
  id: string;
  file: File;
  status: ItemStatus;
  report?: CheckReport;
  error?: string;
}

async function runWithConcurrency<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let cursor = 0;
  async function next(): Promise<void> {
    const i = cursor++;
    if (i >= items.length) return;
    await worker(items[i]);
    return next();
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
}

export default function BatchChecker() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [running, setRunning] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [docType, setDocType] = useState<DocType>("cong_van");
  const inputRef = useRef<HTMLInputElement>(null);

  async function checkOne(item: BatchItem) {
    setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, status: "checking" } : it)));
    try {
      const formData = new FormData();
      formData.append("file", item.file);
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
        setItems((prev) =>
          prev.map((it) => (it.id === item.id ? { ...it, status: "error", error: data.error ?? "Lỗi không xác định" } : it))
        );
        return;
      }
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "done", report: data.report as CheckReport } : it))
      );
    } catch {
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "error", error: "Không thể kết nối tới máy chủ." } : it))
      );
    }
  }

  async function handleFiles(files: File[]) {
    const docxFiles = files.filter((f) => f.name.toLowerCase().endsWith(".docx"));
    const rejected = files.length - docxFiles.length;
    if (rejected > 0) {
      toast.error(`Bỏ qua ${rejected} file không phải .docx`);
    }
    if (docxFiles.length === 0) return;

    const newItems: BatchItem[] = docxFiles.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
      file,
      status: "pending",
    }));
    setItems((prev) => [...prev, ...newItems]);
    setRunning(true);
    try {
      await runWithConcurrency(newItems, CONCURRENCY, checkOne);
    } finally {
      setRunning(false);
    }
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length) void handleFiles(files);
    e.target.value = "";
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) void handleFiles(files);
  }

  const doneItems = items.filter((it) => it.status === "done" && it.report);
  const total = items.length;
  const avgScore = doneItems.length
    ? Math.round(doneItems.reduce((sum, it) => sum + (it.report?.score ?? 0), 0) / doneItems.length)
    : null;
  const passCount = doneItems.filter((it) => it.report?.passed).length;
  const errorCount = items.filter((it) => it.status === "error").length;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      <div className="flex items-center justify-center gap-2">
        <label htmlFor="batch-doc-type-select" className="text-sm text-black/50 dark:text-white/50">
          Loại văn bản:
        </label>
        <select
          id="batch-doc-type-select"
          value={docType}
          onChange={(e) => setDocType(e.target.value as DocType)}
          disabled={running}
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
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`group rounded-2xl border-2 border-dashed p-10 md:p-12 text-center transition-all duration-200 cursor-pointer ${
          dragActive
            ? "border-[var(--accent)] bg-[var(--accent-soft)] scale-[1.01]"
            : "border-black/15 dark:border-white/15 bg-[var(--card)]/50 hover:border-[var(--accent)]/50 hover:bg-[var(--accent-soft)]/50"
        }`}
      >
        <input ref={inputRef} type="file" accept=".docx" multiple className="hidden" onChange={onInputChange} />
        <div
          className={`mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center transition-transform duration-200 ${
            dragActive ? "scale-110" : "group-hover:scale-105"
          } bg-[var(--accent-soft)] text-[var(--accent)]`}
        >
          <UploadCloud className="w-7 h-7" strokeWidth={2} />
        </div>
        <p className="font-medium">Kéo thả nhiều file .docx vào đây</p>
        <p className="text-sm text-black/50 dark:text-white/50 mt-1 mb-5">
          Chọn hoặc kéo thả cùng lúc nhiều văn bản để kiểm tra hàng loạt
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[var(--accent)] to-fuchsia-500 text-white text-sm font-semibold px-5 py-2.5 shadow-md shadow-[var(--accent)]/20 transition-all hover:shadow-lg hover:shadow-[var(--accent)]/30 hover:-translate-y-0.5"
        >
          <UploadCloud className="w-4 h-4" strokeWidth={2.25} />
          Chọn nhiều file để kiểm tra
        </button>
      </div>

      {total > 0 && (
        <div className="flex flex-col gap-4 animate-fade-in-up">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
            <div>
              <p className="text-2xl font-bold">{total}</p>
              <p className="text-xs text-black/50 dark:text-white/50">File</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{avgScore ?? "–"}</p>
              <p className="text-xs text-black/50 dark:text-white/50">Điểm trung bình</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{passCount}</p>
              <p className="text-xs text-black/50 dark:text-white/50">Đạt</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{doneItems.length - passCount}</p>
              <p className="text-xs text-black/50 dark:text-white/50">Chưa đạt</p>
            </div>
            {errorCount > 0 && (
              <div>
                <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{errorCount}</p>
                <p className="text-xs text-black/50 dark:text-white/50">Lỗi file</p>
              </div>
            )}
            {running && (
              <span className="inline-flex items-center gap-1.5 text-xs text-black/50 dark:text-white/50 ml-auto">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Đang kiểm tra...
              </span>
            )}
          </div>

          <ul className="flex flex-col gap-3">
            {items.map((item) => {
              const expanded = expandedId === item.id;
              return (
                <li
                  key={item.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => item.report && setExpandedId(expanded ? null : item.id)}
                    disabled={!item.report}
                    className="w-full flex items-center gap-3 p-4 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors disabled:cursor-default"
                  >
                    <FileText className="w-4 h-4 shrink-0 text-black/40 dark:text-white/40" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{item.file.name}</p>
                      {item.status === "error" && (
                        <p className="text-xs text-red-500 truncate">{item.error}</p>
                      )}
                    </div>
                    {item.status === "pending" && (
                      <span className="text-xs text-black/40 dark:text-white/40">Chờ xử lý</span>
                    )}
                    {item.status === "checking" && (
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                    )}
                    {item.status === "error" && <XCircle className="w-4 h-4 text-red-500" />}
                    {item.status === "done" && item.report && (
                      <>
                        {item.report.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                        )}
                        <span
                          className={`shrink-0 text-xs font-semibold rounded-full px-2.5 py-1 ${
                            item.report.passed
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-red-500/10 text-red-600 dark:text-red-400"
                          }`}
                        >
                          {item.report.score} điểm
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 text-black/40 dark:text-white/40 transition-transform ${
                            expanded ? "rotate-180" : ""
                          }`}
                        />
                      </>
                    )}
                  </button>
                  {expanded && item.report && (
                    <div className="border-t border-[var(--border)] p-4">
                      <ReportCard
                        fileName={item.file.name}
                        report={item.report}
                        docTypeLabel={DOC_TYPE_LABELS[item.report.docType]}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
