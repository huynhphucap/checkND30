import type { DocType } from "./types";

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  cong_van: "Công văn",
  quyet_dinh: "Quyết định",
};

export const DOC_TYPE_OPTIONS: Array<{ value: DocType; label: string }> = [
  { value: "cong_van", label: "Công văn" },
  { value: "quyet_dinh", label: "Quyết định" },
];

/** Dữ liệu cũ đọc từ Firestore có thể mang docType dạng string bất kỳ, không chỉ DocType. */
export function docTypeLabel(docType: string): string {
  return (DOC_TYPE_LABELS as Record<string, string>)[docType] ?? docType;
}
