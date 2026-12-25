import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport, RuleResult } from "./types";
import { REF_PHU_LUC_I, buildCommonRules, buildTenLoaiVanBanRule, scoreAndPass, normalize, stripDiacritics, findParagraphIndex } from "./common";

export function checkNghiQuyet(doc: ParsedDocx): CheckReport {
  const { paragraphs } = doc;
  const results: RuleResult[] = buildCommonRules(doc);

  results.push(buildTenLoaiVanBanRule(doc, "nghi quyet", "NGHỊ QUYẾT"));

  // Cấu trúc "Điều 1, Điều 2..." - Nghị quyết (cá biệt) quy định trực tiếp, trình bày theo các
  // điều đánh số giống Quyết định (cá biệt).
  const dieu1Idx = findParagraphIndex(paragraphs, (t) => /^dieu 1\b/.test(stripDiacritics(t).toLowerCase()));
  results.push({
    id: "dieu_khoan",
    label: 'Cấu trúc "Điều 1, Điều 2..."',
    status: dieu1Idx >= 0 ? "pass" : "fail",
    message:
      dieu1Idx >= 0
        ? `Đạt: có cấu trúc điều khoản bắt đầu từ "${normalize(paragraphs[dieu1Idx].text).slice(0, 60)}".`
        : 'Không đạt: không tìm thấy "Điều 1." - nội dung Nghị quyết (cá biệt) phải trình bày theo các điều đánh số.',
    suggestion:
      dieu1Idx >= 0
        ? undefined
        : 'Trình bày nội dung nghị quyết thành các điều đánh số "Điều 1.", "Điều 2."... (điều cuối thường quy định hiệu lực và trách nhiệm thi hành).',
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: dieu1Idx >= 0 ? [dieu1Idx] : undefined,
  });

  const { score, passed } = scoreAndPass(results);
  return { docType: "nghi_quyet", score, passed, results };
}
