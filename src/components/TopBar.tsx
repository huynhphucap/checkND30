import Link from "next/link";
import { Layers, ShieldCheck } from "lucide-react";
import AuthButton from "@/components/AuthButton";

export default function TopBar() {
  return (
    <header className="sticky top-0 z-40 bg-[var(--card)]/95 backdrop-blur-sm border-b border-[var(--border)]">
      <div className="max-w-4xl mx-auto w-full flex items-center justify-between gap-4 px-6 py-3">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <div className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
            <ShieldCheck className="w-4 h-4" strokeWidth={2} />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="font-semibold text-sm truncate">Check Nghị định 30</p>
            <p className="hidden sm:block text-xs text-black/45 dark:text-white/40 truncate">
              Kiểm tra thể thức văn bản hành chính
            </p>
          </div>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <Link
            href="/batch"
            title="Kiểm tra hàng loạt"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-black/60 dark:text-white/60 rounded-md px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--foreground)] transition-colors"
          >
            <Layers className="w-4 h-4" strokeWidth={2} />
            <span className="hidden sm:inline">Hàng loạt</span>
          </Link>
          <AuthButton />
        </div>
      </div>
    </header>
  );
}
