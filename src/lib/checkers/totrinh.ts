import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, buildTenLoaiVanBanRule, buildKinhGuiRule, scoreAndPass } from "./common";

export function checkToTrinh(doc: ParsedDocx): CheckReport {
  const results = buildCommonRules(doc);
  results.push(buildTenLoaiVanBanRule(doc, "to trinh", "TỜ TRÌNH"));
  results.push(buildKinhGuiRule(doc));
  const { score, passed } = scoreAndPass(results);
  return { docType: "to_trinh", score, passed, results };
}
