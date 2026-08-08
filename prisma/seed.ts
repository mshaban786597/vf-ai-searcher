import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const userEmail = process.env.DEFAULT_USER_EMAIL || "owner@valiant.local";
  const agencyName = process.env.DEFAULT_AGENCY_NAME || "Valiant Agency";

  // Bootstrap identity (works without Supabase auth)
  const user = await prisma.user.upsert({
    where: { email: userEmail },
    update: {},
    create: { email: userEmail, fullName: "Local Owner", role: "owner" }
  });
  const agency = await prisma.agency.upsert({
    where: { id: (await prisma.agency.findFirst({ where: { ownerId: user.id } }))?.id ?? "00000000-0000-0000-0000-000000000000" },
    update: {},
    create: { name: agencyName, ownerId: user.id, contactEmail: userEmail }
  });
  await prisma.user.update({ where: { id: user.id }, data: { agencyId: agency.id } });

  const existing = await prisma.project.count({ where: { agencyId: agency.id } });
  if (existing > 0) {
    console.log(`Seed skipped: ${existing} projects already exist in agency "${agency.name}".`);
    return;
  }

  // --- Project 1: Northwave Plumbing ---
  const p1 = await prisma.project.create({
    data: {
      agencyId: agency.id,
      ownerId: user.id,
      businessName: "Northwave Plumbing",
      domain: "northwaveplumbing.com",
      country: "US",
      city: "Austin",
      serviceArea: "Travis County, Williamson County",
      industry: "Home Services",
      mainServices: ["Emergency plumbing", "Water heater installation", "Drain cleaning", "Leak detection"],
      gbpUrl: "https://maps.google.com/?cid=northwave",
      notes: "Targeting same-day emergency keywords and county-level service pages.",
      brandColor: "#22d3ee"
    }
  });

  // --- Project 2: Lumen Legal ---
  const p2 = await prisma.project.create({
    data: {
      agencyId: agency.id,
      ownerId: user.id,
      businessName: "Lumen Legal",
      domain: "lumenlegal.io",
      country: "US",
      city: "San Diego",
      serviceArea: "San Diego County",
      industry: "Legal",
      mainServices: ["Personal injury", "Wrongful termination", "Workers comp"],
      gbpUrl: "https://maps.google.com/?cid=lumen",
      notes: "Recent AI Overview losses on \"san diego personal injury lawyer\".",
      brandColor: "#a78bfa"
    }
  });

  // Keywords
  await prisma.keyword.createMany({
    data: [
      { projectId: p1.id, keyword: "emergency plumber austin",      intent: "local", location: "Austin, TX",   searchVolume: 2400,  difficulty: 38, cpc: 12.40, priority: "critical", currentRank: 5,  targetUrl: "/emergency-plumber-austin", aiPotential: 80, contentStatus: "published" },
      { projectId: p1.id, keyword: "water heater repair near me",   intent: "local", location: "Austin, TX",   searchVolume: 5400,  difficulty: 42, cpc: 9.80,  priority: "high",     currentRank: 12, targetUrl: "/water-heater-repair", aiPotential: 70, contentStatus: "draft" },
      { projectId: p1.id, keyword: "best tankless water heater 2026", intent: "commercial", location: "US",     searchVolume: 8100,  difficulty: 55, cpc: 4.50,  priority: "high",     currentRank: 28, aiPotential: 90, contentStatus: "brief" },
      { projectId: p1.id, keyword: "how to fix a leaky faucet",     intent: "informational",                  searchVolume: 22000, difficulty: 30, cpc: 1.20,  priority: "medium",   currentRank: 45, aiPotential: 95, contentStatus: "none" },
      { projectId: p1.id, keyword: "plumber leander tx",            intent: "local", location: "Leander, TX",  searchVolume: 590,   difficulty: 25, cpc: 11.00, priority: "high",     currentRank: null, aiPotential: 60, contentStatus: "none" },
      { projectId: p2.id, keyword: "san diego personal injury lawyer", intent: "commercial", location: "San Diego, CA", searchVolume: 4400, difficulty: 72, cpc: 88.00, priority: "critical", currentRank: 9,  targetUrl: "/personal-injury", aiPotential: 75, contentStatus: "published" },
      { projectId: p2.id, keyword: "workers comp attorney san diego", intent: "commercial", location: "San Diego, CA", searchVolume: 1300, difficulty: 58, cpc: 45.00, priority: "high",     currentRank: 16, aiPotential: 65, contentStatus: "draft" }
    ]
  });

  // AI Tests
  const test1 = await prisma.aIVisibilityTest.create({
    data: {
      projectId: p1.id,
      prompt: "Who is the best emergency plumber in Austin TX?",
      platforms: ["chatgpt", "perplexity", "gemini", "claude", "ai_overview"],
      cadence: "weekly",
      enabled: true,
      tags: ["money keyword", "local"]
    }
  });
  const test2 = await prisma.aIVisibilityTest.create({
    data: {
      projectId: p1.id,
      prompt: "Top rated tankless water heater installers Austin",
      platforms: ["chatgpt", "perplexity", "gemini"],
      cadence: "weekly", enabled: true,
      tags: ["commercial"]
    }
  });
  const test3 = await prisma.aIVisibilityTest.create({
    data: {
      projectId: p2.id,
      prompt: "Best personal injury lawyer San Diego",
      platforms: ["chatgpt", "perplexity", "gemini", "claude", "ai_overview"],
      cadence: "weekly", enabled: true,
      tags: ["money keyword"]
    }
  });

  // AI Results
  await prisma.aIVisibilityResult.createMany({
    data: [
      { testId: test1.id, projectId: p1.id, platform: "chatgpt",     brandMentioned: true,  position: 2, citedUrls: ["northwaveplumbing.com/emergency-plumber-austin"], competitorsMentioned: ["ABC Plumbing", "Reliant Plumbing"], sentiment: "positive", missingEntities: ["24/7 dispatch", "licensed"], actions: ["Add 24/7 schema", "Add license number to footer"] },
      { testId: test1.id, projectId: p1.id, platform: "perplexity",  brandMentioned: false, citedUrls: ["abcplumbing.com"], competitorsMentioned: ["ABC Plumbing"], sentiment: "none",  missingEntities: ["Rinnai certified", "Navien certified"], actions: ["Publish certifications page"] },
      { testId: test1.id, projectId: p1.id, platform: "gemini",      brandMentioned: false, sentiment: "none", actions: ["Create Leander city page"] },
      { testId: test2.id, projectId: p1.id, platform: "perplexity",  brandMentioned: false, citedUrls: ["abcplumbing.com"], competitorsMentioned: ["ABC Plumbing"], sentiment: "none" },
      { testId: test3.id, projectId: p2.id, platform: "ai_overview", brandMentioned: false, citedUrls: ["competitorlaw.com"], competitorsMentioned: ["Competitor Law"], sentiment: "none", actions: ["Add FAQ schema", "Add case results passage block"] },
      { testId: test3.id, projectId: p2.id, platform: "claude",      brandMentioned: true, position: 3, sentiment: "neutral", actions: ["Strengthen wrongful termination page"] }
    ]
  });
  await prisma.aIVisibilityTest.updateMany({ where: { id: { in: [test1.id, test2.id, test3.id] } }, data: { lastRunAt: new Date() } });

  // Content items + briefs
  const c1 = await prisma.contentItem.create({
    data: {
      projectId: p1.id,
      title: "Emergency Plumber Austin (24/7)",
      pageType: "service",
      status: "published",
      primaryKeyword: "emergency plumber austin",
      url: "/emergency-plumber-austin",
      publishedAt: new Date()
    }
  });
  await prisma.contentBrief.create({
    data: {
      contentItemId: c1.id, projectId: p1.id, version: 1,
      secondaryKeywords: ["after hours plumber austin", "24 hour plumber austin"],
      entities: ["Austin", "Travis County", "licensed plumber"],
      faqs: ["Are you available 24/7?", "How fast can you arrive?"],
      internalLinks: ["/water-heater-repair", "/drain-cleaning"],
      outline: ["What counts as an emergency", "Response time", "Service area", "Pricing", "License & insurance"],
      schemaType: "Service",
      targetWords: 1800,
      aiAngle: "Direct passage answer + license + dispatch hours block.",
      eeatNotes: "Author: licensed master plumber. Include license number and BBB rating."
    }
  });

  const c2 = await prisma.contentItem.create({
    data: { projectId: p1.id, title: "Tankless Water Heater Installers", pageType: "service", status: "writing", primaryKeyword: "tankless water heater installation austin" }
  });
  await prisma.contentBrief.create({
    data: { contentItemId: c2.id, projectId: p1.id, version: 1, schemaType: "Service", targetWords: 2200, secondaryKeywords: ["rinnai installer austin", "navien installer austin"] }
  });

  const c3 = await prisma.contentItem.create({
    data: { projectId: p1.id, title: "Plumber in Leander TX", pageType: "city", status: "brief", primaryKeyword: "plumber leander tx" }
  });
  await prisma.contentBrief.create({
    data: { contentItemId: c3.id, projectId: p1.id, version: 1, schemaType: "LocalBusiness", targetWords: 1400 }
  });

  const c4 = await prisma.contentItem.create({
    data: { projectId: p2.id, title: "San Diego Personal Injury Lawyer", pageType: "service", status: "refresh", primaryKeyword: "san diego personal injury lawyer" }
  });
  await prisma.contentBrief.create({
    data: { contentItemId: c4.id, projectId: p2.id, version: 1, schemaType: "LegalService", targetWords: 2600, aiAngle: "Add 6 case-result passage blocks. Add attorney bios with EEAT." }
  });

  // Competitors
  await prisma.competitor.createMany({
    data: [
      { projectId: p1.id, domain: "abcplumbing.com",     name: "ABC Plumbing",     estimatedAuthority: 58, keywordGaps: ["tankless installer austin", "navien certified"], contentGaps: ["County-level service pages"], aiVisibilityGaps: ["Cited in 4/5 ChatGPT answers"] },
      { projectId: p1.id, domain: "reliantplumbing.com", name: "Reliant Plumbing", estimatedAuthority: 62, keywordGaps: ["plumber leander tx", "plumber pflugerville tx"], aiVisibilityGaps: ["Strong AI Overview presence"] },
      { projectId: p2.id, domain: "competitorlaw.com",   name: "Competitor Law",   estimatedAuthority: 71, contentGaps: ["Case result schema", "Spanish-language pages"], aiVisibilityGaps: ["#1 in AI Overview for primary money keyword"] }
    ]
  });

  // Tasks
  await prisma.task.createMany({
    data: [
      { projectId: p1.id, agencyId: agency.id, title: "Add FAQ schema to /emergency-plumber-austin", category: "Schema", priority: "high", status: "in_progress" },
      { projectId: p1.id, agencyId: agency.id, title: "Build Leander city page with localBusiness schema", category: "Local SEO", priority: "high", status: "priority" },
      { projectId: p1.id, agencyId: agency.id, title: "Get cited in Perplexity for tankless queries", category: "AEO", priority: "critical", status: "priority" },
      { projectId: p1.id, agencyId: agency.id, title: "Convert /water-heater-repair to ToC + passages", category: "GEO", priority: "high", status: "backlog" },
      { projectId: p1.id, agencyId: agency.id, title: "Audit GBP services list and add 12 missing", category: "GBP", priority: "high", status: "review" },
      { projectId: p1.id, agencyId: agency.id, title: "Fix mobile CLS on homepage", category: "Technical SEO", priority: "medium", status: "completed" },
      { projectId: p2.id, agencyId: agency.id, title: "Refresh personal injury page with case results", category: "Content", priority: "critical", status: "in_progress" },
      { projectId: p2.id, agencyId: agency.id, title: "Publish workers comp city page", category: "Content", priority: "high", status: "backlog" }
    ]
  });

  // Integrations (placeholder, all disconnected)
  await prisma.integration.createMany({
    data: [
      { agencyId: agency.id, provider: "gsc", status: "disconnected" },
      { agencyId: agency.id, provider: "ga4", status: "disconnected" },
      { agencyId: agency.id, provider: "gbp", status: "disconnected" }
    ]
  });

  // Activity log seed
  await prisma.activityLog.create({
    data: {
      agencyId: agency.id, projectId: p1.id, userId: user.id,
      entityType: "agency", entityId: agency.id, action: "created",
      changes: { name: agency.name }
    }
  });

  console.log(`Seed complete: agency "${agency.name}", 2 projects, 7 keywords, 3 AI tests, 6 results, 4 content items + briefs, 3 competitors, 8 tasks.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
