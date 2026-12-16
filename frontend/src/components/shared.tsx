import type { ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { BUDGET_STATUS, SERVICE_STATUS } from "@/lib/format";
import type { BudgetStatus, ServiceStatus } from "@/lib/types";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#16866A" />
      <path d="M43 22.5A14 14 0 1 0 46 33H33" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="45.5" cy="21" r="3.5" fill="#DDF2E9" />
    </svg>
  );
}

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)} data-testid="brand-logo">
      <LogoMark />
      <span className={cn("font-heading text-lg font-bold tracking-tight", light ? "text-white" : "text-ink")}>
        Gestio<span className={light ? "text-brand-light" : "text-brand"}>Flow</span>
      </span>
    </div>
  );
}

export function BudgetBadge({ status, testId }: { status: BudgetStatus; testId?: string }) {
  const s = BUDGET_STATUS[status];
  return (
    <span data-testid={testId} className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", s.cls)}>
      {s.label}
    </span>
  );
}

export function ServiceBadge({ status, testId }: { status: ServiceStatus; testId?: string }) {
  const s = SERVICE_STATUS[status];
  return (
    <span data-testid={testId} className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", s.cls)}>
      {s.label}
    </span>
  );
}

export function PaidBadge({ paid, testId }: { paid: boolean; testId?: string }) {
  return (
    <span
      data-testid={testId}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        paid ? "border-[#BFE6D5] bg-[#DDF2E9] text-[#0E5442]" : "border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]",
      )}
    >
      {paid ? "Cobrado" : "Pendiente de cobro"}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="page-title">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center" data-testid="empty-state">
      <div className="mb-3 grid size-12 place-items-center rounded-full bg-brand-light text-brand">{icon}</div>
      <p className="font-heading font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">{label}</label>
      {children}
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function NativeSelect({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "h-10 w-full rounded-lg border border-input bg-white px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30",
        className,
      )}
    >
      {children}
    </select>
  );
}

export function StatCard({ label, value, hint, icon, tone = "light", testId }: {
  label: string; value: string; hint?: string; icon: ReactNode; tone?: "light" | "dark" | "brand"; testId?: string;
}) {
  const tones = {
    light: "bg-white text-ink border-line",
    dark: "bg-brand-dark text-white border-brand-dark",
    brand: "bg-brand-light text-ink border-[#BFE6D5]",
  };
  return (
    <div className={cn("rounded-2xl border p-4 shadow-[0_1px_2px_rgba(16,45,42,0.04)] sm:p-5", tones[tone])} data-testid={testId}>
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-xs font-semibold uppercase tracking-[0.12em]", tone === "dark" ? "text-brand-light" : "text-ink-muted")}>{label}</p>
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", tone === "dark" ? "bg-white/10 text-brand-light" : "bg-brand-subtle text-brand")}>{icon}</span>
      </div>
      <p className="tabular mt-3 font-heading text-2xl font-bold sm:text-[28px]" data-testid={testId ? `${testId}-value` : undefined}>{value}</p>
      {hint && <p className={cn("mt-1 text-xs", tone === "dark" ? "text-brand-light/80" : "text-ink-muted")}>{hint}</p>}
    </div>
  );
}

export function Panel({ title, action, children, className, testId }: { title?: string; action?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <section className={cn("rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(16,45,42,0.04)] sm:p-5", className)} data-testid={testId}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="font-heading text-base font-semibold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
