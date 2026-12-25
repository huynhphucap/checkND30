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
  docType: DocType | "";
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
  const [dragActive, setDragActive] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function checkOne(item: BatchItem, docType: DocType) {
    setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, docType, status: "checking" } : it)));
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

  function setItemDocType(id: string, docType: DocType) {
    const item = items.find((it) => it.id === id);
    if (!item || item.status === "checking") return;
    void checkOne(item, docType);
  }

  function applyDocTypeToAll(docType: DocType) {
    const targets = items.filter((it) => it.docType === "" && it.status !== "checking");
    if (targets.length === 0) return;
    void runWithConcurrency(targets, CONCURRENCY, (it) => checkOne(it, docType));
  }

  function handleFiles(files: File[]) {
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
      docType: "",
    }));
    setItems((prev) => [...prev, ...newItems]);
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length) handleFiles(files);
    e.target.value = "";
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) handleFiles(files);
  }

  const doneItems = items.filter((it) => it.status === "done" && it.report);
  const total = items.length;
  const avgScore = doneItems.length
    ? Math.round(doneItems.reduce((sum, it) => sum + (it.report?.score ?? 0), 0) / doneItems.length)
    : null;
  const passCount = doneItems.filter((it) => it.report?.passed).length;
  const errorCount = items.filter((it) => it.status === "error").length;
  const anyChecking = items.some((it) => it.status === "checking");
  const unsetCount = items.filter((it) => it.docType === "").length;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative overflow-hidden rounded-2xl bg-[var(--accent)] p-10 md:p-14 text-center cursor-pointer transition-[filter] duration-150 ${
          dragActive ? "brightness-90" : ""
        }`}
      >
        <div
          className={`absolute inset-3 md:inset-4 rounded-xl border-2 border-dashed pointer-events-none transition-colors ${
            dragActive ? "border-white/70" : "border-white/30"
          }`}
        />
        <input ref={inputRef} type="file" accept=".docx" multiple className="hidden" onChange={onInputChange} />
        <div className="relative flex flex-col items-center">
          <div className="mb-4 w-14 h-14 rounded-full flex items-center justify-center bg-white/15 text-white">
            <UploadCloud className="w-7 h-7" strokeWidth={2} />
          </div>
          <p className="font-semibold text-white text-lg">Kéo thả nhiều file .docx vào đây</p>
          <p className="text-sm text-white/75 mt-1 mb-6">
            Chọn hoặc kéo thả cùng lúc nhiều văn bản để kiểm tra hàng loạt, mỗi file tự chọn loại
            văn bản riêng bên dưới
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-white text-[var(--accent)] text-sm font-semibold px-5 py-2.5 transition-colors hover:bg-white/90"
          >
            <UploadCloud className="w-4 h-4" strokeWidth={2.25} />
            Chọn nhiều file để kiểm tra
          </button>
        </div>
      </div>

      {total > 0 && (
        <div className="flex flex-col gap-4 animate-fade-in-up">
          {unsetCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-4 py-3 text-sm">
              <span className="text-black/70 dark:text-white/70">
                Đặt loại văn bản cho {unsetCount} file chưa chọn:
              </span>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    applyDocTypeToAll(e.target.value as DocType);
                    e.target.value = "";
                  }
                }}
                className="text-sm font-medium rounded-md bg-[var(--card)] border border-[var(--border)] px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)]"
              >
                <option value="" disabled>
                  -- Chọn loại --
                </option>
                {DOC_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-[var(--border)] bg-[var(--card)] p-5">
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
            {anyChecking && (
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
                  className="rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden"
                >
                  <div className="w-full flex items-center gap-3 p-4">
                    <FileText className="w-4 h-4 shrink-0 text-black/40 dark:text-white/40" />
                    <div
                      className={`flex-1 min-w-0 ${item.report ? "cursor-pointer" : ""}`}
                      onClick={() => item.report && setExpandedId(expanded ? null : item.id)}
                    >
                      <p className="font-medium truncate">{item.file.name}</p>
                      {item.status === "error" && (
                        <p className="text-xs text-red-500 truncate">{item.error}</p>
                      )}
                    </div>

                    <select
                      value={item.docType}
                      onChange={(e) => setItemDocType(item.id, e.target.value as DocType)}
                      disabled={item.status === "checking"}
                      className={`shrink-0 max-w-[9.5rem] text-xs font-medium rounded-md bg-[var(--background)] border px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] ${
                        item.docType === "" ? "border-[var(--accent)]/40" : "border-[var(--border)]"
                      }`}
                    >
                      <option value="" disabled>
                        -- Loại --
                      </option>
                      {DOC_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {item.status === "pending" && item.docType === "" && (
                      <span className="shrink-0 text-xs text-[var(--accent)] font-medium">Chưa chọn loại</span>
                    )}
                    {item.status === "pending" && item.docType !== "" && (
                      <span className="shrink-0 text-xs text-black/40 dark:text-white/40">Chờ xử lý</span>
                    )}
                    {item.status === "checking" && (
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[var(--accent)]" />
                    )}
                    {item.status === "error" && <XCircle className="w-4 h-4 shrink-0 text-red-500" />}
                    {item.status === "done" && item.report && (
                      <span
                        className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold rounded-full px-2.5 py-1 ${
                          item.report.passed
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-red-500/10 text-red-600 dark:text-red-400"
                        }`}
                      >
                        {item.report.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {item.report.score} điểm
                      </span>
                    )}
                    {item.report && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : item.id)}
                        aria-label={expanded ? "Thu gọn" : "Mở rộng"}
                        className="shrink-0 p-1 -m-1 text-black/40 dark:text-white/40"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    )}
                  </div>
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
