"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./SessionStory.module.css";

const chapters = [
  { id: "la-actividad", label: "La actividad", title: "Todo empieza con una lección.", description: "Abre una lectura, reproduce un video o realiza una evaluación. Los materiales y las actividades se encuentran en el mismo curso.", photo: "/landing/campus-actividad.webp" },
  { id: "la-senal", label: "La señal", title: "La cámara entra solo con tu permiso.", description: "En una sesión de investigación autorizada, calibras la cámara antes de empezar. El navegador procesa las imágenes en tu equipo y comprueba si la señal permite registrar evidencia.", photo: "/landing/campus-biblioteca.webp" },
  { id: "la-evidencia", label: "La evidencia", title: "Los momentos se convierten en una secuencia.", description: "Los resultados derivados permiten explorar cómo cambia la orientación visible hacia la tarea. Si la señal es insuficiente, el intervalo queda marcado como no observable." },
];

function Artwork({ index }: { index: number }) {
  const chapter = chapters[index];
  if (chapter.photo) return <Image src={chapter.photo} fill sizes="(max-width: 800px) 90vw, 640px" alt="" className={styles.image} />;
  return (
    <div className={styles.sequence}>
      <p>Ejemplo ilustrativo</p>
      <strong>Una sesión en el tiempo</strong>
      <div className={styles.intervals} aria-hidden="true">
        {[0, 0, 0, 1, 0, 2, 2, 0, 0, 1, 0, 0].map((kind, index) => <span key={index} data-kind={kind} />)}
      </div>
      <small>Compatible con la tarea · Fuera de la tarea · Señal insuficiente</small>
    </div>
  );
}

export function SessionStory() {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const items = section.current?.querySelectorAll<HTMLElement>("[data-session-chapter]");
    if (!items?.length) return;
    const observer = new IntersectionObserver((entries) => {
      const current = entries.find((entry) => entry.isIntersecting);
      if (current) setActive(Number((current.target as HTMLElement).dataset.sessionChapter));
    }, { rootMargin: "-42% 0px -36% 0px" });
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);
  return (
    <section id="una-sesion" className={styles.story} ref={section} aria-labelledby="session-title">
      <header className={styles.intro}>
        <p>Una sesión en AtenDynex</p>
        <h2 id="session-title">Así transcurre <em>una clase.</em></h2>
        <a href="#preparacion">Ir a la guía de preparación ↗</a>
      </header>
      <div className={styles.layout}>
        <div className={styles.stage}>
          <div className={styles.projection} aria-hidden="true">
            {chapters.map((chapter, index) => <div className={styles.frame} data-current={active === index} key={chapter.id}><Artwork index={index} /></div>)}
          </div>
          <nav aria-label="Capítulos de una sesión" className={styles.chapters}>
            {chapters.map(({ id, label }, index) => (
              <a key={id} href={`#${id}`} aria-current={active === index ? "step" : undefined} onClick={() => setActive(index)}>{label}</a>
            ))}
          </nav>
        </div>
        <ol>
          {chapters.map((chapter, index) => (
            <li className={styles.step} key={chapter.id} id={chapter.id} data-session-chapter={index}>
              <p>{chapter.label}</p>
              <h3>{chapter.title}</h3>
              <div>{chapter.description}</div>
              <div className={styles.inlineArtwork}><Artwork index={index} /></div>
              {index === 2 && <a href="#privacidad">Qué se guarda y qué queda en tu equipo ↗</a>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
