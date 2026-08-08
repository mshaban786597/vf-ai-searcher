import { Settings as SettingsIcon } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { getIdentity } from "@/lib/identity";
import { getProviderStatuses } from "@/app/actions/integrations";
import { PROVIDERS } from "@/lib/integrations";
import { SettingsForm } from "./settings-form";
import { IntegrationsPanel } from "./integrations-panel";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { agencyId } = await getIdentity();
  const [agency, integrationRows, statuses] = await Promise.all([
    prisma.agency.findUniqueOrThrow({ where: { id: agencyId } }),
    prisma.integration.findMany({ where: { agencyId, projectId: null } }),
    getProviderStatuses()
  ]);

  // Map per-provider credentials (DB-stored only — env-only providers don't appear).
  const dbCredsByProvider: Record<string, Record<string, string>> = {};
  for (const r of integrationRows) {
    dbCredsByProvider[r.provider] = (r.credentials as Record<string, string>) ?? {};
  }

  // Sample-call domain hint: prefer the active project's domain.
  const sampleDomain = (await prisma.project.findFirst({
    where: { agencyId },
    orderBy: { updatedAt: "desc" },
    select: { domain: true }
  }))?.domain ?? null;

  return (
    <>
      <PageHeader
        title="Settings"
        description="Agency profile, brand, team, and integration credentials. Keys never leave the server."
        icon={SettingsIcon}
      />
      <SettingsForm
        settings={{
          agencyName: agency.name,
          contactEmail: agency.contactEmail,
          website: agency.website,
          brandPrimary: agency.brandPrimary,
          brandAccent: agency.brandAccent,
          logoUrl: agency.logoUrl,
          apiKeys: JSON.stringify((agency.settings as any)?.apiKeys ?? {}),
          integrations: "{}",
          members: JSON.stringify((agency.settings as any)?.members ?? [])
        }}
      />

      <div className="mt-6">
        <IntegrationsPanel
          providers={PROVIDERS}
          statuses={statuses}
          dbCreds={dbCredsByProvider}
          sampleDomain={sampleDomain}
        />
      </div>
    </>
  );
}
