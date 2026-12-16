import { PublicPage } from "@/app/components/landing/PublicPage";

export default function PrivacidadPage() {
  return (
    <PublicPage
      label="Privacidad"
      title="Confidencialidad y protección de datos"
      description={
        <>
          AtenDynex incorpora controles orientados a apoyar el tratamiento de datos conforme a la Ley Orgánica de
          Protección de Datos Personales (LOPDP) del Ecuador; el cumplimiento depende del responsable, la
          configuración y el protocolo aplicable. Tratamos la información con finalidades legítimas, minimización
          de datos y transparencia.
        </>
      }
    >
      <section>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-semibold">Principios que aplicamos</h2>
            {/* TODO(legal/compliance): reescritura de lenguaje sobre recopilación y tratamiento. Ver TECH_DEBT.md */}
            <ul className="space-y-2 text-base leading-7 text-muted-foreground list-disc ps-5 marker:text-primary">
              <li>Finalidad y consentimiento informado para el análisis de atención.</li>
              <li>Minimización: recolectamos solo lo necesario para el aprendizaje.</li>
              <li>Transparencia: explicamos qué datos se usan y con qué fin.</li>
              <li>Exactitud y actualización de datos por parte del usuario.</li>
              <li>
                Conservación limitada y eliminación conforme a la política de retención y al procedimiento aplicable.
              </li>
            </ul>
          </div>
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-semibold">Datos y finalidad</h2>
            {/* TODO(legal/compliance): reescritura de lenguaje sobre recopilación y tratamiento. Ver TECH_DEBT.md */}
            <p className="text-base leading-7 text-muted-foreground">
              Procesamos métricas de atención, progreso académico y resultados de evaluaciones para
              generar, de forma agregada, recomendaciones y reportes. No almacenamos video continuo
              ni audio por defecto.
            </p>
            <ul className="space-y-2 text-base leading-7 text-muted-foreground list-disc ps-5 marker:text-primary">
              <li>Perfil: nombre, correo y preferencias.</li>
              <li>Sesión: tiempo de estudio, avances, evidencia observable agregada.</li>
              <li>Evaluaciones: calificaciones y retroalimentación.</li>
            </ul>
          </div>
        </div>
      </section>

      <section>
        <div className="bg-aten-bg-dark text-white rounded-xl p-6 sm:p-8 md:p-10 space-y-4">
          <h2 className="text-2xl font-semibold">Derechos del titular</h2>
          <p className="text-base leading-7 text-[color:var(--site-navy-muted)]">
            Puedes solicitar acceso, rectificación, eliminación o actualización de tus datos.
            También puedes revocar permisos de cámara y analítica desde la configuración.
          </p>
          <p className="text-base leading-7 text-[color:var(--site-navy-muted)]">
            {/* TODO(equipo/DPO): publicar el buzón oficial de privacidad cuando esté confirmado. */}
            Para consultas de privacidad, contacta al responsable del tratamiento de tu institución. El canal
            oficial del proyecto se publicará próximamente.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}
