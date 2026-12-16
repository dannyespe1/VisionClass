import { PublicPage } from "@/app/components/landing/PublicPage";

export default function DocumentacionPage() {
  return (
    <PublicPage
      label="Documentación"
      title="Recursos técnicos de AtenDynex"
      description={
        <>
          Accede a la documentación técnica, arquitectura y guías de despliegue para el
          ecosistema AtenDynex.
        </>
      }
    >
      <section>
        <div className="grid">
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-semibold">Guía rápida</h2>
            <ul className="space-y-2 text-base leading-7 text-muted-foreground list-disc ps-5 marker:text-primary">
              <li>Levantar los servicios con contenedores Docker.</li>
              <li>Configurar variables de entorno para backend y ML.</li>
              <li>Ejecutar migraciones y crear usuarios de prueba.</li>
              <li>Verificar flujos de estudiante, docente y administrador.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="soporte" className="scroll-mt-20">
        <div className="bg-aten-bg-dark text-white rounded-xl p-6 sm:p-8 md:p-10 space-y-4">
          <h2 className="text-2xl font-semibold">Soporte técnico</h2>
          {/* TODO(legal/compliance): reformular compromiso de soporte. */}
          <p className="text-base leading-7 text-[color:var(--site-navy-muted)]">
            Si necesitas asistencia adicional, contacta al equipo del proyecto con el detalle del flujo
            y capturas del error.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}
