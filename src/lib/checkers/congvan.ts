import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, scoreAndPass, normalize, stripDiacritics, findParagraphIndex } from "./common";

export function checkCongVan(doc: ParsedDocx): CheckReport {
  const { paragraphs } = doc;

  // Trích yếu nội dung ("V/v ..." hoặc "Về việc ...") của Công văn có cỡ chữ NHỎ HƠN nội
  // dung chính (12-13pt theo Phụ lục I) - phải loại khỏi phép kiểm tra cỡ chữ 13-14pt chung.
  // Trích yếu dài thường xuống dòng thành nhiều đoạn - gom tiếp các đoạn liền sau cho đến khi
  // gặp đoạn trống hoặc dòng "Kính gửi", nếu không các đoạn còn lại sẽ bị tính nhầm là "nội
  // dung chính" và báo sai cỡ chữ.
  const trichYeuIdx = findParagraphIndex(paragraphs, (t) => {
    const s = stripDiacritics(t).toLowerCase();
    return /^v\/v\b/.test(s) || /^ve viec\b/.test(s);
  });
  const trichYeuBlockIndexes = new Set<number>();
  if (trichYeuIdx >= 0) {
    trichYeuBlockIndexes.add(trichYeuIdx);
    for (let i = trichYeuIdx + 1; i < paragraphs.length; i++) {
      const t = normalize(paragraphs[i].text);
      if (t.length === 0) break;
      if (stripDiacritics(t).toLowerCase().startsWith("kinh gui")) break;
      trichYeuBlockIndexes.add(i);
    }
  }

  const results = buildCommonRules(doc, trichYeuBlockIndexes);
  const { score, passed } = scoreAndPass(results);

  return { docType: "cong_van", score, passed, results };
}
