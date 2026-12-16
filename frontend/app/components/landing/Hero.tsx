"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./Hero.module.css";

const photos = [
  { file: "equipo", caption: "Una clase en equipo", alt: "Un grupo de estudiantes conversa alrededor de un portátil." },
  { file: "actividad", caption: "Materiales del curso", alt: "Dos estudiantes consultan un portátil en una mesa con cuadernos." },
  { file: "biblioteca", caption: "Espacios de estudio", alt: "Estudiantes leen y trabajan en una biblioteca universitaria." },
];

export function Hero() {
  const gallery = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const stage = gallery.current;
    if (!stage) return;
    let cancelled = false;
    let revert: (() => void) | undefined;
    async function animate() {
      try {
        const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
        if (cancelled || !stage) return;
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia(stage);
        media.add("(prefers-reduced-motion: no-preference)", () => {
          gsap.from("[data-photo-deck]", { y: 42, rotation: -5, duration: .9, ease: "power3.out", clearProps: "transform" });
        });
        media.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
          gsap.to("[data-photo-backdrop]", {
            y: -64, rotation: 13,
            scrollTrigger: { trigger: stage, start: "top top", end: "bottom top", scrub: .65 },
          });
        });
        revert = () => media.revert();
      } catch {
        // The gallery remains usable without the animation enhancement.
      }
    }
    void animate();
    return () => { cancelled = true; revert?.(); };
  }, []);

  function move(offset: number) {
    setActive((current) => (current + offset + photos.length) % photos.length);
  }

  return (
    <section id="inicio" className={styles.hero} aria-labelledby="home-title">
      <div className={styles.inside}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Aula virtual universitaria</p>
          <h1 className={styles.heading} id="home-title">Tu próxima <em>clase.</em></h1>
          <p className={styles.description}>Accede a tus lecturas, videos y evaluaciones en un solo lugar. Explora cómo funciona una sesión en AtenDynex.</p>
          <div className={styles.actions}>
            <Link href="/login" className={styles.primary}>Ingresar a AtenDynex <ArrowUpRight size={19} aria-hidden="true" /></Link>
            <a href="#una-sesion" className={styles.secondary}>Explorar una clase <ArrowDown size={18} aria-hidden="true" /></a>
          </div>
        </div>
        <div ref={gallery} className={styles.gallery} role="region" aria-label="Galería fotográfica de vida universitaria">
          <div className={styles.backdrop} data-photo-backdrop aria-hidden="true" />
          <div className={styles.deck} data-photo-deck>
            {photos.map((photo, index) => {
              const position = (index - active + photos.length) % photos.length;
              return (
                <figure className={styles.card} data-card-position={position} aria-hidden={position !== 0} key={photo.file}>
                  <div className={styles.photoWrap}>
                    <Image src={`/landing/campus-${photo.file}.webp`} alt={photo.alt} fill
                      sizes="(max-width: 899px) 83vw, (max-width: 1400px) 48vw, 640px" className={styles.photo} preload={index === 0} />
                  </div>
                </figure>
              );
            })}
          </div>
          <div className={styles.controls}>
            <button className={styles.arrow} type="button" onClick={() => move(-1)} aria-label="Fotografía anterior"><ArrowLeft size={19} aria-hidden="true" /></button>
            <p className={styles.caption} aria-live="polite">{photos[active].caption} <span>{active + 1}/{photos.length}</span></p>
            <button className={styles.arrow} type="button" onClick={() => move(1)} aria-label="Siguiente fotografía"><ArrowRight size={19} aria-hidden="true" /></button>
          </div>
        </div>
      </div>
    </section>
  );
}
