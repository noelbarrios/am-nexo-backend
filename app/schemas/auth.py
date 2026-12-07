"""Esquemas de entrada/salida del módulo de autenticación."""
import re
import uuid
from datetime import date
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

_NOMBRE = re.compile(r"^[\w .'’\-]{2,60}$")


def _email_normalizado(v: str) -> str:
    return str(v).strip().lower()


# ------------------------------------------------------------------ Entradas
class DeviceInfo(BaseModel):
    fingerprint: str = Field(min_length=8, max_length=128, description="ID estable del dispositivo generado por la app")
    label: str | None = Field(default=None, max_length=80, description="Ej. 'Samsung A14'")


class RegisterRequest(BaseModel):
    email: EmailStr
    display_name: str = Field(min_length=2, max_length=60)
    password: str = Field(min_length=1, max_length=128)
    invitation_code: str = Field(min_length=1, max_length=32)
    timezone: str = Field(default="America/Havana", max_length=64)
    country: str | None = Field(default=None, pattern=r"^[A-Za-z]{2}$")

    @field_validator("email")
    @classmethod
    def _email(cls, v): return _email_normalizado(v)

    @field_validator("display_name")
    @classmethod
    def _nombre(cls, v: str) -> str:
        v = " ".join(v.split())
        if not _NOMBRE.match(v):
            raise ValueError("nombre no válido")
        return v

    @field_validator("invitation_code")
    @classmethod
    def _codigo(cls, v: str) -> str:
        v = v.strip().upper()
        if not re.fullmatch(r"[A-Z0-9]{6,12}", v):
            raise ValueError("código no válido")
        return v

    @field_validator("country")
    @classmethod
    def _pais(cls, v): return v.upper() if v else v


class EmailOnly(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def _email(cls, v): return _email_normalizado(v)


class VerifyEmailRequest(EmailOnly):
    code: str = Field(pattern=r"^\d{6}$")


class Setup2FARequest(BaseModel):
    setup_token: str = Field(min_length=20, max_length=2000)
    pin: str = Field(min_length=1, max_length=8)
    pin_confirm: str = Field(min_length=1, max_length=8)
    device: DeviceInfo


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    device: DeviceInfo

    @field_validator("email")
    @classmethod
    def _email(cls, v): return _email_normalizado(v)


class VerifyPinRequest(BaseModel):
    challenge_token: str = Field(min_length=20, max_length=2000)
    pin: str = Field(min_length=1, max_length=8)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=20, max_length=200)


class RecoveryVerifyCodeRequest(VerifyEmailRequest):
    pass


class RecoveryIdentityRequest(BaseModel):
    """Preguntas de seguridad (sección 6.5 del documento maestro)."""
    identity_token: str = Field(min_length=20, max_length=2000)
    created_month: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="Mes y año en que creaste tu cuenta, formato AAAA-MM")
    last_task_date: date | None = Field(default=None, description="Día de tu última tarea completada (si ya hiciste alguna)")
    linked_accounts: list[str] = Field(min_length=1, max_length=6, description="Usernames de redes sociales vinculadas")

    @field_validator("linked_accounts")
    @classmethod
    def _cuentas(cls, v: list[str]) -> list[str]:
        limpio = [x.strip().lstrip("@").lower() for x in v if x and x.strip().lstrip("@")]
        if not limpio:
            raise ValueError("sin cuentas")
        return limpio[:6]


class RecoveryConfirmRequest(BaseModel):
    reset_token: str = Field(min_length=20, max_length=2000)
    new_pin: str = Field(min_length=1, max_length=8)
    new_pin_confirm: str = Field(min_length=1, max_length=8)


# ------------------------------------------------------------------ Salidas
class MessageResponse(BaseModel):
    message: str


class RegisterResponse(BaseModel):
    message: str
    email: str
    resend_in_seconds: int = 45


class SetupTokenResponse(BaseModel):
    setup_token: str
    expires_in: int


class LoginResponse(BaseModel):
    status: Literal["pin_required", "setup_2fa_required", "email_verification_required"]
    challenge_token: str | None = None
    setup_token: str | None = None
    expires_in: int | None = None
    new_device: bool | None = None
    message: str | None = None


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str
    timezone: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class StepTokenResponse(BaseModel):
    token: str
    expires_in: int
