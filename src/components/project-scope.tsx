"use client";
import { useEffect, useState } from "react";
import { ActiveProjectBanner } from "./active-project-banner";

type Proj = { id: string; businessName: string; domain: string; brandColor: string; city: string | null; industry: string | null };

const KEY = "valiant.activeProjectId";

export function ProjectScope({
  projects,
  children
}: {
  projects: Proj[];
  children: (active: Proj | null) => React.ReactNode;
}) {
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem(KEY) : null;
    if (stored && projects.some((p) => p.id === stored)) setId(stored);
    else if (projects[0]) setId(projects[0].id);
    const handler = (e: StorageEvent) => {
      if (e.key === KEY) setId(e.newValue);
    };
    window.addEventListener("storage", handler);
    const interval = setInterval(() => {
      const v = localStorage.getItem(KEY);
      setId((prev) => (prev !== v ? v : prev));
    }, 600);
    return () => {
      window.removeEventListener("storage", handler);
      clearInterval(interval);
    };
  }, [projects]);

  const active = projects.find((p) => p.id === id) ?? null;
  return (
    <>
      <ActiveProjectBanner project={active} />
      {children(active)}
    </>
  );
}
