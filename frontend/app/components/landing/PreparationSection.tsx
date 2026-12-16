import { Ban, Camera, Crosshair, Eye, Globe, Sun, Undo2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionHeader } from "./SectionHeader";
import { preparation } from "./content";

const stepIcons: LucideIcon[] = [Sun, Crosshair, Camera, Globe, Eye, Undo2];

export function PreparationSection() {
  return (
    <section
      id="preparacion"
      className="scroll-mt-16 border-b border-aten-border bg-muted py-14 md:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={preparation.eyebrow}
          title={preparation.title}
          subtitle={preparation.subtitle}
          align="center"
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <ol className="grid gap-4 sm:grid-cols-2">
            {preparation.steps.map((step, index) => {
              const Icon = stepIcons[index];
              return (
                <li
                  key={step.title}
                  className="flex gap-4 rounded-xl border border-aten-border bg-card p-5"
                >
                  <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-aten-primary text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[0.65rem] font-bold text-aten-primary ring-1 ring-border">
                      {index + 1}
                    </span>
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-aten-text">{step.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-aten-text-muted">{step.description}</p>
                  </div>
                </li>
              );
            })}
          </ol>

          <aside className="flex flex-col rounded-xl border border-border bg-background p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-primary ring-1 ring-border">
                <Ban className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-lg font-bold text-aten-text">{preparation.avoidTitle}</h3>
            </div>
            <ul className="mt-5 space-y-3">
              {preparation.avoid.map((item) => (
                <li key={item} className="flex gap-3 text-sm leading-6 text-foreground">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-6 text-sm leading-6 text-muted-foreground">
              Si aparece «La señal no fue estable», se debe pulsar <strong>Repetir</strong> y revisar la luz y la postura
              antes de volver a intentarlo.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
