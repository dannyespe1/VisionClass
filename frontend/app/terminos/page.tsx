import { PublicPage } from "@/app/components/landing/PublicPage";

export default function TerminosPage() {
  return (
    <PublicPage
      label="Términos de uso"
      title="Condiciones de uso del servicio"
      description={
        <>
          Estos términos definen las condiciones para el uso de AtenDynex por estudiantes,
          docentes e instituciones educativas.
        </>
      }
    >
      <section>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-semibold">Uso permitido</h2>
            {/* TODO(legal/compliance): reescritura de lenguaje sobre tratamiento y consentimiento. Ver TECH_DEBT.md */}
            <ul className="space-y-2 text-base leading-7 text-muted-foreground list-disc ps-5 marker:text-primary">
              <li>Acceso al contenido educativo y evaluaciones.</li>
              <li>Monitoreo de atención solo con consentimiento expreso.</li>
              <li>Uso interno institucional para mejora académica.</li>
              <li>Prohibición de uso malicioso o no autorizado.</li>
            </ul>
          </div>
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-semibold">Consentimiento y datos</h2>
            {/* TODO(legal/compliance): reescritura de lenguaje sobre tratamiento y consentimiento. Ver TECH_DEBT.md */}
            <p className="text-base leading-7 text-muted-foreground">
              El tratamiento asociado a la cámara solo se inicia cuando existe consentimiento informado vigente y el
              usuario activa la captura. El permiso técnico del navegador no sustituye dicho consentimiento. La
              institución es responsable de informar y validar el consentimiento de sus usuarios finales.
            </p>
            <ul className="space-y-2 text-base leading-7 text-muted-foreground list-disc ps-5 marker:text-primary">
              <li>Los datos se usan para personalizar el aprendizaje.</li>
              <li>
                Las métricas se comparten por rol (estudiante, docente, administrador, observador e investigador).
              </li>
              <li>El usuario puede revocar permisos en cualquier momento.</li>
            </ul>
          </div>
        </div>
      </section>

      <section>
        <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
          <h2 className="text-2xl font-semibold">Responsabilidades</h2>
          <div className="grid md:grid-cols-2 gap-6 text-base leading-7 text-muted-foreground">
            <div className="space-y-2">
              <p className="font-semibold text-foreground">Usuario</p>
              <ul className="list-disc ps-5 marker:text-primary space-y-1">
                <li>Proteger sus credenciales y accesos.</li>
                <li>Usar el servicio de forma legítima.</li>
                <li>Actualizar datos personales cuando sea necesario.</li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-foreground">Institución</p>
              {/* TODO(legal/compliance): reescritura de lenguaje sobre tratamiento y consentimiento. Ver TECH_DEBT.md */}
              <ul className="list-disc ps-5 marker:text-primary space-y-1">
                <li>Definir políticas internas de privacidad y uso.</li>
                <li>Garantizar el consentimiento de sus usuarios.</li>
                <li>Supervisar el uso de reportes y analítica.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
