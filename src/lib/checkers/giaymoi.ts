import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, buildTenLoaiVanBanRule, scoreAndPass } from "./common";

export function checkGiayMoi(doc: ParsedDocx): CheckReport {
  const results = buildCommonRules(doc);
  results.push(buildTenLoaiVanBanRule(doc, "giay moi", "GIẤY MỜI"));
  const { score, passed } = scoreAndPass(results);
  return { docType: "giay_moi", score, passed, results };
}
