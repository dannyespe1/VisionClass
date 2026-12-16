import { PublicPage } from "@/app/components/landing/PublicPage";

export default function SeguridadPage() {
  return (
    <PublicPage
      label="Seguridad"
      title="Controles de seguridad de la plataforma"
      description={
        <>
          Nuestra infraestructura prioriza la confidencialidad, integridad y disponibilidad de la
          información académica, alineada a buenas prácticas de seguridad.
        </>
      }
    >
      <section>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-semibold">Seguridad técnica</h2>
            {/* TODO(legal/compliance): reescritura de garantías técnicas. Ver TECH_DEBT.md */}
            <ul className="space-y-2 text-base leading-7 text-muted-foreground list-disc ps-5 marker:text-primary">
              <li>Cifrado en tránsito entre cliente, backend y servicio ML.</li>
              <li>Autenticación JWT y control de acceso por roles.</li>
              <li>Registro de actividad y trazabilidad de acciones.</li>
              <li>Protección de endpoints críticos y validación de datos.</li>
            </ul>
          </div>
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-semibold">Operación segura</h2>
            {/* TODO(legal/compliance): reescritura de garantías técnicas. Ver TECH_DEBT.md */}
            <ul className="space-y-2 text-base leading-7 text-muted-foreground list-disc ps-5 marker:text-primary">
              <li>Retención limitada de datos y borrado seguro.</li>
              <li>Backups controlados y restauración planificada.</li>
              <li>Monitoreo de disponibilidad y alertas preventivas.</li>
              <li>Separación de entornos y configuración por permisos.</li>
            </ul>
          </div>
        </div>
      </section>

      <section>
        <div className="bg-aten-bg-dark text-white rounded-xl p-6 sm:p-8 md:p-10 space-y-4">
          <h2 className="text-2xl font-semibold">Compromiso continuo</h2>
          {/* TODO(legal/compliance): reescritura de garantías técnicas. Ver TECH_DEBT.md */}
          <p className="text-base leading-7 text-[color:var(--site-navy-muted)]">
            Actualizamos controles y políticas para mantener el cumplimiento normativo y
            reducir riesgos operativos. Recomendamos mantener credenciales seguras y
            revisar los permisos periódicamente.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}
