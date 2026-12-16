import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { AuthShell } from "@/components/AuthShell";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiPost } from "@/lib/api";
import { errMsg } from "@/lib/format";
import { beginSession } from "@/lib/session";
import { usePageMeta } from "@/lib/seo";
import type { User } from "@/lib/types";

export default function Login() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  usePageMeta("Iniciar sesión · GestioFlow", "Accede a GestioFlow, el programa de gestión para autónomos y profesionales de servicios.", "/login");

  const login = useMutation({
    mutationFn: () => apiPost<User>("/auth/login", { email, password }),
    onSuccess: (u) => {
      beginSession();
      toast.success(`Hola, ${u.name.split(" ")[0]}`);
      const next = params.get("next");
      nav(next && next.startsWith("/") ? next : "/panel", { replace: true });
    },
    onError: (e) => setError(errMsg(e)),
  });

  return (
    <AuthShell title="Inicia sesión" subtitle="Accede a tu panel de GestioFlow." footer={<>¿No tienes cuenta? <Link to="/registro" className="font-semibold text-brand" data-testid="go-register-link">Prueba gratis 14 días</Link></>}>
      <form
        className="space-y-4"
        onSubmit={(e) => { e.preventDefault(); setError(""); login.mutate(); }}
        data-testid="login-form"
      >
        <Field label="Email" htmlFor="l-email">
          <Input id="l-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="login-email-input" />
        </Field>
        <Field label="Contraseña" htmlFor="l-pass">
          <Input id="l-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="login-password-input" />
        </Field>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="login-error">{error}</p>}
        <Button type="submit" className="h-11 w-full text-base active:scale-[0.98]" disabled={login.isPending} data-testid="login-submit-button">
          {login.isPending ? "Entrando…" : "Entrar"}
        </Button>
        <div className="text-center">
          <Link to="/recuperar-contrasena" className="text-sm font-medium text-brand" data-testid="forgot-password-link">¿Has olvidado tu contraseña?</Link>
        </div>
      </form>
    </AuthShell>
  );
}
