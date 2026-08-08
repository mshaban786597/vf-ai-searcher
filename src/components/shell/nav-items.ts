// Shared navigation registry — used by both the desktop sidebar
// and the mobile sidebar so they stay in sync.

import {
  LayoutDashboard, FolderKanban, Search, Sparkles, FileText, Swords,
  KanbanSquare, FileBarChart2, Settings
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };

export const NAV: NavItem[] = [
  { href: "/dashboard",     label: "Dashboard",        icon: LayoutDashboard },
  { href: "/projects",      label: "Projects",         icon: FolderKanban },
  { href: "/keywords",      label: "Keyword Research", icon: Search },
  { href: "/ai-visibility", label: "AI Visibility",    icon: Sparkles },
  { href: "/content",       label: "Content Pipeline", icon: FileText },
  { href: "/competitors",   label: "Competitors",      icon: Swords },
  { href: "/tasks",         label: "Task Board",       icon: KanbanSquare },
  { href: "/reports",       label: "Reports",          icon: FileBarChart2 },
  { href: "/settings",      label: "Settings",         icon: Settings }
];
