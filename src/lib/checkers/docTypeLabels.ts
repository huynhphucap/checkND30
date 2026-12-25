import type { DocType } from "./types";

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  cong_van: "Công văn",
  quyet_dinh: "Quyết định",
  nghi_quyet: "Nghị quyết",
  chi_thi: "Chỉ thị",
  bao_cao: "Báo cáo",
  to_trinh: "Tờ trình",
  thong_bao: "Thông báo",
  cong_dien: "Công điện",
  giay_moi: "Giấy mời",
  giay_gioi_thieu: "Giấy giới thiệu",
};

export const DOC_TYPE_OPTIONS: Array<{ value: DocType; label: string }> = [
  { value: "cong_van", label: "Công văn" },
  { value: "quyet_dinh", label: "Quyết định" },
  { value: "nghi_quyet", label: "Nghị quyết" },
  { value: "chi_thi", label: "Chỉ thị" },
  { value: "bao_cao", label: "Báo cáo" },
  { value: "to_trinh", label: "Tờ trình" },
  { value: "thong_bao", label: "Thông báo" },
  { value: "cong_dien", label: "Công điện" },
  { value: "giay_moi", label: "Giấy mời" },
  { value: "giay_gioi_thieu", label: "Giấy giới thiệu" },
];

/** Dữ liệu cũ đọc từ Firestore có thể mang docType dạng string bất kỳ, không chỉ DocType. */
export function docTypeLabel(docType: string): string {
  return (DOC_TYPE_LABELS as Record<string, string>)[docType] ?? docType;
}
