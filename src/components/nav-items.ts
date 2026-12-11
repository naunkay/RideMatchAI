import type { DictKey } from "@/lib/i18n/dict";

export type NavItem = { href: string; key: DictKey; icon: string; phase: "V1" | "V2" | "V3"; secondary?: boolean };

// Phase marks which build phase makes the page functional. Pages beyond the current phase render a disabled "planned" state.
export const CURRENT_PHASE = 3;
export const NAV: NavItem[] = [
  { href: "/demo", key: "nav.demo", icon: "PlayCircle", phase: "V3" },
  { href: "/overview", key: "nav.overview", icon: "LayoutDashboard", phase: "V1" },
  { href: "/customers", key: "nav.customers", icon: "Users", phase: "V1" },
  { href: "/campaigns", key: "nav.campaigns", icon: "Sparkles", phase: "V2" },
  { href: "/content", key: "nav.content", icon: "PenLine", phase: "V2" },
  { href: "/events", key: "nav.events", icon: "CalendarCheck", phase: "V3" },
  { href: "/analytics", key: "nav.analytics", icon: "BarChart3", phase: "V3" },
  { href: "/calendar", key: "nav.calendar", icon: "CalendarDays", phase: "V3", secondary: true },
  { href: "/feedback", key: "nav.feedback", icon: "MessageSquareText", phase: "V3", secondary: true },
  { href: "/integrations", key: "nav.integrations", icon: "Plug", phase: "V3", secondary: true },
];

export const phaseNumber = (p: NavItem["phase"]) => Number(p.slice(1));
