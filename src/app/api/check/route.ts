import { NextResponse } from "next/server";
import { parseDocx, type ParsedDocx } from "@/lib/docx/parseDocx";
import { checkCongVan } from "@/lib/checkers/congvan";
import { checkQuyetDinh } from "@/lib/checkers/quyetdinh";
import { checkNghiQuyet } from "@/lib/checkers/nghiquyet";
import { checkChiThi } from "@/lib/checkers/chithi";
import { checkBaoCao } from "@/lib/checkers/baocao";
import { checkToTrinh } from "@/lib/checkers/totrinh";
import { checkThongBao } from "@/lib/checkers/thongbao";
import { checkCongDien } from "@/lib/checkers/congdien";
import { checkGiayMoi } from "@/lib/checkers/giaymoi";
import { checkGiayGioiThieu } from "@/lib/checkers/giaygioithieu";
import type { CheckReport, DocType, PreviousCheckSummary } from "@/lib/checkers/types";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";

const CHECKERS: Record<DocType, (doc: ParsedDocx) => CheckReport> = {
  cong_van: checkCongVan,
  quyet_dinh: checkQuyetDinh,
  nghi_quyet: checkNghiQuyet,
  chi_thi: checkChiThi,
  bao_cao: checkBaoCao,
  to_trinh: checkToTrinh,
  thong_bao: checkThongBao,
  cong_dien: checkCongDien,
  giay_moi: checkGiayMoi,
  giay_gioi_thieu: checkGiayGioiThieu,
};

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Thiếu file để kiểm tra." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "File rỗng hoặc vượt quá 10MB." },
      { status: 400 }
    );
  }

  const isDocx =
    file.type === DOCX_MIME || file.name.toLowerCase().endsWith(".docx");
  if (!isDocx) {
    return NextResponse.json(
      { error: "Chỉ hỗ trợ file .docx (Word)." },
      { status: 400 }
    );
  }

  const docTypeField = formData.get("docType");
  const docType: DocType = typeof docTypeField === "string" && docTypeField in CHECKERS ? (docTypeField as DocType) : "cong_van";

  let report;
  let paragraphs: string[];
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseDocx(buffer);
    report = CHECKERS[docType](parsed);
    paragraphs = parsed.paragraphs.map((p) => p.text);
  } catch (err) {
    console.error("Lỗi khi phân tích file docx:", err);
    return NextResponse.json(
      { error: "Không thể đọc file .docx. Vui lòng kiểm tra lại file." },
      { status: 422 }
    );
  }

  const authHeader = request.headers.get("authorization");
  const idToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  let previousCheck: PreviousCheckSummary | null = null;

  if (idToken) {
    try {
      const decoded = await getAdminAuth().verifyIdToken(idToken);
      const db = getAdminDb();

      // Tra lần kiểm tra gần nhất CÙNG TÊN FILE của người dùng này (trước khi ghi bản ghi mới),
      // để FE hiện banner đối chiếu điểm/lỗi đã sửa so với lần trước.
      try {
        const prevSnap = await db
          .collection("checks")
          .where("userId", "==", decoded.uid)
          .where("fileName", "==", file.name)
          .orderBy("createdAt", "desc")
          .limit(1)
          .get();
        if (!prevSnap.empty) {
          const d = prevSnap.docs[0].data();
          previousCheck = {
            score: typeof d.score === "number" ? d.score : 0,
            passed: Boolean(d.passed),
            results: Array.isArray(d.results) ? d.results : [],
            createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : null,
          };
        }
      } catch (err) {
        console.error("Không thể tra lịch sử để đối chiếu:", err);
      }

      await db
        .collection("checks")
        .add({
          userId: decoded.uid,
          userEmail: decoded.email ?? null,
          fileName: file.name,
          docType: report.docType,
          score: report.score,
          passed: report.passed,
          results: report.results,
          createdAt: new Date(),
        });
    } catch (err) {
      console.error("Không thể lưu lịch sử kiểm tra:", err);
    }
  }

  return NextResponse.json({ fileName: file.name, report, paragraphs, previousCheck });
}
