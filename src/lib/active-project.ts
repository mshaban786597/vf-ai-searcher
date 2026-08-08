"use client";
import { useEffect, useState } from "react";

const KEY = "valiant.activeProjectId";

export function useActiveProjectId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem(KEY) : null;
    setId(stored);
    const handler = () => setId(localStorage.getItem(KEY));
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);
  return id;
}

export function getActiveProjectIdSync(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(KEY);
}
