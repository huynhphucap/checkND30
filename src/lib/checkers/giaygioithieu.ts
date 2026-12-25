import type { ParsedDocx } from "@/lib/docx/parseDocx";
import type { CheckReport } from "./types";
import { buildCommonRules, buildTenLoaiVanBanRule, scoreAndPass } from "./common";

export function checkGiayGioiThieu(doc: ParsedDocx): CheckReport {
  const results = buildCommonRules(doc);
  results.push(buildTenLoaiVanBanRule(doc, "giay gioi thieu", "GIẤY GIỚI THIỆU"));
  const { score, passed } = scoreAndPass(results);
  return { docType: "giay_gioi_thieu", score, passed, results };
}
