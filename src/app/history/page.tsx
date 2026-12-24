"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  Timestamp,
  where,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { ChevronDown, Clock3, FileText, LogIn } from "lucide-react";
import { getFirebaseAuth, getFirestoreDb } from "@/lib/firebase/client";
import type { CheckReport } from "@/lib/checkers/types";
import { docTypeLabel } from "@/lib/checkers/docTypeLabels";
import ReportCard from "@/components/ReportCard";

const PAGE_SIZE = 10;

interface HistoryEntry {
  id: string;
  fileName: string;
  docType: string;
  score: number;
  passed: boolean;
  results: CheckReport["results"];
  createdAt: Date | null;
}

function formatDate(d: Date | null) {
  if (!d) return "Không rõ thời gian";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scoreBadgeClass(passed: boolean) {
  return passed
    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
    : "bg-red-500/10 text-red-600 dark:text-red-400";
}

export default function HistoryPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  function mapDoc(d: QueryDocumentSnapshot): HistoryEntry {
    const data = d.data();
    const createdAt = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : null;
    return {
      id: d.id,
      fileName: data.fileName ?? "Không rõ tên file",
      docType: data.docType ?? "cong_van",
      score: data.score ?? 0,
      passed: Boolean(data.passed),
      results: data.results ?? [],
      createdAt,
    };
  }

  async function loadMore(uid: string) {
    if (!lastDoc) return;
    setLoadingMore(true);
    try {
      const q = query(
        collection(getFirestoreDb(), "checks"),
        where("userId", "==", uid),
        orderBy("createdAt", "desc"),
        startAfter(lastDoc),
        limit(PAGE_SIZE)
      );
      const snap = await getDocs(q);
      setEntries((prev) => [...prev, ...snap.docs.map(mapDoc)]);
      setLastDoc(snap.docs.at(-1) ?? null);
      setHasMore(snap.docs.length === PAGE_SIZE);
    } catch {
      setError("Không thể tải thêm lịch sử kiểm tra.");
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const uid = user.uid;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const q = query(
          collection(getFirestoreDb(), "checks"),
          where("userId", "==", uid),
          orderBy("createdAt", "desc"),
          limit(PAGE_SIZE)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        setEntries(snap.docs.map(mapDoc));
        setLastDoc(snap.docs.at(-1) ?? null);
        setHasMore(snap.docs.length === PAGE_SIZE);
      } catch {
        if (!cancelled) setError("Không thể tải lịch sử kiểm tra. Vui lòng thử lại sau.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <main className="flex-1 w-full max-w-2xl mx-auto px-6 py-10 flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Lịch sử kiểm tra</h1>
        <p className="text-sm text-black/50 dark:text-white/50 mt-1">
          Các lần kiểm tra thể thức văn bản gần đây của bạn.
        </p>
      </div>

      {!authReady ? (
        <div className="h-24" />
      ) : !user ? (
        <div className="rounded-2xl border border-dashed border-black/15 dark:border-white/15 bg-[var(--card)]/50 p-10 text-center flex flex-col items-center gap-3">
          <LogIn className="w-6 h-6 text-[var(--accent)]" strokeWidth={2} />
          <p className="font-medium">Bạn cần đăng nhập để xem lịch sử kiểm tra</p>
          <p className="text-sm text-black/50 dark:text-white/50">
            Đăng nhập với Google ở thanh trên cùng, sau đó quay lại trang này.
          </p>
        </div>
      ) : loading ? (
        <p className="text-center text-sm text-black/50 dark:text-white/50 py-10">Đang tải lịch sử...</p>
      ) : error ? (
        <p className="text-center text-sm text-red-500 py-10">{error}</p>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/15 dark:border-white/15 bg-[var(--card)]/50 p-10 text-center">
          <p className="font-medium">Chưa có lần kiểm tra nào</p>
          <p className="text-sm text-black/50 dark:text-white/50 mt-1">
            Lên trang chủ để kiểm tra văn bản đầu tiên của bạn.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => {
            const expanded = expandedId === entry.id;
            return (
              <li
                key={entry.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : entry.id)}
                  className="w-full flex items-center gap-3 p-4 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                >
                  <FileText className="w-4 h-4 shrink-0 text-black/40 dark:text-white/40" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{entry.fileName}</p>
                    <p className="text-xs text-black/45 dark:text-white/40 inline-flex items-center gap-1 mt-0.5">
                      <Clock3 className="w-3 h-3" />
                      {formatDate(entry.createdAt)} · {docTypeLabel(entry.docType)}
                    </p>
                  </div>
                  <span className={`shrink-0 text-xs font-semibold rounded-full px-2.5 py-1 ${scoreBadgeClass(entry.passed)}`}>
                    {entry.score} điểm
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-black/40 dark:text-white/40 transition-transform ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
                {expanded && (
                  <div className="border-t border-[var(--border)] p-4">
                    <ReportCard
                      fileName={entry.fileName}
                      docTypeLabel={docTypeLabel(entry.docType)}
                      report={{
                        docType: entry.docType as CheckReport["docType"],
                        score: entry.score,
                        passed: entry.passed,
                        results: entry.results,
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {user && hasMore && entries.length > 0 && (
        <button
          type="button"
          onClick={() => void loadMore(user.uid)}
          disabled={loadingMore}
          className="self-center text-sm font-medium text-[var(--accent)] bg-[var(--accent-soft)] rounded-full px-4 py-2 transition-all hover:-translate-y-0.5 disabled:opacity-50"
        >
          {loadingMore ? "Đang tải..." : "Xem thêm"}
        </button>
      )}
    </main>
  );
}
