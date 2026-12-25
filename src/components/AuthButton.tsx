"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import Link from "next/link";
import { History, LogIn, LogOut } from "lucide-react";
import { getFirebaseAuth, googleProvider } from "@/lib/firebase/client";

export default function AuthButton() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setReady(true);
    });
    return unsubscribe;
  }, []);

  async function handleSignIn() {
    setBusy(true);
    try {
      await signInWithPopup(getFirebaseAuth(), googleProvider);
    } catch {
      // Người dùng đóng popup hoặc bị chặn - bỏ qua, không cần báo lỗi ồn ào.
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await signOut(getFirebaseAuth());
  }

  if (!ready) {
    return <div className="h-9 w-40" />;
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={handleSignIn}
        disabled={busy}
        className="inline-flex items-center gap-2 text-sm font-medium rounded-md bg-[var(--accent)] text-white pl-3 pr-3.5 py-1.5 hover:opacity-90 transition-opacity disabled:opacity-60"
      >
        <LogIn className="w-4 h-4" strokeWidth={2} />
        <span className="hidden sm:inline">Đăng nhập với Google</span>
        <span className="sm:hidden">Đăng nhập</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <Link
        href="/history"
        title="Lịch sử kiểm tra"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-black/60 dark:text-white/60 rounded-md px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--foreground)] transition-colors"
      >
        <History className="w-4 h-4" strokeWidth={2} />
        <span className="hidden sm:inline">Lịch sử</span>
      </Link>
      <div className="flex items-center gap-2 rounded-md pl-2 pr-1 py-1 ml-1 border border-[var(--border)]">
        {user.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.photoURL} alt="" className="w-6 h-6 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <div className="w-6 h-6 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold flex items-center justify-center">
            {(user.email ?? "?")[0]?.toUpperCase()}
          </div>
        )}
        <span className="text-sm text-black/70 dark:text-white/70 max-w-[10rem] truncate">
          {user.email}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          title="Đăng xuất"
          className="w-6 h-6 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 text-black/50 dark:text-white/50" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
