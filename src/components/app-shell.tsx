"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3, Bike, CalendarCheck, CalendarDays, FlaskConical, LayoutDashboard, Menu, PlayCircle, MessageSquareText, PenLine, Plug, ShieldOff, Sparkles, Users,
} from "lucide-react";
import { NAV, CURRENT_PHASE, phaseNumber } from "./nav-items";
import { T, LangToggle } from "@/lib/i18n/client";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const ICONS = { PlayCircle, LayoutDashboard, Users, Sparkles, PenLine, CalendarCheck, BarChart3, CalendarDays, MessageSquareText, Plug } as const;

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-2">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Bike className="size-5" aria-hidden />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-bold tracking-tight text-white">RideMatch AI</span>
        <span className="block text-[11px] text-white/60">Dealership campaign assistant</span>
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const render = (secondary: boolean) =>
    NAV.filter((n) => !!n.secondary === secondary).map((n) => {
      const Icon = ICONS[n.icon as keyof typeof ICONS];
      const active = pathname === n.href || pathname.startsWith(n.href + "/");
      const planned = phaseNumber(n.phase) > CURRENT_PHASE;
      return (
        <li key={n.href}>
          <Link
            href={n.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-white/85 hover:bg-sidebar-accent hover:text-white",
              planned && !active && "text-white/45",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <T k={n.key} className="flex-1" />
            {planned && (
              <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", active ? "bg-navy/15" : "bg-white/10 text-white/60")}>{n.phase}</span>
            )}
          </Link>
        </li>
      );
    });
  return (
    <nav aria-label="Main" className="flex flex-col gap-4">
      <ul className="flex flex-col gap-1">{render(false)}</ul>
      <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">More</div>
      <ul className="flex flex-col gap-1">{render(true)}</ul>
    </nav>
  );
}

function DemoCard() {
  return (
    <p className="flex gap-1.5 px-1 text-[11px] leading-snug text-white/55">
      <FlaskConical className="mt-px size-3.5 shrink-0 text-gold" aria-hidden /> <span><T k="shell.demoNote" inline /></span>
    </p>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen w-full">
      <aside className="hidden w-64 shrink-0 bg-sidebar lg:block">
        <div className="sticky top-0 flex h-screen flex-col gap-6 overflow-y-auto p-4">
          <Brand />
          <NavList />
          <div className="mt-auto flex flex-col gap-1.5">
            <DemoCard />
            <p className="px-1 text-[11px] text-white/45"><T k="shell.version" /></p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-cream/90 px-4 backdrop-blur lg:px-8">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={<button type="button" aria-label="Open menu" className="rounded-lg p-2 hover:bg-muted lg:hidden" />}
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-72 border-none bg-sidebar p-4 text-white">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="flex flex-col gap-6 pt-2">
                <Brand />
                <NavList onNavigate={() => setOpen(false)} />
                <DemoCard />
              </div>
            </SheetContent>
          </Sheet>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-gold-soft px-2.5 py-1 text-xs font-medium text-navy">
            <FlaskConical className="size-3.5" aria-hidden /> <T k="shell.demoMode" inline />
          </span>
          <span className="hidden items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 text-xs font-medium text-muted-foreground sm:inline-flex">
            <ShieldOff className="size-3.5" aria-hidden /> <T k="shell.messagingOff" inline />
          </span>
          <div className="ml-auto">
            <LangToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
