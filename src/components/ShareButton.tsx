"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Link2, Loader2 } from "lucide-react";
import type { CheckReport } from "@/lib/checkers/types";
import { getFirebaseAuth } from "@/lib/firebase/client";

export default function ShareButton({ fileName, report }: { fileName: string; report: CheckReport }) {
  const [busy, setBusy] = useState(false);

  async function handleShare() {
    const currentUser = getFirebaseAuth().currentUser;
    if (!currentUser) {
      toast.error("Cần đăng nhập để tạo link chia sẻ", {
        description: "Đăng nhập với Google ở thanh trên cùng rồi thử lại.",
      });
      return;
    }

    setBusy(true);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ fileName, report }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Không thể tạo link chia sẻ.");
        return;
      }
      const url = `${window.location.origin}/share/${data.id}`;
      await navigator.clipboard.writeText(url);
      toast.success("Đã copy link chia sẻ", {
        description: "Link có hiệu lực trong 90 ngày.",
      });
    } catch {
      toast.error("Không thể kết nối tới máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={busy}
      title="Tạo link chia sẻ báo cáo (chỉ xem)"
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-black/60 dark:text-white/60 bg-black/5 dark:bg-white/10 ring-1 ring-[var(--border)] rounded-full px-3 py-1.5 transition-all hover:ring-[var(--accent)]/40 hover:-translate-y-0.5 disabled:opacity-50"
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" strokeWidth={2} />}
      Chia sẻ
    </button>
  );
}
