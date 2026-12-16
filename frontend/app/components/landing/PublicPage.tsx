import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import styles from "./PublicSite.module.css";

type PublicPageProps = {
  label: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
};

export function PublicPage({ label, title, description, children }: PublicPageProps) {
  return (
    <div className={styles.site + " min-h-screen"}>
      <LandingHeader />
      <main id="contenido-principal" tabIndex={-1} className="mx-auto max-w-7xl px-5 pb-16 sm:px-6 lg:px-8">
        <header className={styles.documentIntro}>
          <Link href="/#recursos" className="mb-7 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver a recursos
          </Link>
          <div className="text-xs font-extrabold uppercase tracking-[0.12em] text-primary">{label}</div>
          <h1>{title}</h1>
          <p className="text-base sm:text-lg">{description}</p>
        </header>
        <div className="grid gap-5 pt-8 md:pt-12">{children}</div>
      </main>
      <LandingFooter />
    </div>
  );
}
