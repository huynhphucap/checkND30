import { CheckCircle2, ShieldCheck } from "lucide-react";
import UploadChecker from "@/components/UploadChecker";

const TRUST_ITEMS = [
  "Miễn phí, không cần cài đặt — chạy ngay trên trình duyệt",
  "Đối chiếu đúng theo Phụ lục I, Nghị định 30/2020/NĐ-CP",
  "Hỗ trợ Công văn và Quyết định, highlight lỗi ngay trên văn bản gốc",
];

const STEPS = [
  { title: "Tải file lên", desc: "Kéo thả hoặc chọn file .docx cần kiểm tra." },
  { title: "Hệ thống tự động phân tích", desc: "Font chữ, cỡ chữ, lề trang, quốc hiệu, số ký hiệu..." },
  { title: "Xem báo cáo chi tiết", desc: "Bấm vào từng tiêu chí để xem đúng đoạn lỗi trên văn bản gốc." },
  { title: "Sửa lỗi và hoàn tất", desc: "Kiểm tra lại, xuất PDF hoặc chia sẻ link kết quả." },
];

export default function Home() {
  return (
    <main className="flex-1 flex flex-col px-6 py-10 md:py-16">
      <header className="text-center flex flex-col items-center gap-3 mb-10 md:mb-14">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
          <ShieldCheck className="w-5 h-5" strokeWidth={2} />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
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

      <div className="w-full max-w-2xl mx-auto mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {TRUST_ITEMS.map((text) => (
          <div key={text} className="flex items-start gap-2.5 text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-500 mt-0.5" strokeWidth={2} />
            <span className="text-black/70 dark:text-white/70">{text}</span>
          </div>
        ))}
      </div>

      <div className="w-full max-w-2xl mx-auto mt-16 md:mt-20 rounded-2xl bg-[var(--accent-soft)] border-l-4 border-[var(--accent)] p-6 md:p-8">
        <h2 className="text-xl font-bold tracking-tight mb-5">Cách hoạt động</h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex items-start gap-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--accent)] text-white text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <div>
                <p className="font-medium">{step.title}</p>
                <p className="text-sm text-black/60 dark:text-white/60 mt-0.5">{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <footer className="mt-16 md:mt-24 text-center text-xs text-black/35 dark:text-white/30">
        Đối chiếu theo Phụ lục I, Nghị định 30/2020/NĐ-CP về công tác văn thư.
      </footer>
    </main>
  );
}
