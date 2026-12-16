import Link from "next/link";
import { ArrowRight, Building2, LogIn } from "lucide-react";
import { finalCta } from "./content";

export function FinalCTA() {
  return (
    <section id="evaluacion" className="scroll-mt-16 bg-background py-12 md:py-20">
      <div className="mx-auto grid max-w-6xl gap-5 px-4 sm:px-6 lg:grid-cols-[1.4fr_1fr] lg:px-8">
        <div className="overflow-hidden rounded-xl bg-aten-bg-dark px-6 py-10 text-white sm:px-10 md:py-12">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-5 max-w-xl text-3xl font-bold tracking-[-0.03em] sm:text-4xl">{finalCta.title}</h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-white/85">{finalCta.participantDescription}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href={finalCta.participantHref}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[var(--site-lime)] px-5 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              {finalCta.participantButton}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="#preparacion"
              className="inline-flex items-center justify-center rounded-xl px-5 py-3.5 text-sm font-semibold text-white ring-1 ring-white/40 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Ver guía de preparación
            </a>
          </div>
        </div>

        <div className="flex flex-col rounded-xl border border-border bg-muted/40 p-6 sm:p-8">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-primary ring-1 ring-border">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-5 text-xl font-bold text-foreground">{finalCta.institutionalTitle}</h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{finalCta.description}</p>
          <Link
            href={finalCta.href}
            className="mt-6 inline-flex items-center gap-2 self-start text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {finalCta.button}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <p className="mt-auto pt-6 text-xs text-muted-foreground">{finalCta.note}</p>
        </div>
      </div>
    </section>
  );
}
