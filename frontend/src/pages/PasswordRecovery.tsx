import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/AuthShell";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiPost } from "@/lib/api";
import { errMsg } from "@/lib/format";
import type { MessageOut } from "@/lib/types";
import { usePageMeta } from "@/lib/seo";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  usePageMeta("Recuperar contraseña · GestioFlow");
  const m = useMutation({
    mutationFn: () => apiPost<MessageOut>("/auth/forgot-password", { email }),
    onSuccess: (r) => setSent(r.message),
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <AuthShell title="Recupera tu contraseña" subtitle="Te enviaremos un enlace seguro a tu email." footer={<Link to="/login" className="font-semibold text-brand" data-testid="back-to-login-link">Volver a iniciar sesión</Link>}>
      {sent ? (
        <div className="flex items-start gap-3 rounded-xl bg-brand-light p-4 text-sm text-[#0E5442]" data-testid="forgot-success">
          <MailCheck className="size-5 shrink-0" />{sent}
        </div>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }} data-testid="forgot-form">
          <Field label="Email de tu cuenta" htmlFor="f-email">
            <Input id="f-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="forgot-email-input" />
          </Field>
          <Button type="submit" className="h-11 w-full" disabled={m.isPending} data-testid="forgot-submit-button">{m.isPending ? "Enviando…" : "Enviar enlace"}</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  usePageMeta("Nueva contraseña · GestioFlow");
  const m = useMutation({
    mutationFn: () => apiPost<MessageOut>("/auth/reset-password", { token, password }),
    onSuccess: (r) => { toast.success(r.message); nav("/login", { replace: true }); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast.error("Mínimo 8 caracteres");
    if (password !== confirm) return toast.error("Las contraseñas no coinciden");
    m.mutate();
  };
  return (
    <AuthShell title="Nueva contraseña" subtitle="Elige una contraseña segura para tu cuenta.">
      {!token ? (
        <p className="text-sm text-red-700" data-testid="reset-invalid">Enlace no válido. <Link to="/recuperar-contrasena" className="font-semibold text-brand">Solicita uno nuevo</Link>.</p>
      ) : (
        <form className="space-y-4" onSubmit={submit} data-testid="reset-form">
          <Field label="Nueva contraseña" htmlFor="rp-1"><Input id="rp-1" type="password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="reset-password-input" /></Field>
          <Field label="Repite la contraseña" htmlFor="rp-2"><Input id="rp-2" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} data-testid="reset-confirm-input" /></Field>
          <Button type="submit" className="h-11 w-full" disabled={m.isPending} data-testid="reset-submit-button">{m.isPending ? "Guardando…" : "Guardar contraseña"}</Button>
        </form>
      )}
    </AuthShell>
  );
}
