"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function PublicationRefresh({ pending }: { pending: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!pending) return;
    const interval = setInterval(() => router.refresh(), 1100);
    return () => clearInterval(interval);
  }, [pending, router]);
  return null;
}

export function FocusParagraph({ anchor }: { anchor: string }) {
  useEffect(() => {
    document.getElementById(anchor)?.focus();
  }, [anchor]);
  return null;
}
