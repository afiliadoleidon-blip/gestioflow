# GestioFlow — living spec

SaaS para autónomos y pequeñas empresas de servicios en España (electricistas, fontaneros, climatización, instaladores, mantenimiento). Marca: GestioFlow · dominio oficial https://gestioflow.app. UI 100% en español (es-ES), € y DD/MM/AAAA. Mensaje principal: "Tu negocio de servicios, bajo control."

## Public pages / SEO
/ (landing: hero, beneficios, cómo funciona, profesiones, precios, FAQ), /precios (plan + condiciones), /login, /registro. Per-page title/description/canonical via `usePageMeta` (src/lib/seo.ts). robots.txt + sitemap.xml in frontend/public. App pages are noindex.

## Links handed out (PDF share, password reset)
`app_base_url(request)` in backend/lib/common.py: uses browser Origin/Referer only if it EXACTLY matches ALLOWED_APP_ORIGINS (.env), else PUBLIC_APP_URL=https://gestioflow.app.

## Onboarding
Dashboard "Primeros pasos" checklist (cliente, presupuesto, servicio en agenda, consultar panel) from /api/dashboard clients_count/budgets_count/services_count; dismiss stored in localStorage per user.

## Agenda
/servicios default filter "Próximos" = programado/en_curso from today, grouped by day (Hoy, Mañana, …).

## Profile
`trade` (actividad) field in profile; used by AI prompts (generic, multi-trade).

## Stack
FastAPI (backend/routers/*, models/*) + Mongo (motor) · React 19 + Vite + Tailwind v4 + shadcn (base-ui). All routes under /api.

## Auth
- Email + password (bcrypt). JWT in httpOnly cookie `sf_session` (Secure, SameSite=Lax, 7 days).
- /api/auth/register (requires accept_terms=true), /login, /logout, /me, /forgot-password (Resend email with 1h single-use link -> /restablecer-contrasena?token=), /reset-password, /profile (PUT), /change-password.
- GDPR: GET /api/account/export (JSON), DELETE /api/account {password}.
- Every collection carries `user_id`; every query filters by it (tenant isolation). Public endpoint only: GET /api/public/budgets/{share_token}/pdf (random token).

## Plans
- New user: plan "trial", 14 days (`trial_ends_at`). plan_status = premium | trial | expired.
- AI endpoints require trial or premium (402 if expired).
- Premium 19,90 €/mes via Stripe Checkout (claimable sandbox, TEST mode). /api/billing/plan, /billing/checkout, /billing/status/{session_id} (polls Stripe & activates), /billing/cancel, webhook /api/stripe/webhook. Catalog: `python backend/setup_stripe.py` (lookup_key serviceflow_premium_monthly).

## Data model (collections)
- users: profile + business data (nif, address, iban), defaults (default_vat, labor_rate, budget_validity_days), followup_days, followup_enabled, budget_seq.
- clients: name, nif, phone, email, address, notes.
- budgets: number P-YYYY-NNNN, client_id/client_name, title, description, materials[{description,quantity,unit,unit_price}], labor_hours, labor_rate, additional_costs[{description,amount}], discount_percent, vat_percent, issue_date, valid_until, notes, status (borrador|enviado|aceptado|rechazado|caducado), totals (server computed), share_token, sent_at, last_followup_at, followup_snoozed_until, service_id.
  - status "enviado" sets sent_at. "enviado" past valid_until auto -> "caducado".
- services: client, description, date, time, materials, labor_amount, price, status (programado|en_curso|completado|cancelado), payment_status (pendiente|cobrado), paid_date, notes, budget_id.
- expenses: concept, category, amount, date.
- activity: event log for dashboard. ai_requests: AI log. payment_transactions. password_resets.

## Finance rules
- Income (month) = services cobrado with paid_date in month. Pending payments = services completado + pendiente.
- Estimated profit = income − expenses (month). Series = last 6 months.

## Follow-up
GET /api/followups: budgets status enviado with sent_at older than user.followup_days and not snoozed. Each has suggested Spanish message + wa.me link. POST /api/budgets/{id}/followup-done snoozes for followup_days. Bell badge in header + dashboard panel.

## AI (Gemini 3 Flash via Emergent LLM key)
POST /api/ai/budget-draft {description} -> {title, description, materials, labor_hours, notes}. POST /api/ai/message {purpose, budget_id?, client_id?, instructions?} -> {message}. Voice = browser Web Speech API (es-ES).

## Sharing
PDF: GET /api/budgets/{id}/pdf (auth) and public share link. WhatsApp: wa.me link with message + public PDF link. Email: POST /api/budgets/{id}/send-email (Resend, recipient = client email from DB).

## Frontend routes
/, /login, /registro, /recuperar-contrasena, /restablecer-contrasena, /panel, /clientes, /clientes/:id, /presupuestos, /presupuestos/nuevo (accepts ?cliente= and router state draft), /presupuestos/:id, /presupuestos/:id/editar, /servicios (?nuevo=1), /finanzas, /asistente, /seguimiento, /ajustes (?tab=negocio|preferencias|plan|cuenta), /pago/exito, /pago/cancelado.

## Seed
No customer data is seeded (real users create their own). Test account: see memory/test_credentials.md.
