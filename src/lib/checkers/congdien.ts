import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, buildTenLoaiVanBanRule, scoreAndPass } from "./common";

export function checkCongDien(doc: ParsedDocx): CheckReport {
  const results = buildCommonRules(doc);
  results.push(buildTenLoaiVanBanRule(doc, "cong dien", "CÔNG ĐIỆN"));
  const { score, passed } = scoreAndPass(results);
  return { docType: "cong_dien", score, passed, results };
}
