import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, buildTenLoaiVanBanRule, scoreAndPass } from "./common";

export function checkThongBao(doc: ParsedDocx): CheckReport {
  const results = buildCommonRules(doc);
  results.push(buildTenLoaiVanBanRule(doc, "thong bao", "THÔNG BÁO"));
  const { score, passed } = scoreAndPass(results);
  return { docType: "thong_bao", score, passed, results };
}
