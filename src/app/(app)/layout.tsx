import { ReactNode } from "react";
import { DesktopSidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { getSessionUser } from "@/lib/auth";

type SidebarProject = {
  id: string;
  businessName: string;
  domain: string;
  brandColor: string;
};

export default async function AppLayout({ children }: { children: ReactNode }) {
  const activeId = await getActiveProjectId();
  const sessionUser = await getSessionUser();

  let projects: SidebarProject[] = [];
  try {
    projects = await prisma.project.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, businessName: true, domain: true, brandColor: true }
    });
  } catch (error) {
    // Log the real reason server-side for the developer/operator. Prisma masks
    // the password in its connection errors, but we still keep this out of the
    // client and never render a stack trace to end users.
    console.error("[AppLayout] Failed to load projects from the database:", error);

    // In development, surface a controlled, actionable error via the Next.js
    // overlay instead of silently degrading — so the misconfiguration is fixed,
    // not hidden.
    if (process.env.NODE_ENV !== "production") {
      throw new Error(
        "Could not reach the database while loading the app shell. " +
          "Make sure Postgres is running (local dev: `docker compose up -d` on port 54322) " +
          "and that DATABASE_URL is correct, then reload. Original error logged to the server console."
      );
    }
    // In production, degrade gracefully: render the shell with an honest empty
    // project list (never fabricated data) so the rest of the app stays usable.
    projects = [];
  }

  return (
    <div className="flex min-h-screen w-full">
      <DesktopSidebar />
      <div className="flex flex-1 flex-col md:pl-[260px]">
        <TopBar
          projects={projects}
          activeId={activeId}
          user={sessionUser ? { name: sessionUser.fullName, email: sessionUser.email } : null}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 animate-fade-in">{children}</main>
        <footer className="mt-auto px-6 py-4 text-center text-xs text-muted-foreground">
          Valiant AI Search Optimizer · v0.1 · Built for agencies that play to win.
        </footer>
      </div>
    </div>
  );
}
