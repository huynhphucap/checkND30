import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, buildTenLoaiVanBanRule, buildKinhGuiRule, scoreAndPass } from "./common";

export function checkBaoCao(doc: ParsedDocx): CheckReport {
  const results = buildCommonRules(doc);
  results.push(buildTenLoaiVanBanRule(doc, "bao cao", "BÁO CÁO"));
  results.push(buildKinhGuiRule(doc));
  const { score, passed } = scoreAndPass(results);
  return { docType: "bao_cao", score, passed, results };
}
