import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { AuthShell } from "@/components/AuthShell";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { apiPost } from "@/lib/api";
import { errMsg } from "@/lib/format";
import { beginSession } from "@/lib/session";
import { usePageMeta } from "@/lib/seo";
import type { User } from "@/lib/types";

export default function Register() {
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", business_name: "", email: "", password: "" });
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState("");
  usePageMeta("Crear cuenta gratis · GestioFlow", "Crea tu cuenta de GestioFlow y prueba gratis 14 días la gestión de clientes, presupuestos y agenda para tu negocio de servicios.", "/registro");

  const reg = useMutation({
    mutationFn: () => apiPost<User>("/auth/register", { ...form, accept_terms: accept }),
    onSuccess: () => {
      beginSession();
      toast.success("¡Cuenta creada! Tu prueba gratuita de 14 días ha empezado.");
      nav("/panel", { replace: true });
    },
    onError: (e) => setError(errMsg(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.name.trim().length < 2) return setError("Indica tu nombre");
    if (form.password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres");
    if (!accept) return setError("Debes aceptar la política de privacidad");
    reg.mutate();
  };
  const bind = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <AuthShell title="Crea tu cuenta" subtitle="14 días gratis. Sin tarjeta. Cancela cuando quieras." footer={<>¿Ya tienes cuenta? <Link to="/login" className="font-semibold text-brand" data-testid="go-login-link">Inicia sesión</Link></>}>
      <form className="space-y-4" onSubmit={submit} data-testid="register-form">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tu nombre *" htmlFor="r-name"><Input id="r-name" autoComplete="name" {...bind("name")} data-testid="register-name-input" /></Field>
          <Field label="Nombre comercial" htmlFor="r-biz"><Input id="r-biz" placeholder="Electricidad García" {...bind("business_name")} data-testid="register-business-input" /></Field>
        </div>
        <Field label="Email *" htmlFor="r-email"><Input id="r-email" type="email" autoComplete="email" required {...bind("email")} data-testid="register-email-input" /></Field>
        <Field label="Contraseña *" htmlFor="r-pass" hint="Mínimo 8 caracteres."><Input id="r-pass" type="password" autoComplete="new-password" {...bind("password")} data-testid="register-password-input" /></Field>
        <label className="flex items-start gap-2.5 text-sm text-ink-muted">
          <Checkbox checked={accept} onCheckedChange={(v) => setAccept(!!v)} className="mt-0.5" data-testid="register-terms-checkbox" />
          <span>Acepto la política de privacidad y el tratamiento de mis datos conforme al RGPD para la prestación del servicio. Puedo exportar o eliminar mis datos en cualquier momento.</span>
        </label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="register-error">{error}</p>}
        <Button type="submit" className="h-11 w-full text-base active:scale-[0.98]" disabled={reg.isPending} data-testid="register-submit-button">
          {reg.isPending ? "Creando cuenta…" : "Empezar prueba gratuita"}
        </Button>
      </form>
    </AuthShell>
  );
}
