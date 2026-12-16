"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { landingNavItems } from "./content";

export function LandingHeader({ onHome = false }: { onHome?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");

  useEffect(() => {
    if (!onHome) return;
    const ids = landingNavItems.map((item) => item.href.replace("#", ""));
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(`#${visible.target.id}`);
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [onHome]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  return (
    <>
      <a href="#contenido-principal" className="sr-only z-[60] rounded-md bg-card px-4 py-3 text-sm font-bold text-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Saltar al contenido</a>
      <header
        className={`sticky top-0 z-50 h-16 border-b border-[#dce3ff3d] text-[var(--site-paper)] transition-colors duration-200 motion-reduce:transition-none ${
          scrolled
            ? "bg-[var(--site-navy)]/95 backdrop-blur-lg"
            : "bg-[var(--site-navy)]"
        }`}
      >
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-5 sm:px-6 lg:px-8">
          <Link href="/" aria-label="AtenDynex, inicio" className="shrink-0">
            <Image
              src="/brand/atendynex-logo-white.svg"
              alt="AtenDynex"
              width={160}
              height={32}
              priority
              className="h-8 w-auto"
            />
          </Link>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Navegación principal">
            {landingNavItems.map((item) => (
              <Link
                key={item.label}
                href={onHome ? item.href : "/" + item.href}
                aria-current={active === item.href ? "location" : undefined}
                className={`relative text-sm font-medium transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--site-lime)] ${
                  active === item.href
                    ? "text-[color:var(--site-lime)] after:absolute after:-bottom-[1.35rem] after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-[var(--site-lime)]"
                    : "text-[var(--site-navy-muted)]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <Link
            href="/login"
            className="hidden rounded-lg border border-[#e3e7ff72] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:border-[var(--site-lime)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--site-lime)] lg:inline-flex"
          >
            Ingresar
          </Link>

          <div className="flex items-center gap-2 lg:hidden">
          <Link
            href="/login"
            className="inline-flex rounded-lg border border-[#e3e7ff72] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:border-[var(--site-lime)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--site-lime)]"
          >
            Ingresar
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            onClick={() => setMenuOpen((current) => !current)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--site-lime)] lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          </div>
        </div>

        {menuOpen && (
          <div
            id="landing-mobile-menu"
            className="fixed inset-x-0 top-16 h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[#dce3ff3d] bg-[var(--site-navy)] px-5 py-7 shadow-xl lg:hidden"
          >
            <nav className="mx-auto flex max-w-lg flex-col" aria-label="Navegación móvil">
              {landingNavItems.map((item) => (
                <Link
                  key={item.label}
                  href={onHome ? item.href : "/" + item.href}
                  onClick={() => setMenuOpen(false)}
                  className="border-b border-[#dce3ff3d] py-4 text-base font-semibold text-[var(--site-navy-muted)] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--site-lime)]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="mt-7 inline-flex justify-center rounded-lg border border-[#e3e7ff72] px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-[var(--site-lime)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--site-lime)]"
              >
                Ingresar
              </Link>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
