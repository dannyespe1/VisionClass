import { useState, type ReactNode } from "react";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import { AlertCircle, Camera, Database, FlaskConical, Shield } from "lucide-react";
import type { ConsentStatus } from "../lib/consent";

interface CameraPermissionModalProps {
  onAllow: (settings: PermissionSettings) => void | Promise<void>;
  onDeny: () => void | Promise<void>;
  consentStatus: ConsentStatus | null;
  researchSessionRequired?: boolean;
  cameraError?: string | null;
  sessionError?: string | null;
  sessionReady?: boolean;
  sessionPreparing?: boolean;
  submitting?: boolean;
}

export interface PermissionSettings {
  enableCamera: boolean;
  enableAttentionTracking: boolean;
  saveAnalytics: boolean;
  shareWithInstructor: false;
  researchUse: boolean;
}

export function CameraPermissionModal({
  onAllow,
  onDeny,
  consentStatus,
  researchSessionRequired = false,
  cameraError = null,
  sessionError = null,
  sessionReady = true,
  sessionPreparing = false,
  submitting = false,
}: CameraPermissionModalProps) {
  const currentChoice = (purpose: "local_processing" | "derived_persistence" | "research") =>
    Boolean(consentStatus?.purposes?.[purpose]?.granted);
  const [localProcessing, setLocalProcessing] = useState(() => currentChoice("local_processing"));
  const [derivedPersistence, setDerivedPersistence] = useState(() => currentChoice("derived_persistence"));
  const [researchUse, setResearchUse] = useState(() => currentChoice("research"));
  const consentTextApproved = Boolean(consentStatus?.enabled && consentStatus.text_approved);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-card">
        <div className="border-b p-8">
          <div className="mb-3 flex items-center gap-3">
            <Camera className="h-8 w-8 text-primary" />
            <h2 className="text-2xl">AtenDynex | Cámara y datos derivados</h2>
          </div>
          <div className={`rounded-xl border p-4 text-sm ${consentTextApproved ? "border-success/30 bg-success/10 text-foreground" : "border-warning/30 bg-warning/10 text-foreground"}`}>
            <p className="font-semibold">
              {consentTextApproved
                ? "Consentimiento aprobado · Versión AtenDynex"
                : "CONSENTIMIENTO NO DISPONIBLE — NO SE HABILITARÁ LA CÁMARA"}
            </p>
            {consentTextApproved && (
              <p className="mb-2 text-xs text-muted-foreground">
                Identificador de versión: {consentStatus?.current_version}
              </p>
            )}
            <p>{researchSessionRequired
              ? "Esta sesión de investigación requiere cámara y calibración. Puedes retirarte sin continuar la sesión."
              : "La cámara es opcional. Puedes cursar y realizar las actividades sin activarla."}</p>
          </div>
        </div>
        <div className="space-y-4 p-8">
          <ConsentChoice icon={<Camera className="h-5 w-5" />} title="Procesamiento local de cámara" description="Procesa temporalmente la imagen para obtener señales observables. En el modo predeterminado no se transmiten ni persisten imágenes ni video; el procesamiento es local." checked={localProcessing} onChange={setLocalProcessing} />
          <ConsentChoice icon={<Database className="h-5 w-5" />} title="Guardar datos derivados" description="Persiste eventos y métricas derivados. El acceso docente se limita a evidencia agregada cuando el protocolo lo autoriza." checked={derivedPersistence} onChange={setDerivedPersistence} />
          <ConsentChoice icon={<FlaskConical className="h-5 w-5" />} title="Uso para investigación" description="Finalidad independiente y opcional. Rechazarla no impide cursar." checked={researchUse} onChange={setResearchUse} />
          <div className="flex items-start gap-2 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
            <Shield className="mt-0.5 h-5 w-5 shrink-0" />
            <p>En el modo predeterminado no se transmiten ni persisten imágenes ni video. El acceso docente se limita a evidencia agregada cuando el protocolo lo autoriza. Puedes revocar el consentimiento para detener la captura.</p>
          </div>
          {localProcessing !== derivedPersistence && <div className="flex items-start gap-2 text-sm text-warning"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><p>La captura requiere ambas finalidades.</p></div>}
          {cameraError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{cameraError} Revisa el permiso del navegador y vuelve a intentarlo.</p>
            </div>
          )}
          {researchSessionRequired && !sessionReady && (
            <div role={sessionError ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border p-4 text-sm ${sessionError ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-secondary/30 bg-secondary/10 text-foreground"}`}>
              <Shield className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{sessionError || (sessionPreparing
                ? "Preparando la sesión de investigación. La calibración se habilitará cuando el servidor confirme la sesión."
                : "No existe una sesión de investigación preparada. Sal de la sesión y vuelve a ingresar para reintentarlo.")}</p>
            </div>
          )}
        </div>
        <div className="flex gap-3 border-t bg-muted p-8">
          <Button variant="outline" className="flex-1" onClick={onDeny} disabled={submitting}>
            {researchSessionRequired ? "Salir de la sesión" : "Continuar sin cámara"}
          </Button>
          <Button className="flex-1" disabled={submitting || !consentTextApproved || !localProcessing || !derivedPersistence || (researchSessionRequired && (!researchUse || !sessionReady))} onClick={() => onAllow({ enableCamera: true, enableAttentionTracking: true, saveAnalytics: true, shareWithInstructor: false, researchUse })}>
            {submitting ? "Validando…" : researchSessionRequired && !sessionReady ? "Preparando sesión…" : "Registrar y continuar a calibración"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ConsentChoice({ icon, title, description, checked, onChange }: { icon: ReactNode; title: string; description: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <div className="flex items-center justify-between gap-4 rounded-xl bg-muted p-4"><div className="flex gap-3"><span className="mt-0.5 text-primary">{icon}</span><div><p>{title}</p><p className="text-sm text-muted-foreground">{description}</p></div></div><Switch checked={checked} onCheckedChange={onChange} /></div>;
}
