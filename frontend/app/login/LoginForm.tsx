"use client";

import { useState } from "react";
import { Button } from "@/app/ui/button";
import { Input } from "@/app/ui/input";
import { Label } from "@/app/ui/label";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/app/ui/alert";
import { useAuth } from "../context/AuthContext";
import { ApiStatusError } from "../lib/api";

interface LoginFormProps {
  onSuccess: (token: string) => void | Promise<void>;
}

function loginErrorMessage(error: unknown) {
  if (error instanceof ApiStatusError) {
    if ([400, 401, 403].includes(error.status)) {
      return "Revisa tu correo y contraseña e inténtalo de nuevo.";
    }
    if (error.status === 429) {
      return "Hiciste demasiados intentos. Espera unos minutos y vuelve a intentarlo.";
    }
  }
  if (error instanceof TypeError) {
    return "No pudimos conectar con AtenDynex. Revisa tu conexión e inténtalo de nuevo.";
  }
  return "Inténtalo de nuevo en unos minutos.";
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!username || !password) {
      setError("Completa tu correo y contraseña.");
      return;
    }
    setIsLoading(true);
    try {
      const accessToken = await login(username, password);
      await onSuccess(accessToken);
    } catch (err: unknown) {
      setError(loginErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <Alert variant="destructive" className="border-destructive/25 bg-destructive/5 py-4">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle className="font-semibold">No se pudo iniciar sesión</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="username">Correo electrónico</Label>
        <Input
          id="username"
          type="email"
          placeholder="usuario@universidad.edu"
          autoComplete="email"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          disabled={isLoading}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Contraseña</Label>
        </div>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
            disabled={isLoading}
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        La sesión se mantiene en este navegador hasta que cierres sesión o expire por seguridad.
      </p>

      <Button type="submit" className="w-full h-11 text-base" disabled={isLoading}>
        {isLoading ? "Iniciando sesión…" : "Iniciar sesión"}
      </Button>
    </form>
  );
}
