import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport, RuleResult } from "./types";
import {
  REF_PHU_LUC_I,
  buildCommonRules,
  scoreAndPass,
  normalize,
  stripDiacritics,
  runsAreBold,
  findParagraphIndex,
} from "./common";

export function checkQuyetDinh(doc: ParsedDocx): CheckReport {
  const { paragraphs } = doc;
  const results: RuleResult[] = buildCommonRules(doc);

  // Tên loại văn bản "QUYẾT ĐỊNH" - Phụ lục I quy định in hoa, đậm, canh giữa, cỡ chữ 13-14
  // (giống nội dung chính, không cần loại khỏi check cỡ chữ như trích yếu Công văn).
  const tieuDeMatch = (t: string) => /^quyet dinh\s*:?\s*$/.test(stripDiacritics(t).toLowerCase());
  const tieuDeIdx = findParagraphIndex(paragraphs, tieuDeMatch);
  const tieuDe = tieuDeIdx >= 0 ? paragraphs[tieuDeIdx] : undefined;
  const tieuDeIssues: string[] = [];
  if (tieuDe) {
    if (tieuDe.alignment !== "center") tieuDeIssues.push("chưa canh giữa");
    if (!runsAreBold(tieuDe.runs)) tieuDeIssues.push("chưa in đậm");
  }
  const tieuDeOk = !!tieuDe && tieuDeIssues.length === 0;
  results.push({
    id: "tieu_de_loai_van_ban",
    label: 'Tên loại văn bản "QUYẾT ĐỊNH"',
    status: !tieuDe ? "fail" : tieuDeOk ? "pass" : "warning",
    message: !tieuDe
      ? 'Không tìm thấy dòng "QUYẾT ĐỊNH" làm tên loại văn bản.'
      : tieuDeOk
        ? 'Đạt: dòng "QUYẾT ĐỊNH" in hoa, đậm, canh giữa.'
        : `Tìm thấy dòng "QUYẾT ĐỊNH" nhưng ${tieuDeIssues.join(", ")}.`,
    suggestion: !tieuDe
      ? 'Thêm dòng "QUYẾT ĐỊNH" ngay dưới địa danh/ngày tháng, in hoa, đậm, cỡ chữ 13-14, canh giữa; trích yếu nội dung quyết định ngay bên dưới.'
      : tieuDeOk
        ? undefined
        : `Bôi đen dòng "QUYẾT ĐỊNH" rồi: ${[
            tieuDeIssues.includes("chưa canh giữa") && "canh giữa (Ctrl+E)",
            tieuDeIssues.includes("chưa in đậm") && "bật in đậm (Ctrl+B)",
          ]
            .filter(Boolean)
            .join(", ")}.`,
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: tieuDeIdx >= 0 ? [tieuDeIdx] : undefined,
  });

  // Cấu trúc "Điều 1, Điều 2..." - đặc trưng bắt buộc của Quyết định (cá biệt), phân biệt với
  // các loại văn bản khác không có điều khoản đánh số.
  const dieu1Idx = findParagraphIndex(paragraphs, (t) => /^dieu 1\b/.test(stripDiacritics(t).toLowerCase()));
  results.push({
    id: "dieu_khoan",
    label: 'Cấu trúc "Điều 1, Điều 2..."',
    status: dieu1Idx >= 0 ? "pass" : "fail",
    message:
      dieu1Idx >= 0
        ? `Đạt: có cấu trúc điều khoản bắt đầu từ "${normalize(paragraphs[dieu1Idx].text).slice(0, 60)}".`
        : 'Không đạt: không tìm thấy "Điều 1." - nội dung Quyết định (cá biệt) phải trình bày theo các điều đánh số.',
    suggestion:
      dieu1Idx >= 0
        ? undefined
        : 'Trình bày nội dung quyết định thành các điều đánh số "Điều 1.", "Điều 2."... (điều cuối thường quy định hiệu lực và trách nhiệm thi hành).',
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: dieu1Idx >= 0 ? [dieu1Idx] : undefined,
  });

  const { score, passed } = scoreAndPass(results);
  return { docType: "quyet_dinh", score, passed, results };
}
