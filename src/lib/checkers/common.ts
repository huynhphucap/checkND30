import type { ParsedDocx, DocxParagraph, DocxRun } from "@/lib/docx/parseDocx";
import type { RuleResult } from "./types";

export const REF_PHU_LUC_I = "Nghị định 30/2020/NĐ-CP, Phụ lục I";
export const REF_LUU_TRU = "Nghị định 30/2020/NĐ-CP, Phụ lục I; Luật Lưu trữ số 33/2024/QH15, Điều 17";

const MM_TOLERANCE = 1.5;

export function inRange(value: number | undefined, min: number, max: number, tolerance = 0): boolean {
  if (value === undefined) return false;
  return value >= min - tolerance && value <= max + tolerance;
}

export function normalize(text: string): string {
  // Chuẩn hoá về NFC: Word đôi khi lưu chữ Việt ở dạng tổ hợp (NFD, ví dụ "a" + dấu huyền
  // riêng) - nhìn giống hệt "à" (NFC) nhưng khác chuỗi ký tự, khiến regex không khớp.
  return text.normalize("NFC").replace(/\s+/g, " ").trim();
}

export function stripDiacritics(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d");
}

export function paragraphFontFamilies(p: DocxParagraph): string[] {
  return Array.from(
    new Set(p.runs.filter((r) => normalize(r.text).length > 0).map((r) => r.fontFamily).filter(Boolean))
  ) as string[];
}

export function runsAreBold(runs: DocxRun[]): boolean {
  const nonEmpty = runs.filter((r) => normalize(r.text).length > 0);
  if (nonEmpty.length === 0) return false;
  return nonEmpty.every((r) => r.bold);
}

export function runsAreItalic(runs: DocxRun[]): boolean {
  const nonEmpty = runs.filter((r) => normalize(r.text).length > 0);
  if (nonEmpty.length === 0) return false;
  return nonEmpty.every((r) => r.italic);
}

// Quốc hiệu/tiêu ngữ và dòng "Số, ký hiệu .../ địa danh, ngày tháng" thường nằm CHUNG 1
// đoạn văn với trường bên cạnh (2 cột canh bằng w:tab hoặc chỉ bằng khoảng trắng tay, không
// phải bảng) - VD "UBND TỈNH ABC" và "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM" cùng 1 <w:p>. Nếu
// áp định dạng (đậm/nghiêng/canh lề) cho TOÀN BỘ đoạn, các run của trường bên cạnh (vốn khác
// định dạng) sẽ làm sai lệch kết quả. Hàm này tìm cửa sổ run NGẮN NHẤT mà nội dung gộp lại
// khớp đúng nội dung cần tìm, để chỉ áp định dạng lên đúng các run thuộc về trường đó.
export function findMinimalRunWindow(
  runs: DocxRun[],
  matches: (concatText: string) => boolean
): { runs: DocxRun[]; start: number; end: number } | undefined {
  let best: { start: number; end: number } | undefined;
  for (let start = 0; start < runs.length; start++) {
    let concat = "";
    for (let end = start; end < runs.length; end++) {
      concat += runs[end].text;
      if (matches(normalize(concat))) {
        if (!best || end - start < best.end - best.start) best = { start, end };
        break;
      }
    }
  }
  return best ? { runs: runs.slice(best.start, best.end + 1), start: best.start, end: best.end } : undefined;
}

// Đoạn văn chỉ chứa đúng 1 trường (không ghép chung với trường khác) khi mọi run nằm NGOÀI
// cửa sổ đều rỗng - lúc đó mới có thể tin cậy canh lề của CẢ đoạn văn (w:jc) là canh lề của
// trường cần kiểm tra; nếu không, canh lề cột được dàn bằng tab/khoảng trắng tay, không thể
// suy ra từ w:jc của đoạn.
export function isWindowStandalone(allRuns: DocxRun[], window: { start: number; end: number }): boolean {
  return allRuns.every((r, i) => (i >= window.start && i <= window.end) || normalize(r.text).length === 0);
}

export function findParagraphIndex(
  paragraphs: DocxParagraph[],
  predicate: (text: string, p: DocxParagraph) => boolean
): number {
  return paragraphs.findIndex((p) => predicate(normalize(p.text), p));
}

export interface NoiNhanInfo {
  noiNhanIdx: number;
  noiNhanBlockIndexes: Set<number>;
  noiNhanListLines: DocxParagraph[];
  /** Chỉ số đoạn văn gốc, cùng thứ tự với noiNhanListLines. */
  noiNhanListIndexes: number[];
}

