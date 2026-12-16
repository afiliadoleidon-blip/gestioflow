import { ApiError } from "@/lib/api";
import type { BudgetStatus, ExpenseCategory, MaterialLine, ServiceStatus } from "@/lib/types";

const eurFmt = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });

export const eur = (n: number) => eurFmt.format(Number.isFinite(n) ? n : 0);

/** YYYY-MM-DD or ISO timestamp -> DD/MM/YYYY */
export function fmtDate(s: string | null | undefined): string {
  if (!s) return "—";
  const [y, m, d] = s.slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y}` : s;
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1] ?? m} ${y.slice(2)}`;
};

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Local calendar date for form defaults (server anchors KPI "today"). */
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function errMsg(e: unknown, fallback = "Ha ocurrido un error. Inténtalo de nuevo."): string {
  if (e instanceof ApiError) {
    const body = e.body as { detail?: unknown } | null;
    const detail = body?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length) {
      const first = detail[0] as { loc?: string[]; msg?: string };
      const field = first.loc?.[first.loc.length - 1];
      return `Revisa el campo «${field ?? "formulario"}»: ${first.msg ?? "valor no válido"}`;
    }
    if (e.status >= 500) return "El servidor no está disponible ahora mismo.";
  }
  if (e instanceof TypeError) return "Sin conexión con el servidor.";
  return fallback;
}

export const BUDGET_STATUS: Record<BudgetStatus, { label: string; cls: string }> = {
  borrador: { label: "Borrador", cls: "bg-[#F3F5F5] text-[#4B615E] border-[#E2E8E6]" },
  enviado: { label: "Enviado", cls: "bg-[#E0F2FE] text-[#075985] border-[#BAE6FD]" },
  aceptado: { label: "Aceptado", cls: "bg-[#DDF2E9] text-[#0E5442] border-[#BFE6D5]" },
  rechazado: { label: "Rechazado", cls: "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]" },
  caducado: { label: "Caducado", cls: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]" },
};

export const SERVICE_STATUS: Record<ServiceStatus, { label: string; cls: string }> = {
  programado: { label: "Programado", cls: "bg-[#E0F2FE] text-[#075985] border-[#BAE6FD]" },
  en_curso: { label: "En curso", cls: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]" },
  completado: { label: "Completado", cls: "bg-[#DDF2E9] text-[#0E5442] border-[#BFE6D5]" },
  cancelado: { label: "Cancelado", cls: "bg-[#F3F5F5] text-[#4B615E] border-[#E2E8E6]" },
};

export const EXPENSE_CATEGORY: Record<ExpenseCategory, string> = {
  materiales: "Materiales",
  combustible: "Combustible",
  herramientas: "Herramientas",
  vehiculo: "Vehículo",
  cuota_autonomos: "Cuota de autónomos",
  seguros: "Seguros",
  otros: "Otros",
};

export const materialsTotal = (m: MaterialLine[]) => m.reduce((s, x) => s + (x.quantity || 0) * (x.unit_price || 0), 0);

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
