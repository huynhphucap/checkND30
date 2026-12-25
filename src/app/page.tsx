import { ShieldCheck } from "lucide-react";
import UploadChecker from "@/components/UploadChecker";

export default function Home() {
  return (
    <main className="flex-1 flex flex-col px-6 py-10 md:py-16">
      <header className="text-center flex flex-col items-center gap-3 mb-10 md:mb-14">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
          <ShieldCheck className="w-5 h-5" strokeWidth={2} />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            Check thể thức văn bản
            <span className="block text-[var(--accent)]">theo Nghị định 30/2020/NĐ-CP</span>
          </h1>
          <p className="text-black/60 dark:text-white/60 max-w-xl mx-auto text-[15px] leading-relaxed">
            Upload file Công văn (.docx) — hệ thống tự động kiểm tra font chữ,
            cỡ chữ, lề trang, quốc hiệu, tiêu ngữ, số ký hiệu và các tiêu chí
            thể thức khác theo đúng quy định.
          </p>
        </div>
      </header>

      <UploadChecker />

      <footer className="mt-16 md:mt-24 text-center text-xs text-black/35 dark:text-white/30">
        Đối chiếu theo Phụ lục I, Nghị định 30/2020/NĐ-CP về công tác văn thư.
      </footer>
    </main>
  );
}