export function findNoiNhanInfo(paragraphs: DocxParagraph[]): NoiNhanInfo {
  const noiNhanIdx = findParagraphIndex(paragraphs, (t) => /n[ơo]i nh[ậa]n\s*:/i.test(t));
  const noiNhanBlockIndexes = new Set<number>();
  if (noiNhanIdx >= 0) {
    noiNhanBlockIndexes.add(noiNhanIdx);
    for (let i = noiNhanIdx + 1; i < paragraphs.length; i++) {
      const t = normalize(paragraphs[i].text);
      if (t.length === 0) continue;
      if (t.startsWith("-")) {
        noiNhanBlockIndexes.add(i);
        continue;
      }
      break;
    }
  }
  const noiNhanListIndexes = Array.from(noiNhanBlockIndexes)
    .filter((i) => i !== noiNhanIdx)
    .sort((a, b) => a - b);
  const noiNhanListLines = noiNhanListIndexes.map((i) => paragraphs[i]);
  return { noiNhanIdx, noiNhanBlockIndexes, noiNhanListLines, noiNhanListIndexes };
}

/**
 * Các tiêu chí thể thức dùng chung cho mọi loại văn bản hành chính theo Phụ lục I, Nghị định
 * 30/2020/NĐ-CP (khổ giấy, lề, phông chữ, cỡ chữ nội dung, quốc hiệu, tiêu ngữ, số ký hiệu,
 * địa danh/ngày tháng, nơi nhận). `extraBodyFontExclusions` cho phép từng loại văn bản loại
 * thêm những đoạn có cỡ chữ quy định khác nội dung chính (VD trích yếu Công văn) ra khỏi
 * phép kiểm tra cỡ chữ 13-14pt chung.
 */
