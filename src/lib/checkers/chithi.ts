import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, buildTenLoaiVanBanRule, scoreAndPass } from "./common";

export function checkChiThi(doc: ParsedDocx): CheckReport {
  const results = buildCommonRules(doc);
  results.push(buildTenLoaiVanBanRule(doc, "chi thi", "CHỈ THỊ"));
  const { score, passed } = scoreAndPass(results);
  return { docType: "chi_thi", score, passed, results };
}
