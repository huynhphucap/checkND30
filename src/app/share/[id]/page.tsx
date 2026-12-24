import { FileText } from "lucide-react";
import { getAdminDb } from "@/lib/firebase/admin";
import ReportCard from "@/components/ReportCard";
import type { CheckReport } from "@/lib/checkers/types";
import { docTypeLabel } from "@/lib/checkers/docTypeLabels";

function NoticePage({ message }: { message: string }) {
  return (
    <main className="flex-1 w-full max-w-2xl mx-auto px-6 py-16 flex flex-col items-center gap-3 text-center">
      <FileText className="w-8 h-8 text-black/30 dark:text-white/30" />
      <p className="font-medium">{message}</p>
      <p className="text-sm text-black/50 dark:text-white/50">
        Hãy nhờ người gửi tạo lại link chia sẻ mới.
      </p>
    </main>
  );
}

type FetchResult =
  | { status: "not_found" }
  | { status: "expired" }
  | { status: "error" }
  | { status: "ok"; data: FirebaseFirestore.DocumentData };

async function fetchSharedReport(id: string): Promise<FetchResult> {
  try {
    const snap = await getAdminDb().collection("shared_reports").doc(id).get();
    if (!snap.exists) return { status: "not_found" };

    const data = snap.data()!;
    const expiresAt: Date | undefined = data.expiresAt?.toDate?.();
    if (expiresAt && expiresAt.getTime() < Date.now()) {
      return { status: "expired" };
    }
    return { status: "ok", data };
  } catch (err) {
    console.error("Không thể tải báo cáo chia sẻ:", err);
    return { status: "error" };
  }
}

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await fetchSharedReport(id);

  if (result.status === "not_found") {
    return <NoticePage message="Không tìm thấy link chia sẻ này." />;
  }
  if (result.status === "expired") {
    return <NoticePage message="Link chia sẻ này đã hết hạn." />;
  }
  if (result.status === "error") {
    return <NoticePage message="Không thể tải báo cáo lúc này. Vui lòng thử lại sau." />;
  }

  const data = result.data;
  const report: CheckReport = {
    docType: data.docType ?? "cong_van",
    score: data.score ?? 0,
    passed: Boolean(data.passed),
    results: data.results ?? [],
  };

  return (
    <main className="flex-1 w-full max-w-2xl mx-auto px-6 py-10 flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Báo cáo kiểm tra thể thức văn bản</h1>
        <p className="text-sm text-black/50 dark:text-white/50 mt-1">
          Được chia sẻ từ Check Nghị định 30 — chỉ xem, không cần đăng nhập.
        </p>
      </div>
      <ReportCard
        fileName={data.fileName ?? "Văn bản"}
        docTypeLabel={docTypeLabel(data.docType)}
        report={report}
      />
    </main>
  );
}
