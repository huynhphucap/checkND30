export type RuleStatus = "pass" | "fail" | "warning";

export interface RuleResult {
  id: string;
  label: string;
  status: RuleStatus;
  message: string;
  /** Hướng dẫn cách sửa cụ thể, chỉ có khi status là "fail" hoặc "warning". */
  suggestion?: string;
  reference: string;
}

export interface CheckReport {
  docType: "cong_van";
  score: number;
  passed: boolean;
  results: RuleResult[];
}
