"use server";
import { prisma } from "@/lib/prisma";
import { getIdentity } from "@/lib/identity";

export type SearchEntity =
  | "project" | "keyword" | "content" | "task" | "ai_test" | "competitor";

export interface SearchHit {
  type: SearchEntity;
  id: string;
  href: string;
  title: string;
  subtitle?: string;
  badge?: string;
}

/**
 * Server-side global search. Hits a small set of tables for `q` and
 * returns a typed list of jump targets for the Command Menu.
 *
 * Returns an empty array for queries under 2 characters so the palette
 * doesn't thrash on every keystroke.
 */
export async function globalSearch(q: string): Promise<SearchHit[]> {
  const term = q.trim();
  if (term.length < 2) return [];

  const { agencyId } = await getIdentity();
  const contains = { contains: term, mode: "insensitive" as const };

  const [projects, keywords, content, tasks, aiTests, competitors] = await Promise.all([
    prisma.project.findMany({
      where: {
        agencyId,
        OR: [{ businessName: contains }, { domain: contains }, { industry: contains }, { city: contains }]
      },
      take: 6,
      select: { id: true, businessName: true, domain: true, brandColor: true }
    }),
    prisma.keyword.findMany({
      where: { project: { agencyId }, keyword: contains },
      take: 8,
      include: { project: { select: { businessName: true } } }
    }),
    prisma.contentItem.findMany({
      where: { project: { agencyId }, OR: [{ title: contains }, { primaryKeyword: contains }] },
      take: 6,
      include: { project: { select: { businessName: true } } }
    }),
    prisma.task.findMany({
      where: { agencyId, OR: [{ title: contains }, { description: contains }] },
      take: 6,
      include: { project: { select: { businessName: true } } }
    }),
    prisma.aIVisibilityTest.findMany({
      where: { project: { agencyId }, prompt: contains },
      take: 6,
      include: { project: { select: { businessName: true } } }
    }),
    prisma.competitor.findMany({
      where: { project: { agencyId }, OR: [{ domain: contains }, { name: contains }] },
      take: 6,
      include: { project: { select: { businessName: true } } }
    })
  ]);

  const out: SearchHit[] = [];
  for (const p of projects) out.push({
    type: "project", id: p.id, href: `/projects/${p.id}`,
    title: p.businessName, subtitle: p.domain, badge: "Project"
  });
  for (const k of keywords) out.push({
    type: "keyword", id: k.id, href: `/keywords/${k.id}`,
    title: k.keyword,
    subtitle: `${k.project?.businessName ?? ""}${k.currentRank ? ` · #${k.currentRank}` : ""}`,
    badge: "Keyword"
  });
  for (const c of content) out.push({
    type: "content", id: c.id, href: `/content/${c.id}`,
    title: c.title, subtitle: `${c.project?.businessName ?? ""} · ${c.pageType}`, badge: "Content"
  });
  for (const t of tasks) out.push({
    type: "task", id: t.id, href: `/tasks`,
    title: t.title, subtitle: `${t.project?.businessName ?? "—"} · ${t.category}`, badge: "Task"
  });
  for (const a of aiTests) out.push({
    type: "ai_test", id: a.id, href: `/ai-visibility/${a.id}/run`,
    title: a.prompt, subtitle: `${a.project?.businessName ?? ""} · AI test`, badge: "AI"
  });
  for (const c of competitors) out.push({
    type: "competitor", id: c.id, href: `/competitors/${c.id}`,
    title: c.name ?? c.domain, subtitle: `${c.project?.businessName ?? ""} · ${c.domain}`, badge: "Competitor"
  });
  return out;
}
