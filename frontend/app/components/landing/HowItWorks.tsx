import { BarChart3, Cpu, ScanEye, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionHeader } from "./SectionHeader";
import { howItWorks } from "./content";

const stepIcons: LucideIcon[] = [ShieldCheck, ScanEye, Cpu, BarChart3];

export function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-16 bg-muted py-12 md:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow={howItWorks.eyebrow} title={howItWorks.title} align="center" />

        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {howItWorks.steps.map((step, index) => {
            const Icon = stepIcons[index];
            return (
              <li
                key={step.title}
                className="relative flex flex-col rounded-xl border border-border bg-card p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="text-4xl font-bold tracking-tight text-primary/70" aria-hidden="true">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-bold text-foreground">
                  <span className="sr-only">Paso {index + 1}: </span>
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.description}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
