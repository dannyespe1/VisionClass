"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoginForm } from "@/app/login/LoginForm";
import { Eye, Waypoints, Shield, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/app/ui/button";
import { apiFetch } from "@/app/lib/api";
import { useAuth } from "@/app/context/AuthContext";
import { roleRoute } from "@/app/lib/role-route.mjs";
import Image from "next/image";

type LoginProfile = {
  role: string;
  is_staff: boolean;
  is_superuser: boolean;
};

export function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setTokenValue } = useAuth();
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [oauthLoading, setOauthLoading] = useState(false);
  const oauthStartedRef = useRef(false);
  const [redirectUri, setRedirectUri] = useState("");
  const [googleAuthUrl, setGoogleAuthUrl] = useState("");

  const handleBack = () => {
    router.push("/");
  };

  const routeByRole = useCallback(async (accessToken: string) => {
    const profile = await apiFetch<LoginProfile>(
      "/api/me/",
      {},
      accessToken
    );
    router.push(roleRoute(profile));
  }, [router]);

  const handleLogin = async (accessToken: string) => {
    await routeByRole(accessToken);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const resolvedRedirect = process.env.NEXT_PUBLIC_GOOGLE_REDIRECT_URI || `${window.location.origin}/login`;
      setRedirectUri(resolvedRedirect);
      const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
      
      if (!clientId) {
        console.warn("⚠️ NEXT_PUBLIC_GOOGLE_CLIENT_ID no configurado. OAuth deshabilitado.");
        setOauthError("El acceso con Google no está configurado en este entorno. Usa tu correo y contraseña.");
        return;
      }
      
      if (!resolvedRedirect) {
        console.error("❌ NEXT_PUBLIC_GOOGLE_REDIRECT_URI no configurado");
        setOauthError("La configuración del acceso con Google está incompleta.");
        return;
      }
      
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: resolvedRedirect,
        response_type: "code",
        scope: "openid email profile",
        access_type: "online",
        prompt: "consent",
      });
      
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
      setGoogleAuthUrl(authUrl);
    } catch (error) {
      console.error("❌ Error configurando Google OAuth:", error);
      setOauthError("No se pudo preparar el acceso con Google.");
    }
  }, []);

  useEffect(() => {
    const code = searchParams.get("code");
    if (!code || oauthLoading || !redirectUri || oauthStartedRef.current) return;

    const runOauth = async () => {
      oauthStartedRef.current = true;
      setOauthLoading(true);
      setOauthError(null);
      try {
        const data = await apiFetch<{ access: string; refresh: string }>("/api/auth/google/", {
          suppressErrorBody: true,
          method: "POST",
          body: JSON.stringify({ code, redirect_uri: redirectUri }),
        });
        setTokenValue(data.access);
        await routeByRole(data.access);
      } catch {
        setOauthError("No pudimos iniciar sesión con Google. Vuelve a abrir la página de acceso para intentarlo de nuevo o usa tu correo y contraseña.");
      } finally {
        setOauthLoading(false);
      }
    };

    runOauth();
  }, [oauthLoading, redirectUri, routeByRole, searchParams, setTokenValue]);

  return (
    <div className="min-h-screen flex bg-slate-50 lg:bg-white">
      <main id="contenido-principal" className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8 lg:p-0 lg:shadow-none lg:ring-0">
          <button
            type="button"
            onClick={handleBack}
            className="flex items-center gap-2 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Volver al inicio
          </button>

          <div className="mb-8">
            <div className="flex items-center gap-2 mb-6">
              <Image
                src="/brand/atendynex-logo.svg"
                alt="AtenDynex"
                width={160}
                height={32}
                className="h-8 w-40 object-contain"
                priority
              />
            </div>

            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 mb-2">Bienvenido</h1>
            <p className="text-slate-600">Accede a tu plataforma educativa con procesamiento local de señales visuales.</p>
          </div>

          {searchParams.get("sesion") === "expirada" && (
            <div role="status" className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Tu sesión expiró o se cerró. Vuelve a iniciar sesión para continuar.
            </div>
          )}

          <LoginForm onSuccess={handleLogin} />

          <div className="mt-6 space-y-3">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
              <span className="text-xs uppercase tracking-[0.25em] text-slate-500">o</span>
              <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full h-12 rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-gray-50 hover:shadow-md disabled:opacity-50"
              disabled={!googleAuthUrl || oauthLoading}
              onClick={() => {
                if (!googleAuthUrl) {
                  setOauthError("El acceso con Google no está configurado en este entorno.");
                  return;
                }
                window.location.href = googleAuthUrl;
              }}
              title={!googleAuthUrl ? "Acceso con Google no configurado" : "Continuar con Google"}
            >
              <div className="flex items-center justify-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
                  <Image src="/google-new.svg" alt="" width={20} height={20} className="h-5 w-5" />
                </span>
                <span>{oauthLoading ? "Conectando con Google..." : "Continuar con Google"}</span>
              </div>
            </Button>
            {oauthError && (
              <div role="status" className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
                {oauthError}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-sm text-slate-600 text-center">
              ¿No tienes una cuenta?{" "}
              <Link href="/#contacto" className="font-medium text-indigo-700 underline-offset-4 hover:underline">
                Contacta con tu institución
              </Link>
            </p>
            <p className="mt-3 text-xs text-slate-500 text-center">
              Al continuar aceptas los{" "}
              <Link href="/terminos" className="underline underline-offset-2 hover:text-slate-700">términos de uso</Link> y la{" "}
              <Link href="/privacidad" className="underline underline-offset-2 hover:text-slate-700">política de privacidad</Link>.
            </p>
          </div>
        </div>
      </main>

      <aside className="hidden lg:flex flex-1 bg-gradient-to-br from-indigo-700 via-indigo-600 to-slate-900 p-12 xl:p-16 flex-col justify-center text-white relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:24px_24px]"
          aria-hidden="true"
        />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-cyan-400/30 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 max-w-lg">
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-200">Antes de empezar</p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">Tu sesión en 3 pasos</h2>
          <p className="mt-3 mb-8 text-indigo-100">
            Después de iniciar sesión, el curso te guiará. Ten esto listo para avanzar sin repetir la calibración.
          </p>
          <ol className="space-y-4">
            {[
              { icon: Shield, title: "Acepta el consentimiento", text: "Lee las finalidades y autoriza el uso local de la cámara." },
              { icon: Eye, title: "Calibra con buena luz", text: "Luz de frente, rostro centrado y cabeza quieta; mueve solo los ojos." },
              { icon: Waypoints, title: "Sigue tu curso", text: "Lecturas, videos y evaluación. La imagen se procesa en tu navegador." },
            ].map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="flex items-start gap-4 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-sm">
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-cyan-300 text-[0.65rem] font-bold text-indigo-900">
                    {index + 1}
                  </span>
                </span>
                <div>
                  <h3 className="text-base font-semibold">{title}</h3>
                  <p className="mt-0.5 text-sm text-indigo-100">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href="/#preparacion"
            className="mt-8 inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Ver la guía completa de preparación →
          </Link>
          <p className="mt-6 text-xs text-indigo-200/80">
            Evidencia observable, no medición directa de la atención. Resultados sujetos a revisión humana.
          </p>
        </div>

        {/* TODO(pr-branding): agregar testimonio verificado con autorización escrita */}
      </aside>
    </div>
  );
}
