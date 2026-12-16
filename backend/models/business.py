from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

DATE_PATTERN = r"^\d{4}-\d{2}-\d{2}$"


# ---------- Clients ----------
class ClientIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    nif: str = Field(default="", max_length=20)
    phone: str = Field(default="", max_length=30)
    email: Optional[EmailStr] = None
    address: str = Field(default="", max_length=200)
    notes: str = Field(default="", max_length=1000)

    @field_validator("email", mode="before")
    @classmethod
    def empty_email(cls, v):
        return v or None


class Client(ClientIn):
    id: str
    created_at: str


# ---------- Budgets ----------
BudgetStatus = Literal["borrador", "enviado", "aceptado", "rechazado", "caducado"]


class MaterialLine(BaseModel):
    description: str = Field(min_length=1, max_length=200)
    quantity: float = Field(ge=0, le=100000)
    unit: str = Field(default="ud", max_length=10)
    unit_price: float = Field(ge=0, le=1000000)


class ExtraCost(BaseModel):
    description: str = Field(min_length=1, max_length=200)
    amount: float = Field(ge=0, le=1000000)


class BudgetIn(BaseModel):
    client_id: str
    title: str = Field(min_length=2, max_length=150)
    description: str = Field(default="", max_length=3000)
    materials: List[MaterialLine] = []
    labor_hours: float = Field(default=0, ge=0, le=10000)
    labor_rate: float = Field(default=0, ge=0, le=1000)
    additional_costs: List[ExtraCost] = []
    discount_percent: float = Field(default=0, ge=0, le=100)
    vat_percent: float = Field(default=21, ge=0, le=100)
    issue_date: str = Field(pattern=DATE_PATTERN)
    valid_until: str = Field(pattern=DATE_PATTERN)
    notes: str = Field(default="", max_length=2000)


class BudgetTotals(BaseModel):
    materials_total: float
    labor_total: float
    additional_total: float
    subtotal: float
    discount_amount: float
    taxable_base: float
    vat_amount: float
    total: float


class Budget(BudgetIn):
    id: str
    number: str
    client_name: str
    status: BudgetStatus
    totals: BudgetTotals
    share_token: str
    sent_at: Optional[str] = None
    last_followup_at: Optional[str] = None
    followup_snoozed_until: Optional[str] = None
    service_id: Optional[str] = None
    created_at: str
    updated_at: str


class BudgetStatusIn(BaseModel):
    status: BudgetStatus


class ShareOut(BaseModel):
    pdf_url: str
    whatsapp_url: Optional[str] = None
    message: str


class FollowUp(BaseModel):
    budget_id: str
    number: str
    title: str
    client_name: str
    client_phone: str
    total: float
    sent_at: str
    days_waiting: int
    suggested_message: str
    whatsapp_url: Optional[str] = None


def r2(x: float) -> float:
    return round(x + 1e-9, 2)


def compute_totals(b: BudgetIn) -> BudgetTotals:
    materials = sum(m.quantity * m.unit_price for m in b.materials)
    labor = b.labor_hours * b.labor_rate
    additional = sum(c.amount for c in b.additional_costs)
    subtotal = materials + labor + additional
    discount = subtotal * b.discount_percent / 100
    base = subtotal - discount
    vat = base * b.vat_percent / 100
    return BudgetTotals(
        materials_total=r2(materials), labor_total=r2(labor), additional_total=r2(additional),
        subtotal=r2(subtotal), discount_amount=r2(discount), taxable_base=r2(base),
        vat_amount=r2(vat), total=r2(base + vat),
    )


# ---------- Services ----------
ServiceStatus = Literal["programado", "en_curso", "completado", "cancelado"]
PaymentStatus = Literal["pendiente", "cobrado"]


class ServiceIn(BaseModel):
    client_id: str
    description: str = Field(min_length=2, max_length=2000)
    date: str = Field(pattern=DATE_PATTERN)
    time: str = Field(default="", max_length=5)
    materials: List[MaterialLine] = []
    labor_amount: float = Field(default=0, ge=0, le=1000000)
    price: float = Field(ge=0, le=1000000)
    status: ServiceStatus = "programado"
    payment_status: PaymentStatus = "pendiente"
    paid_date: Optional[str] = Field(default=None, pattern=DATE_PATTERN)
    notes: str = Field(default="", max_length=2000)

    @field_validator("paid_date", mode="before")
    @classmethod
    def empty_paid(cls, v):
        return v or None


class Service(ServiceIn):
    id: str
    client_name: str
    budget_id: Optional[str] = None
    materials_cost: float
    created_at: str


class PaymentIn(BaseModel):
    payment_status: PaymentStatus
    paid_date: Optional[str] = Field(default=None, pattern=DATE_PATTERN)


# ---------- Finance ----------
ExpenseCategory = Literal["materiales", "combustible", "herramientas", "vehiculo", "cuota_autonomos", "seguros", "otros"]


class ExpenseIn(BaseModel):
    concept: str = Field(min_length=2, max_length=200)
    category: ExpenseCategory = "materiales"
    amount: float = Field(gt=0, le=1000000)
    date: str = Field(pattern=DATE_PATTERN)
    notes: str = Field(default="", max_length=500)


class Expense(ExpenseIn):
    id: str
    created_at: str


class MonthPoint(BaseModel):
    month: str
    income: float
    expenses: float
    profit: float


class FinanceSummary(BaseModel):
    month: str
    income: float
    expenses: float
    estimated_profit: float
    pending_payments: float
    billed: float
    received_list: List[Service]
    pending_list: List[Service]
    expenses_list: List[Expense]
    series: List[MonthPoint]
    expenses_by_category: dict[str, float]


# ---------- Dashboard ----------
class Activity(BaseModel):
    id: str
    type: str
    message: str
    entity: str = ""
    entity_id: str = ""
    created_at: str


class Dashboard(BaseModel):
    today: str
    month_revenue: float
    pending_payments: float
    pending_payments_count: int
    pending_budgets_count: int
    pending_budgets_amount: float
    completed_services_month: int
    followups_count: int
    upcoming_services: List[Service]
    recent_activity: List[Activity]
    clients_count: int = 0
    budgets_count: int = 0
    services_count: int = 0


# ---------- AI ----------
class AIDraftIn(BaseModel):
    description: str = Field(min_length=5, max_length=3000)


class AIDraft(BaseModel):
    title: str
    description: str
    materials: List[MaterialLine]
    labor_hours: float
    notes: str = ""


MessagePurpose = Literal["seguimiento", "envio", "aceptacion", "recordatorio_pago", "cita", "libre"]


class AIMessageIn(BaseModel):
    purpose: MessagePurpose
    budget_id: Optional[str] = None
    client_id: Optional[str] = None
    instructions: str = Field(default="", max_length=1000)


class AIMessageOut(BaseModel):
    message: str
