export type RuleStatus = "pass" | "fail" | "warning";

export interface RuleResult {
  id: string;
  label: string;
  status: RuleStatus;
  message: string;
  /** Hướng dẫn cách sửa cụ thể, chỉ có khi status là "fail" hoặc "warning". */
  suggestion?: string;
  reference: string;
  /** Chỉ số (0-based) các đoạn văn liên quan, để highlight trên bản xem trước văn bản gốc. */
  evidenceParagraphIndexes?: number[];
}

export type DocType = "cong_van" | "quyet_dinh";

export interface CheckReport {
  docType: DocType;
  score: number;
  passed: boolean;
  results: RuleResult[];
}
