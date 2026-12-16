// Hand-written mirrors of the Pydantic models in backend/models/*.py — keep in sync.

export type PlanStatus = "trial" | "premium" | "expired";

export interface ProfileUpdate {
  name: string;
  business_name: string;
  trade: string;
  nif: string;
  phone: string;
  address: string;
  city: string;
  postal_code: string;
  iban: string;
  default_vat: number;
  labor_rate: number;
  budget_validity_days: number;
  followup_days: number;
  followup_enabled: boolean;
}

export interface User extends ProfileUpdate {
  id: string;
  email: string;
  plan_status: PlanStatus;
  trial_ends_at: string;
  premium_since: string | null;
  created_at: string;
}

export interface MessageOut {
  message: string;
}

export interface ClientIn {
  name: string;
  nif: string;
  phone: string;
  email: string | null;
  address: string;
  notes: string;
}

export interface Client extends ClientIn {
  id: string;
  created_at: string;
}

export type BudgetStatus = "borrador" | "enviado" | "aceptado" | "rechazado" | "caducado";

export interface MaterialLine {
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
}

export interface ExtraCost {
  description: string;
  amount: number;
}

export interface BudgetIn {
  client_id: string;
  title: string;
  description: string;
  materials: MaterialLine[];
  labor_hours: number;
  labor_rate: number;
  additional_costs: ExtraCost[];
  discount_percent: number;
  vat_percent: number;
  issue_date: string;
  valid_until: string;
  notes: string;
}

export interface BudgetTotals {
  materials_total: number;
  labor_total: number;
  additional_total: number;
  subtotal: number;
  discount_amount: number;
  taxable_base: number;
  vat_amount: number;
  total: number;
}

export interface Budget extends BudgetIn {
  id: string;
  number: string;
  client_name: string;
  status: BudgetStatus;
  totals: BudgetTotals;
  share_token: string;
  sent_at: string | null;
  last_followup_at: string | null;
  followup_snoozed_until: string | null;
  service_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShareOut {
  pdf_url: string;
  whatsapp_url: string | null;
  message: string;
}

export interface FollowUp {
  budget_id: string;
  number: string;
  title: string;
  client_name: string;
  client_phone: string;
  total: number;
  sent_at: string;
  days_waiting: number;
  suggested_message: string;
  whatsapp_url: string | null;
}

export type ServiceStatus = "programado" | "en_curso" | "completado" | "cancelado";
export type PaymentStatus = "pendiente" | "cobrado";

export interface ServiceIn {
  client_id: string;
  description: string;
  date: string;
  time: string;
  materials: MaterialLine[];
  labor_amount: number;
  price: number;
  status: ServiceStatus;
  payment_status: PaymentStatus;
  paid_date: string | null;
  notes: string;
}

export interface Service extends ServiceIn {
  id: string;
  client_name: string;
  budget_id: string | null;
  materials_cost: number;
  created_at: string;
}

export interface ClientHistory {
  client: Client;
  budgets: Budget[];
  services: Service[];
  total_billed: number;
  total_pending: number;
}

export type ExpenseCategory =
  | "materiales"
  | "combustible"
  | "herramientas"
  | "vehiculo"
  | "cuota_autonomos"
  | "seguros"
  | "otros";

export interface ExpenseIn {
  concept: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  notes: string;
}

export interface Expense extends ExpenseIn {
  id: string;
  created_at: string;
}

export interface MonthPoint {
  month: string;
  income: number;
  expenses: number;
  profit: number;
}

export interface FinanceSummary {
  month: string;
  income: number;
  expenses: number;
  estimated_profit: number;
  pending_payments: number;
  billed: number;
  received_list: Service[];
  pending_list: Service[];
  expenses_list: Expense[];
  series: MonthPoint[];
  expenses_by_category: Record<string, number>;
}

export interface Activity {
  id: string;
  type: string;
  message: string;
  entity: string;
  entity_id: string;
  created_at: string;
}

export interface Dashboard {
  today: string;
  month_revenue: number;
  pending_payments: number;
  pending_payments_count: number;
  pending_budgets_count: number;
  pending_budgets_amount: number;
  completed_services_month: number;
  followups_count: number;
  upcoming_services: Service[];
  recent_activity: Activity[];
  clients_count: number;
  budgets_count: number;
  services_count: number;
}

export interface AIDraft {
  title: string;
  description: string;
  materials: MaterialLine[];
  labor_hours: number;
  notes: string;
}

export type MessagePurpose = "seguimiento" | "envio" | "aceptacion" | "recordatorio_pago" | "cita" | "libre";

export interface AIMessageIn {
  purpose: MessagePurpose;
  budget_id?: string | null;
  client_id?: string | null;
  instructions?: string;
}

export interface AIMessageOut {
  message: string;
}

export interface PlanOut {
  plan_status: PlanStatus;
  trial_ends_at: string;
  premium_since: string | null;
  /** Set once cancelled: Premium stays active until this date, then is not renewed. */
  cancel_at?: string | null;
  price: number;
  currency: string;
  mode: string;
}

export interface CheckoutOut {
  checkout_url: string;
  session_id: string;
}

export interface PaymentStatusOut {
  session_id: string;
  status: string;
  payment_status: string;
  plan_status: PlanStatus;
}
