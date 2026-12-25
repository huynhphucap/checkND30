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

export type DocType =
  | "cong_van"
  | "quyet_dinh"
  | "nghi_quyet"
  | "chi_thi"
  | "bao_cao"
  | "to_trinh"
  | "thong_bao"
  | "cong_dien"
  | "giay_moi"
  | "giay_gioi_thieu";

export interface CheckReport {
  docType: DocType;
  score: number;
  passed: boolean;
  results: RuleResult[];
}

/** Tóm tắt lần kiểm tra gần nhất cùng tên file, để FE đối chiếu với kết quả vừa kiểm tra. */
export interface PreviousCheckSummary {
  score: number;
  passed: boolean;
  results: RuleResult[];
  createdAt: string | null;
}
