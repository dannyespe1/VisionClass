import styles from "@/app/components/landing/PublicSite.module.css";
import { SessionStory } from "@/app/components/landing/SessionStory";
import { DocsSection } from "@/app/components/landing/DocsSection";
import { FinalCTA } from "@/app/components/landing/FinalCTA";
import { Hero } from "@/app/components/landing/Hero";
import { HowItWorks } from "@/app/components/landing/HowItWorks";
import { LandingFooter } from "@/app/components/landing/LandingFooter";
import { LandingHeader } from "@/app/components/landing/LandingHeader";
import { PreparationSection } from "@/app/components/landing/PreparationSection";
import { PrivacySection } from "@/app/components/landing/PrivacySection";
import { RequirementsSection } from "@/app/components/landing/RequirementsSection";
import { UseCasesSection } from "@/app/components/landing/UseCasesSection";
import { WhatItDoes } from "@/app/components/landing/WhatItDoes";

export default function Page() {
  return (
    <div className={styles.site}>
      <LandingHeader onHome />
      <main id="contenido-principal" tabIndex={-1}>
        <Hero />
        <SessionStory />
        <PreparationSection />
        <HowItWorks />
        <WhatItDoes />
        <PrivacySection />
        <RequirementsSection />
        <UseCasesSection />
        <DocsSection />
        <FinalCTA />
      </main>
      <LandingFooter />
    </div>
  );
}