export function buildCommonRules(doc: ParsedDocx, extraBodyFontExclusions: Set<number> = new Set()): RuleResult[] {
  const results: RuleResult[] = [];
  const { paragraphs, margins, pageWidthMm, pageHeightMm } = doc;
  const { noiNhanIdx, noiNhanBlockIndexes, noiNhanListLines, noiNhanListIndexes } = findNoiNhanInfo(paragraphs);

  // 1. Khổ giấy A4
  const isA4 = inRange(pageWidthMm, 210, 210, 3) && inRange(pageHeightMm, 297, 297, 3);
  results.push({
    id: "page_size",
    label: "Khổ giấy A4 (210mm x 297mm)",
    status: pageWidthMm && pageHeightMm ? (isA4 ? "pass" : "fail") : "warning",
    message:
      pageWidthMm && pageHeightMm
        ? isA4
          ? `Đạt: khổ giấy ${pageWidthMm.toFixed(0)}mm x ${pageHeightMm.toFixed(0)}mm.`
          : `Không đạt: khổ giấy hiện tại ${pageWidthMm.toFixed(0)}mm x ${pageHeightMm.toFixed(0)}mm, yêu cầu A4 (210mm x 297mm).`
        : "Không xác định được khổ giấy trong file.",
    suggestion:
      pageWidthMm && pageHeightMm
        ? isA4
          ? undefined
          : 'Vào Layout → Size → chọn "A4", hoặc bấm "More Paper Sizes..." và đặt đúng 210mm x 297mm.'
        : "Mở file bằng Word, vào Layout → Size để kiểm tra lại thủ công.",
    reference: REF_PHU_LUC_I,
  });

  // 2. Lề trang: trên/dưới 20-25mm, trái 30-35mm, phải 15-20mm
  const marginChecks: Array<{ key: keyof typeof margins; label: string; min: number; max: number }> = [
    { key: "topMm", label: "lề trên", min: 20, max: 25 },
    { key: "bottomMm", label: "lề dưới", min: 20, max: 25 },
    { key: "leftMm", label: "lề trái", min: 30, max: 35 },
    { key: "rightMm", label: "lề phải", min: 15, max: 20 },
  ];
  const marginProblems = marginChecks.filter(
    (m) => !inRange(margins[m.key], m.min, m.max, MM_TOLERANCE)
  );
  results.push({
    id: "margins",
    label: "Định lề trang (trên/dưới 20-25mm, trái 30-35mm, phải 15-20mm)",
    status: marginProblems.length === 0 ? "pass" : "fail",
    message:
      marginProblems.length === 0
        ? "Đạt: các lề trang nằm trong khoảng quy định."
        : `Không đạt: ${marginProblems
            .map((m) => {
              const val = margins[m.key];
              return `${m.label} = ${val !== undefined ? val.toFixed(1) + "mm" : "không xác định"} (yêu cầu ${m.min}-${m.max}mm)`;
            })
            .join("; ")}.`,
    suggestion:
      marginProblems.length === 0
        ? undefined
        : `Vào Layout → Margins → Custom Margins, chỉnh lại: ${marginProblems
            .map((m) => `${m.label} = ${m.min}-${m.max}mm`)
            .join(", ")}.`,
    reference: REF_PHU_LUC_I,
  });

  // 3. Font chữ Times New Roman toàn văn bản
  const nonTimesIndexes = paragraphs
    .map((p, i) => i)
    .filter((i) => {
      const fonts = paragraphFontFamilies(paragraphs[i]);
      return fonts.length > 0 && fonts.some((f) => !f.toLowerCase().includes("times new roman"));
    });
  const nonTimesParagraphs = nonTimesIndexes.map((i) => paragraphs[i]);
  const fontExample = nonTimesParagraphs[0];
  const fontExampleWrongFont = fontExample
    ? paragraphFontFamilies(fontExample).find((f) => !f.toLowerCase().includes("times new roman"))
    : undefined;
  results.push({
    id: "font_family",
    label: "Phông chữ Times New Roman",
    status: nonTimesParagraphs.length === 0 ? "pass" : "fail",
    message:
      nonTimesParagraphs.length === 0
        ? "Đạt: toàn bộ văn bản dùng phông Times New Roman."
        : `Không đạt: có ${nonTimesParagraphs.length} đoạn đang dùng phông "${fontExampleWrongFont ?? "khác"}" thay vì Times New Roman - VD đoạn "${normalize(
            fontExample.text
          ).slice(0, 50)}".`,
    suggestion:
      nonTimesParagraphs.length === 0
        ? undefined
        : 'Bôi đen toàn bộ văn bản (Ctrl+A), vào ô Font trên thanh công cụ và đổi thành "Times New Roman".',
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: nonTimesIndexes.length > 0 ? nonTimesIndexes : undefined,
  });

  // 4. Cỡ chữ nội dung 13-14pt (loại trừ các khối có cỡ chữ quy định riêng - nơi nhận, và
  // những đoạn do từng loại văn bản tự xác định qua extraBodyFontExclusions, VD trích yếu
  // "V/v..." của Công văn).
  const excludedFromBodyFontCheck = new Set<number>([...extraBodyFontExclusions, ...noiNhanBlockIndexes]);
  const bodyIndexes = paragraphs
    .map((p, i) => i)
    .filter((i) => normalize(paragraphs[i].text).length > 15 && !excludedFromBodyFontCheck.has(i));
  const bodyParagraphs = bodyIndexes.map((i) => paragraphs[i]);
  const wrongSizeIndexes = bodyIndexes.filter((i) => {
    const sizes = paragraphs[i].runs.filter((r) => normalize(r.text).length > 0).map((r) => r.fontSizePt);
    return sizes.length > 0 && sizes.some((s) => s !== undefined && !inRange(s, 13, 14, 0.5));
  });
  const wrongSizeParagraphs = wrongSizeIndexes.map((i) => paragraphs[i]);
  const fontSizeExample = wrongSizeParagraphs[0];
  const fontSizeExampleSizes = fontSizeExample
    ? Array.from(
        new Set(
          fontSizeExample.runs
            .filter((r) => normalize(r.text).length > 0 && r.fontSizePt !== undefined)
            .map((r) => `${r.fontSizePt}pt`)
        )
      ).join(", ")
    : "";
  results.push({
    id: "font_size",
    label: "Cỡ chữ nội dung 13-14pt",
    status:
      bodyParagraphs.length === 0
        ? "warning"
        : wrongSizeParagraphs.length === 0
          ? "pass"
          : "warning",
    message:
      bodyParagraphs.length === 0
        ? "Không xác định được đoạn nội dung để kiểm tra cỡ chữ."
        : wrongSizeParagraphs.length === 0
          ? "Đạt: cỡ chữ nội dung trong khoảng 13-14pt."
          : `Cần kiểm tra lại: có ${wrongSizeParagraphs.length} đoạn cỡ chữ ${fontSizeExampleSizes} (ngoài khoảng 13-14pt) - VD đoạn "${normalize(fontSizeExample.text).slice(0, 50)}".`,
    suggestion:
      bodyParagraphs.length === 0 || wrongSizeParagraphs.length === 0
        ? undefined
        : "Bôi đen các đoạn nội dung chính (không gồm trích yếu, Nơi nhận - vốn quy định cỡ chữ nhỏ hơn), đặt lại cỡ chữ 13-14pt.",
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: wrongSizeIndexes.length > 0 ? wrongSizeIndexes : undefined,
  });

  // 5. Quốc hiệu
  // Khối quốc hiệu/tiêu ngữ thường nằm trong bảng 2 cột đầu văn bản (cùng tên cơ quan ban
  // hành), đôi khi bảng đó còn bọc trong content control (Quick Parts). paragraphs đã giữ
  // đúng thứ tự thật và duyệt cả 2 trường hợp trên, nên tìm trên toàn bộ danh sách thay vì
  // giới hạn 10 đoạn đầu - tránh bỏ sót khi bảng letterhead có nhiều dòng/ô hơn dự kiến.
  const quocHieuMatch = (t: string) => stripDiacritics(t).toUpperCase().includes("CONG HOA XA HOI CHU NGHIA VIET NAM");
  const quocHieuIdx = findParagraphIndex(paragraphs, quocHieuMatch);
  const quocHieu = quocHieuIdx >= 0 ? paragraphs[quocHieuIdx] : undefined;
  const quocHieuWindow = quocHieu
    ? (findMinimalRunWindow(quocHieu.runs, quocHieuMatch) ?? { runs: quocHieu.runs, start: 0, end: quocHieu.runs.length - 1 })
    : undefined;
  const quocHieuIssues: string[] = [];
  if (quocHieu && quocHieuWindow) {
    const windowText = quocHieuWindow.runs.map((r) => r.text).join("");
    const standalone = isWindowStandalone(quocHieu.runs, quocHieuWindow);
    if (standalone && quocHieu.alignment !== "center") quocHieuIssues.push("chưa canh giữa");
    if (!runsAreBold(quocHieuWindow.runs)) quocHieuIssues.push("chưa in đậm");
    if (normalize(windowText) !== normalize(windowText).toUpperCase()) quocHieuIssues.push("chưa in hoa toàn bộ");
  }
  const quocHieuOk = !!quocHieu && quocHieuIssues.length === 0;
  const quocHieuText = quocHieuWindow ? normalize(quocHieuWindow.runs.map((r) => r.text).join("")) : "";
  results.push({
    id: "quoc_hieu",
    label: 'Quốc hiệu "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"',
    status: !quocHieu ? "fail" : quocHieuOk ? "pass" : "warning",
    message: !quocHieu
      ? "Không tìm thấy dòng Quốc hiệu trong phần đầu văn bản."
      : quocHieuOk
        ? `Đạt: Quốc hiệu in hoa, đậm, căn giữa ("${quocHieuText.slice(0, 60)}").`
        : `Tìm thấy dòng Quốc hiệu ("${quocHieuText.slice(0, 60)}") nhưng ${quocHieuIssues.join(", ")}.`,
    suggestion: !quocHieu
      ? 'Thêm dòng "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM" ở đầu văn bản (bên phải/trên khối tên cơ quan), in hoa, đậm, canh giữa.'
      : quocHieuOk
        ? undefined
        : `Bôi đen đúng dòng Quốc hiệu rồi: ${[
            quocHieuIssues.includes("chưa canh giữa") && "canh giữa (Ctrl+E)",
            quocHieuIssues.includes("chưa in đậm") && "bật in đậm (Ctrl+B)",
            quocHieuIssues.includes("chưa in hoa toàn bộ") && "gõ lại toàn bộ chữ hoa",
          ]
            .filter(Boolean)
            .join(", ")}.`,
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: quocHieuIdx >= 0 ? [quocHieuIdx] : undefined,
  });

  // 6. Tiêu ngữ
  const tieuNguMatch = (t: string) => {
    const s = stripDiacritics(t).toLowerCase();
    return s.includes("doc lap") && s.includes("tu do") && s.includes("hanh phuc");
  };
  const tieuNguIdx = findParagraphIndex(paragraphs, tieuNguMatch);
  const tieuNgu = tieuNguIdx >= 0 ? paragraphs[tieuNguIdx] : undefined;
  const tieuNguWindow = tieuNgu
    ? (findMinimalRunWindow(tieuNgu.runs, tieuNguMatch) ?? { runs: tieuNgu.runs, start: 0, end: tieuNgu.runs.length - 1 })
    : undefined;
  const tieuNguIssues: string[] = [];
  if (tieuNgu && tieuNguWindow) {
    const standalone = isWindowStandalone(tieuNgu.runs, tieuNguWindow);
    if (standalone && tieuNgu.alignment !== "center") tieuNguIssues.push("chưa canh giữa");
    if (!runsAreBold(tieuNguWindow.runs)) tieuNguIssues.push("chưa in đậm");
  }
  const tieuNguOk = !!tieuNgu && tieuNguIssues.length === 0;
  const tieuNguText = tieuNguWindow ? normalize(tieuNguWindow.runs.map((r) => r.text).join("")) : "";
  results.push({
    id: "tieu_ngu",
    label: 'Tiêu ngữ "Độc lập - Tự do - Hạnh phúc"',
    status: !tieuNgu ? "fail" : tieuNguOk ? "pass" : "warning",
    message: !tieuNgu
      ? "Không tìm thấy dòng Tiêu ngữ ngay dưới Quốc hiệu."
      : tieuNguOk
        ? `Đạt: Tiêu ngữ đậm, căn giữa, có gạch nối giữa các cụm từ ("${tieuNguText.slice(0, 60)}").`
        : `Tìm thấy Tiêu ngữ ("${tieuNguText.slice(0, 60)}") nhưng ${tieuNguIssues.join(", ")}.`,
    suggestion: !tieuNgu
      ? 'Thêm dòng "Độc lập - Tự do - Hạnh phúc" ngay dưới dòng Quốc hiệu, in đậm, canh giữa, có gạch nối "-" giữa 3 cụm từ.'
      : tieuNguOk
        ? undefined
        : `Bôi đen đúng dòng Tiêu ngữ rồi: ${[
            tieuNguIssues.includes("chưa canh giữa") && "canh giữa (Ctrl+E)",
            tieuNguIssues.includes("chưa in đậm") && "bật in đậm (Ctrl+B)",
          ]
            .filter(Boolean)
            .join(", ")}.`,
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: tieuNguIdx >= 0 ? [tieuNguIdx] : undefined,
  });

  // 7. Số, ký hiệu văn bản
  const soKyHieuIdx = findParagraphIndex(paragraphs, (t) => /s[ốo]\s*:/i.test(t) || /^s[ốo]\s*\d/i.test(t));
  results.push({
    id: "so_ky_hieu",
    label: "Số, ký hiệu văn bản",
    status: soKyHieuIdx >= 0 ? "pass" : "fail",
    message:
      soKyHieuIdx >= 0
        ? `Đạt: tìm thấy dòng số ký hiệu ("${normalize(paragraphs[soKyHieuIdx].text).slice(0, 60)}").`
        : 'Không đạt: không tìm thấy dòng "Số: .../..." trong văn bản.',
    suggestion:
      soKyHieuIdx >= 0
        ? undefined
        : 'Thêm dòng "Số: .../[chữ viết tắt tên loại văn bản-tên cơ quan ban hành]" (VD "Số: 123/BC-ABC") ngay dưới khối tên cơ quan.',
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: soKyHieuIdx >= 0 ? [soKyHieuIdx] : undefined,
  });

  // 8. Địa danh, ngày tháng năm ban hành
  // Regex "lỏng": chỉ cần có đủ 3 từ khoá ngày/tháng/năm theo đúng thứ tự, số ở mỗi phần là
  // tuỳ chọn - để phân biệt được 3 trường hợp khác nhau: "không có dòng này" (fail nặng),
  // "thiếu tháng/năm" (fail - thực sự chưa điền) và "chỉ thiếu số ngày" (không tính lỗi -
  // nhiều văn bản cố tình để trống số ngày, chờ phần mềm ký số tự điền ngày ký vào đó).
  const diaDanhLooseRegex = /ngày\s*(\d{1,2})?\s*tháng\s*(\d{1,2})?\s*năm\s*(\d{4})?/i;
  const diaDanhIdx = findParagraphIndex(paragraphs, (t) => diaDanhLooseRegex.test(t));
  const diaDanhParagraph = diaDanhIdx >= 0 ? paragraphs[diaDanhIdx] : undefined;
  const diaDanhMatch = diaDanhParagraph ? normalize(diaDanhParagraph.text).match(diaDanhLooseRegex) : null;
  const diaDanhWindow = diaDanhParagraph
    ? (findMinimalRunWindow(diaDanhParagraph.runs, (t) => diaDanhLooseRegex.test(t)) ?? {
        runs: diaDanhParagraph.runs,
        start: 0,
        end: diaDanhParagraph.runs.length - 1,
      })
    : undefined;

  const dayMissing = !!diaDanhMatch && !diaDanhMatch[1];
  const missingRequiredParts: string[] = [];
  if (diaDanhMatch) {
    if (!diaDanhMatch[2]) missingRequiredParts.push("số tháng");
    if (!diaDanhMatch[3]) missingRequiredParts.push("năm");
  }
  const diaDanhComplete = !!diaDanhParagraph && missingRequiredParts.length === 0;

  const diaDanhFormatIssues: string[] = [];
  if (diaDanhComplete && diaDanhParagraph && diaDanhWindow) {
    const standalone = isWindowStandalone(diaDanhParagraph.runs, diaDanhWindow);
    if (standalone && diaDanhParagraph.alignment !== "right") diaDanhFormatIssues.push("chưa canh phải");
    if (!runsAreItalic(diaDanhWindow.runs)) diaDanhFormatIssues.push("chưa in nghiêng");
  }

  // Đoạn chứa địa danh/ngày tháng thường ghép chung với "Số, ký hiệu" trên cùng 1 dòng (2 cột
  // canh bằng tab/khoảng trắng tay) - hiển thị đúng phần cửa sổ run khớp regex (diaDanhWindow)
  // thay vì cả đoạn, để không lẫn nội dung "Số: ..." không liên quan vào thông báo.
  const diaDanhDisplayText = diaDanhWindow
    ? normalize(diaDanhWindow.runs.map((r) => r.text).join(""))
    : diaDanhParagraph
      ? normalize(diaDanhParagraph.text)
      : "";

  function formatIssuesSuggestion(issues: string[]): string {
    return `Bôi đen dòng địa danh, ngày tháng rồi: ${[
      issues.includes("chưa canh phải") && "canh phải (Ctrl+R)",
      issues.includes("chưa in nghiêng") && "bật in nghiêng (Ctrl+I)",
    ]
      .filter(Boolean)
      .join(", ")}.`;
  }

  let diaDanhStatus: RuleResult["status"];
  let diaDanhMessage: string;
  let diaDanhSuggestion: string | undefined;
  if (!diaDanhParagraph) {
    diaDanhStatus = "fail";
    diaDanhMessage = 'Không đạt: không tìm thấy dòng địa danh, ngày tháng ở đầu văn bản (dạng "..., ngày ... tháng ... năm ...").';
    diaDanhSuggestion = 'Thêm dòng "[Địa danh], ngày ... tháng ... năm ..." dưới dòng Số, ký hiệu, canh phải, in nghiêng.';
  } else if (!diaDanhComplete) {
    diaDanhStatus = "fail";
    diaDanhMessage = `Không đạt: dòng "${diaDanhDisplayText.slice(0, 60)}" đang thiếu ${missingRequiredParts.join(", ")} - cần điền đầy đủ.`;
    diaDanhSuggestion = `Điền đầy đủ ${missingRequiredParts.join(", ")} vào đúng dòng này (giữ nguyên canh phải, in nghiêng).`;
  } else if (dayMissing) {
    diaDanhStatus = "warning";
    diaDanhMessage =
      `Dòng "${diaDanhDisplayText.slice(0, 60)}" đang để trống số ngày - hợp lý nếu văn bản chưa ký số (ngày ban hành sẽ được phần mềm ký số tự động điền). Cần kiểm tra lại sau khi ký số.` +
      (diaDanhFormatIssues.length > 0 ? ` Ngoài ra dòng này ${diaDanhFormatIssues.join(", ")}.` : "");
    diaDanhSuggestion =
      diaDanhFormatIssues.length > 0
        ? formatIssuesSuggestion(diaDanhFormatIssues)
        : "Không cần sửa nếu văn bản sẽ ký số (ngày sẽ tự điền); nếu phát hành thủ công, điền số ngày vào chỗ trống.";
  } else if (diaDanhFormatIssues.length > 0) {
    diaDanhStatus = "warning";
    diaDanhMessage = `Đã điền đủ ngày tháng năm ("${diaDanhDisplayText.slice(0, 60)}") nhưng dòng này ${diaDanhFormatIssues.join(", ")}.`;
    diaDanhSuggestion = formatIssuesSuggestion(diaDanhFormatIssues);
  } else {
    diaDanhStatus = "pass";
    diaDanhMessage = `Đạt: dòng địa danh, ngày tháng đầy đủ, nghiêng, canh phải ("${diaDanhDisplayText.slice(0, 60)}").`;
  }

  results.push({
    id: "dia_danh_ngay_thang",
    label: "Địa danh, ngày tháng năm ban hành",
    status: diaDanhStatus,
    message: diaDanhMessage,
    suggestion: diaDanhSuggestion,
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: diaDanhIdx >= 0 ? [diaDanhIdx] : undefined,
  });

  // 9. Nơi nhận (thường nằm trong bảng 2 cột cùng khối chữ ký)
  const noiNhanListPreview = noiNhanListLines
    .map((p) => normalize(p.text))
    .filter((t) => t.length > 0)
    .slice(0, 3)
    .join(" ");
  results.push({
    id: "noi_nhan",
    label: '"Nơi nhận" cuối văn bản',
    status: noiNhanIdx >= 0 ? "pass" : "fail",
    message:
      noiNhanIdx >= 0
        ? `Đạt: có mục Nơi nhận${noiNhanListPreview ? ` (${noiNhanListPreview}${noiNhanListLines.length > 3 ? "..." : ""})` : ""}.`
        : 'Không đạt: không tìm thấy mục "Nơi nhận:" ở cuối văn bản.',
    suggestion:
      noiNhanIdx >= 0
        ? undefined
        : 'Thêm mục "Nơi nhận:" ở cuối văn bản (dưới chữ ký), liệt kê các nơi nhận bằng gạch đầu dòng "-".',
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: noiNhanIdx >= 0 ? Array.from(noiNhanBlockIndexes).sort((a, b) => a - b) : undefined,
  });

  // 10. Dòng "Lưu: VT" trong Nơi nhận - bản gốc phải được lưu tại văn thư để nộp vào lưu trữ
  // hiện hành theo đúng thời hạn, thủ tục (Luật Lưu trữ 2024, Điều 17), không chỉ đơn thuần
  // gửi đi các nơi nhận khác.
  const luuVtListIdx = noiNhanListLines.findIndex((p) => {
    const s = stripDiacritics(normalize(p.text)).toLowerCase();
    return /^-?\s*luu\s*:?\s*vt\b/.test(s);
  });
  const luuVtLine = luuVtListIdx >= 0 ? noiNhanListLines[luuVtListIdx] : undefined;
  const luuVtIdx = luuVtListIdx >= 0 ? noiNhanListIndexes[luuVtListIdx] : undefined;
  results.push({
    id: "noi_nhan_luu_vt",
    label: '"Nơi nhận" có dòng "Lưu: VT"',
    status: noiNhanIdx < 0 ? "fail" : luuVtLine ? "pass" : "warning",
    message:
      noiNhanIdx < 0
        ? 'Không đạt: chưa tìm thấy mục "Nơi nhận" nên không kiểm tra được dòng lưu văn thư.'
        : luuVtLine
          ? `Đạt: có dòng "Lưu: VT" ("${normalize(luuVtLine.text).slice(0, 60)}") - bản gốc được lưu tại văn thư để nộp vào lưu trữ hiện hành đúng quy định.`
          : 'Cần kiểm tra lại: không thấy dòng "Lưu: VT" trong Nơi nhận - cần giữ bản gốc tại văn thư để nộp lưu theo thời hạn quy định.',
    suggestion:
      noiNhanIdx < 0
        ? 'Thêm mục "Nơi nhận:" trước (xem tiêu chí phía trên), sau đó bổ sung dòng "Lưu: VT".'
        : luuVtLine
          ? undefined
          : 'Thêm dòng "- Lưu: VT, [đơn vị/người soạn thảo]." vào cuối danh sách Nơi nhận.',
    reference: REF_LUU_TRU,
    evidenceParagraphIndexes: luuVtIdx !== undefined ? [luuVtIdx] : noiNhanIdx >= 0 ? [noiNhanIdx] : undefined,
  });

  return results;
}

