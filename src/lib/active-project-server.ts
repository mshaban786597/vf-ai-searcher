import { cookies } from "next/headers";
import { prisma } from "./prisma";

const COOKIE = "valiant_active_project";

export async function getActiveProjectId(): Promise<string | null> {
  const store = await cookies();
  const fromCookie = store.get(COOKIE)?.value;
  if (fromCookie) return fromCookie;
  const first = await prisma.project.findFirst({ orderBy: { updatedAt: "desc" }, select: { id: true } });
  return first?.id ?? null;
}

export async function getActiveProject() {
  const id = await getActiveProjectId();
  if (!id) return null;
  return prisma.project.findUnique({ where: { id } });
}
