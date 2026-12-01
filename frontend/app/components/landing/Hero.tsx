import Link from "next/link";
import { ArrowRight, Camera, ListChecks, Play, UserCheck } from "lucide-react";
import { hero, heroVisual } from "./content";

// Ejemplo ilustrativo de una sesión: o = hacia la pantalla, f = fuera de la pantalla, n = no observable.
const sampleWindows = "oooooofooooooonnoooffooooooo".split("");
const windowStyles: Record<string, string> = {
  o: "bg-aten-primary",
  f: "bg-amber-400",
  n: "bg-slate-200 [background-image:repeating-linear-gradient(135deg,transparent_0_3px,rgba(100,116,139,0.45)_3px_4px)]",
};
const legend = [
  { key: "o", label: "Hacia la pantalla" },
  { key: "f", label: "Fuera de la pantalla" },
  { key: "n", label: "No se pudo observar" },
];

function ProductMockup() {
  return (
    <div
      className="relative mx-auto mb-14 w-full max-w-[600px]"
      role="img"
      aria-label="Ejemplo ilustrativo: una lección en video con la cámara activa y, debajo, la sesión dividida en ventanas de 5 segundos marcadas como hacia la pantalla, fuera de la pantalla o no observable"
    >
      <div aria-hidden="true" className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-indigo-200/60 via-white to-cyan-100/70 blur-2xl" />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_30px_90px_rgba(30,27,75,0.22)]" aria-hidden="true">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
          <span className="ml-3 flex-1 truncate rounded-md bg-white px-3 py-1 text-[0.7rem] text-slate-500 ring-1 ring-slate-200">
            atendynex · curso · lección en video
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-aten-text-muted">Lo que ve el estudiante</span>
              <p className="truncate text-sm font-semibold text-aten-text sm:text-base">Lección 2 · Video de la clase</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[0.68rem] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <Camera className="h-3.5 w-3.5" />
              Cámara activa · análisis local
            </span>
          </div>

          <div className="mt-3 flex h-36 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-indigo-950 sm:h-40">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/30">
              <Play className="h-5 w-5 translate-x-0.5 fill-white text-white" />
            </span>
          </div>

          <div className="mt-5 rounded-xl border border-aten-border bg-aten-bg p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-aten-primary">Lo que registra AtenDynex</span>
              <span className="text-[0.65rem] text-aten-text-muted">1 bloque = 5 segundos</span>
            </div>
            <div className="mt-3 flex gap-[3px]">
              {sampleWindows.map((kind, index) => (
                <span key={index} className={`h-7 flex-1 rounded-[3px] ${windowStyles[kind]}`} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {legend.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5 text-[0.7rem] text-aten-text">
                  <span className={`h-2.5 w-2.5 rounded-sm ${windowStyles[item.key]}`} />
                  {item.label}
                </span>
              ))}
            </div>
          </div>
          <p className="mt-3 text-center text-[0.65rem] text-aten-text-muted">Ejemplo ilustrativo, no son datos reales.</p>
        </div>
      </div>

      <div className="absolute -bottom-12 -right-4 hidden items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-xl sm:flex">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-aten-primary">
          <UserCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="text-xs leading-tight">
          <strong className="block text-aten-text">{heroVisual.reviewTitle}</strong>
          <span className="text-aten-text-muted">A cargo de docentes y observadores</span>
        </span>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section
      id="inicio"
      className="relative isolate overflow-hidden border-b border-aten-border bg-white"
    >
      <div
        aria-hidden="true"
        className="absolute -left-48 top-8 -z-10 h-[30rem] w-[30rem] rounded-full bg-indigo-100/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -right-48 bottom-0 -z-10 h-[28rem] w-[28rem] rounded-full bg-cyan-100/60 blur-3xl"
      />

      <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl items-center gap-12 px-5 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.03fr_0.97fr] lg:gap-10 lg:px-8 lg:py-24">
        <div className="max-w-3xl">
          <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold tracking-[0.08em] text-aten-primary sm:text-sm">
            {hero.eyebrow}
          </span>
          <h1 className="mt-7 max-w-3xl text-3xl font-bold leading-[1.1] tracking-[-0.035em] text-aten-text sm:text-4xl lg:text-[2.9rem]">
            {hero.title}
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-aten-text-muted sm:text-lg sm:leading-8">
            {hero.subtitle}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={hero.primaryHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-aten-primary px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(79,70,229,0.24)] transition-colors hover:bg-aten-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aten-primary"
            >
              {hero.primaryCta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={hero.secondaryHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-aten-border bg-white px-5 py-3.5 text-sm font-semibold text-aten-text shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aten-primary"
            >
              <ListChecks className="h-4 w-4 text-aten-primary" aria-hidden="true" />
              {hero.secondaryCta}
            </a>
          </div>

          <dl className="mt-9 grid gap-3 sm:grid-cols-3">
            {hero.facts.map((fact) => (
              <div key={fact.title} className="rounded-xl border border-aten-border bg-white/80 p-4 shadow-sm">
                <dt className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-aten-primary">{fact.title}</dt>
                <dd className="mt-1.5 text-sm leading-5 text-aten-text">{fact.text}</dd>
              </div>
            ))}
          </dl>

          <Link
            href={hero.tertiaryHref}
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-aten-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aten-primary"
          >
            {hero.tertiaryCta}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <ProductMockup />
      </div>
    </section>
  );
}