/**
 * Tên loại văn bản (NGHỊ QUYẾT, CHỈ THỊ, BÁO CÁO...) - Phụ lục I Mục II.5b quy định in hoa,
 * đậm, canh giữa, cỡ chữ 13-14 (giống nội dung chính, không cần loại khỏi check cỡ chữ như
 * trích yếu Công văn). Dùng chung cho mọi loại văn bản có tên loại (trừ Công văn - không in
 * tên loại mà chỉ có trích yếu "V/v...").
 */
export function buildTenLoaiVanBanRule(doc: ParsedDocx, tenLoaiStripped: string, tenLoaiDisplay: string): RuleResult {
  const { paragraphs } = doc;
  const match = (t: string) => new RegExp(`^${tenLoaiStripped}\\s*:?\\s*$`).test(stripDiacritics(t).toLowerCase());
  const idx = findParagraphIndex(paragraphs, match);
  const p = idx >= 0 ? paragraphs[idx] : undefined;
  const issues: string[] = [];
  if (p) {
    if (p.alignment !== "center") issues.push("chưa canh giữa");
    if (!runsAreBold(p.runs)) issues.push("chưa in đậm");
  }
  const ok = !!p && issues.length === 0;
  return {
    id: "tieu_de_loai_van_ban",
    label: `Tên loại văn bản "${tenLoaiDisplay}"`,
    status: !p ? "fail" : ok ? "pass" : "warning",
    message: !p
      ? `Không tìm thấy dòng "${tenLoaiDisplay}" làm tên loại văn bản.`
      : ok
        ? `Đạt: dòng "${tenLoaiDisplay}" in hoa, đậm, canh giữa.`
        : `Tìm thấy dòng "${tenLoaiDisplay}" nhưng ${issues.join(", ")}.`,
    suggestion: !p
      ? `Thêm dòng "${tenLoaiDisplay}" ngay dưới địa danh/ngày tháng, in hoa, đậm, cỡ chữ 13-14, canh giữa; trích yếu nội dung ngay bên dưới.`
      : ok
        ? undefined
        : `Bôi đen dòng "${tenLoaiDisplay}" rồi: ${[
            issues.includes("chưa canh giữa") && "canh giữa (Ctrl+E)",
            issues.includes("chưa in đậm") && "bật in đậm (Ctrl+B)",
          ]
            .filter(Boolean)
            .join(", ")}.`,
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: idx >= 0 ? [idx] : undefined,
  };
}

