import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import type { CheckReport } from "@/lib/checkers/types";

export const runtime = "nodejs";

// Link chia sẻ tự hết hạn sau 90 ngày để tránh phình database vô thời hạn.
const EXPIRES_AFTER_MS = 90 * 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  const idToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!idToken) {
    return NextResponse.json(
      { error: "Cần đăng nhập để tạo link chia sẻ." },
      { status: 401 }
    );
  }

  let uid: string;
  try {
    uid = (await getAdminAuth().verifyIdToken(idToken)).uid;
  } catch {
    return NextResponse.json({ error: "Phiên đăng nhập không hợp lệ." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const fileName = typeof body?.fileName === "string" ? body.fileName : null;
  const report = body?.report as CheckReport | undefined;
  if (!fileName || !report || !Array.isArray(report.results) || typeof report.score !== "number") {
    return NextResponse.json({ error: "Dữ liệu báo cáo không hợp lệ." }, { status: 400 });
  }

  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + EXPIRES_AFTER_MS);

  const docRef = await getAdminDb()
    .collection("shared_reports")
    .add({
      fileName,
      docType: report.docType,
      score: report.score,
      passed: report.passed,
      results: report.results,
      createdByUid: uid,
      createdAt,
      expiresAt,
    });

  return NextResponse.json({ id: docRef.id });
}
