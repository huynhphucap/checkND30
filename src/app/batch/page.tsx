import { Layers } from "lucide-react";
import BatchChecker from "@/components/BatchChecker";

export default function BatchPage() {
  return (
    <main className="flex-1 flex flex-col px-6 py-10 md:py-16">
      <header className="text-center flex flex-col items-center gap-3 mb-10 md:mb-14">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
          <Layers className="w-5 h-5" strokeWidth={2} />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Kiểm tra hàng loạt</h1>
          <p className="text-black/60 dark:text-white/60 max-w-xl mx-auto text-[15px] leading-relaxed">
            Chọn nhiều file Công văn (.docx) cùng lúc — hệ thống kiểm tra song song và
            tổng hợp kết quả cho từng file.
          </p>
        </div>
      </header>

      <BatchChecker />

      <footer className="mt-16 md:mt-24 text-center text-xs text-black/35 dark:text-white/30">
        Đối chiếu theo Phụ lục I, Nghị định 30/2020/NĐ-CP về công tác văn thư.
      </footer>
    </main>
  );
}
