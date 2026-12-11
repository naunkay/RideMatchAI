import Link from "next/link";
import { ArrowRight, Bike, CalendarCheck, Check, FileCheck2, Languages, Mountain, ShieldCheck, Users } from "lucide-react";
import { T, LangToggle } from "@/lib/i18n/client";
import type { DictKey } from "@/lib/i18n/dict";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const benefits: { icon: typeof ShieldCheck; t: DictKey; d: DictKey }[] = [
  { icon: ShieldCheck, t: "landing.b1.t", d: "landing.b1.d" },
  { icon: FileCheck2, t: "landing.b2.t", d: "landing.b2.d" },
  { icon: Languages, t: "landing.b3.t", d: "landing.b3.d" },
];
const useCases: { icon: typeof Bike; t: DictKey; d: DictKey; tone: string }[] = [
  { icon: Mountain, t: "landing.u1.t", d: "landing.u1.d", tone: "bg-primary text-navy" },
  { icon: Users, t: "landing.u2.t", d: "landing.u2.d", tone: "bg-emerald-500 text-white" },
  { icon: CalendarCheck, t: "landing.u3.t", d: "landing.u3.d", tone: "bg-white text-navy" },
];
const steps: DictKey[] = ["landing.s1", "landing.s2", "landing.s3", "landing.s4"];
const plan: DictKey[] = ["landing.p1", "landing.p2", "landing.p3", "landing.p4"];

function Preview() {
  // Static illustration of the product UI using synthetic IDs from the starter kit. Not live data.
  const rows = [
    { id: "C0105", note: "Interested in touring trips", d: "include" },
    { id: "C0062", note: "สนใจทริปเดินทาง", d: "include" },
    { id: "C0441", note: "Interested in touring trips", d: "consent: no" },
  ];
  return (
    <div className="relative">
      <div aria-hidden className="absolute -right-4 -top-4 size-40 rounded-3xl bg-primary/80 sm:size-56" />
      <div aria-hidden className="absolute -bottom-6 -left-6 size-24 rounded-full bg-emerald-500/20" />
      <div className="relative rounded-2xl border bg-white p-5 shadow-xl shadow-navy/10">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold">XMAX Touring Trip</span>
          <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-medium">Draft · not sent</span>
        </div>
        <ul className="divide-y text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <span className="font-mono text-xs text-muted-foreground">{r.id}</span>
              <span className="flex-1 truncate">“{r.note}”</span>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", r.d === "include" ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-700")}>{r.d}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-muted-foreground">Illustration · synthetic starter-kit IDs</p>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-cream/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <span className="grid size-8 place-items-center rounded-lg bg-navy text-gold"><Bike className="size-4" aria-hidden /></span>
            RideMatch AI
          </Link>
          <nav className="ml-6 hidden gap-6 text-sm text-muted-foreground md:flex">
            <a href="#use-cases" className="hover:text-foreground"><T k="landing.useCases" /></a>
            <a href="#how" className="hover:text-foreground"><T k="landing.how" /></a>
            <a href="#pricing" className="hover:text-foreground"><T k="landing.pricing" /></a>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <LangToggle />
            <Link href="/overview" className={cn(buttonVariants({ size: "lg" }), "hidden px-4 sm:inline-flex")}><T k="landing.ctaDemo" /></Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,var(--rm-cream)_55%,var(--rm-yellow-soft)_55%)]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-[1.15fr_1fr] md:py-24">
            <div>
              <p className="mb-4 inline-flex rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold"><T k="landing.eyebrow" inline /></p>
              <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl"><T k="landing.title" /></h1>
              <p className="mt-6 max-w-xl text-lg text-muted-foreground"><T k="landing.subtitle" /></p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/overview" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-base")}>
                  <T k="landing.ctaDemo" /> <ArrowRight className="size-4" aria-hidden />
                </Link>
                <a href="#how" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-base")}><T k="landing.ctaHow" /></a>
              </div>
              <p className="mt-4 text-xs text-muted-foreground"><T k="landing.hypothesis" /></p>
            </div>
            <Preview />
          </div>
          <div className="relative mx-auto grid max-w-6xl gap-6 px-4 pb-16 md:grid-cols-3">
            {benefits.map(({ icon: Icon, t, d }) => (
              <div key={t} className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-gold"><Icon className="size-5" aria-hidden /></span>
                <div>
                  <h2 className="font-semibold"><T k={t} /></h2>
                  <p className="mt-1 text-sm text-muted-foreground"><T k={d} /></p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Use cases on navy band */}
        <section id="use-cases" className="bg-navy py-16 text-white">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-3xl font-bold"><T k="landing.useCases" /></h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {useCases.map(({ icon: Icon, t, d, tone }) => (
                <div key={t} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                  <div className={cn("grid h-28 place-items-center", tone)}><Icon className="size-10" aria-hidden /></div>
                  <div className="p-5">
                    <h3 className="font-semibold"><T k={t} /></h3>
                    <p className="mt-2 text-sm text-white/75"><T k={d} /></p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="rounded-3xl border bg-white p-8 shadow-sm md:p-12">
              <h2 className="text-3xl font-bold"><T k="landing.how" /></h2>
              <ol className="mt-8 grid gap-6 md:grid-cols-4">
                {steps.map((s, i) => (
                  <li key={s} className="flex flex-col gap-3">
                    <span className="grid size-9 place-items-center rounded-full bg-primary font-bold text-navy">{i + 1}</span>
                    <p className="text-sm"><T k={s} /></p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="pb-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold"><T k="landing.pricing" /></h2>
              <p className="mt-3 text-muted-foreground"><T k="landing.pricingNote" /></p>
            </div>
            <div className="rounded-2xl border-2 border-primary bg-white p-8 shadow-lg shadow-amber-200/40">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold">THB 1,490</span>
                <span className="text-sm text-muted-foreground"><T k="landing.perMonth" /></span>
              </div>
              <ul className="mt-6 space-y-3 text-sm">
                {plan.map((p) => (
                  <li key={p} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> <T k={p} /></li>
                ))}
              </ul>
              <Link href="/overview" className={cn(buttonVariants({ size: "lg" }), "mt-8 h-11 w-full text-base")}><T k="landing.ctaDemo" /></Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-white/60 py-8 text-xs text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4"><T k="landing.footer" /></div>
      </footer>
    </div>
  );
}