/**
 * "Kính gửi" chỉ bắt buộc với Tờ trình, Báo cáo (cơ quan cấp dưới gửi cơ quan cấp trên) và
 * Công văn (Phụ lục I, Mục II.9.b) - không phải Tờ trình/Báo cáo nào cũng gửi cấp trên (có
 * loại lưu hành nội bộ), nên thiếu dòng này chỉ ở mức cảnh báo, không tính fail.
 */
export function buildKinhGuiRule(doc: ParsedDocx): RuleResult {
  const { paragraphs } = doc;
  const kinhGuiIdx = findParagraphIndex(paragraphs, (t) => stripDiacritics(t).toLowerCase().includes("kinh gui"));
  if (kinhGuiIdx < 0) {
    return {
      id: "kinh_gui",
      label: '"Kính gửi" nơi nhận chính',
      status: "warning",
      message:
        'Không tìm thấy dòng "Kính gửi" ở đầu văn bản - chỉ bắt buộc khi văn bản gửi cơ quan, tổ chức cấp trên; bỏ qua nếu văn bản lưu hành nội bộ.',
      suggestion: 'Nếu văn bản gửi cấp trên, thêm dòng "Kính gửi: [tên cơ quan cấp trên]" ngay dưới trích yếu nội dung.',
      reference: REF_PHU_LUC_I,
    };
  }
  const { noiNhanListLines } = findNoiNhanInfo(paragraphs);
  const hasNhuTren = noiNhanListLines.some((p) => /nhu tren/.test(stripDiacritics(normalize(p.text)).toLowerCase()));
  return {
    id: "kinh_gui",
    label: '"Kính gửi" nơi nhận chính',
    status: hasNhuTren ? "pass" : "warning",
    message: hasNhuTren
      ? `Đạt: có dòng "Kính gửi" ("${normalize(paragraphs[kinhGuiIdx].text).slice(0, 60)}") và mục Nơi nhận có dòng "Như trên".`
      : `Tìm thấy dòng "Kính gửi" nhưng mục Nơi nhận chưa có dòng "Như trên" để tránh lặp lại danh sách nơi nhận.`,
    suggestion: hasNhuTren ? undefined : 'Thêm dòng "- Như trên;" vào đầu danh sách trong mục Nơi nhận.',
    reference: REF_PHU_LUC_I,
    evidenceParagraphIndexes: [kinhGuiIdx],
  };
}

export function scoreAndPass(results: RuleResult[]): { score: number; passed: boolean } {
  const score = Math.round((results.filter((r) => r.status === "pass").length / results.length) * 100);
  const passed = results.every((r) => r.status !== "fail");
  return { score, passed };
}
