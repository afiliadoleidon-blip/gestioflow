from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    business_name: str = Field(default="", max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    accept_terms: bool


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str = Field(min_length=10)
    password: str = Field(min_length=8, max_length=128)


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class DeleteAccountIn(BaseModel):
    password: str


class ProfileUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    business_name: str = Field(default="", max_length=120)
    trade: str = Field(default="", max_length=40)
    nif: str = Field(default="", max_length=20)
    phone: str = Field(default="", max_length=30)
    address: str = Field(default="", max_length=200)
    city: str = Field(default="", max_length=80)
    postal_code: str = Field(default="", max_length=10)
    iban: str = Field(default="", max_length=40)
    default_vat: float = Field(default=21, ge=0, le=100)
    labor_rate: float = Field(default=35, ge=0, le=1000)
    budget_validity_days: int = Field(default=30, ge=1, le=365)
    followup_days: int = Field(default=3, ge=1, le=60)
    followup_enabled: bool = True


PlanStatus = Literal["trial", "premium", "expired"]


class UserOut(ProfileUpdate):
    id: str
    email: str
    plan_status: PlanStatus
    trial_ends_at: str
    premium_since: Optional[str] = None
    created_at: str


class MessageOut(BaseModel):
    message: str
