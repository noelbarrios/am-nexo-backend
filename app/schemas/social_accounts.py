"""
Esquemas Pydantic para Cuentas Sociales.
"""
from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


# ==========================================
# ENUMS (deben coincidir con PostgreSQL)
# ==========================================
class SocialPlatform(str, Enum):
    instagram = "instagram"
    tiktok = "tiktok"
    facebook = "facebook"
    youtube = "youtube"
    x = "x"
    linkedin = "linkedin"


class AccountStatus(str, Enum):
    active = "active"
    paused = "paused"
    blocked = "blocked"
    unlinked = "unlinked"


class AccountAge(str, Enum):
    lt_1m = "lt_1m"
    m1_3 = "m1_3"
    m3_6 = "m3_6"
    gt_6m = "gt_6m"


# ==========================================
# RESPONSES
# ==========================================
class SecurityLevelOut(BaseModel):
    """Nivel de seguridad de la cuenta"""
    level: int
    name: str
    color: str
    age_bracket: AccountAge
    daily_total_max: int
    allowed_actions: list[str]

    class Config:
        from_attributes = True


class SocialAccountOut(BaseModel):
    """Cuenta social del usuario"""
    id: UUID
    platform: SocialPlatform
    username: str
    declared_age: AccountAge
    security_level: SecurityLevelOut
    status: AccountStatus
    paused_until: Optional[datetime]
    pause_reason: Optional[str]
    linked_at: datetime
    unlinked_at: Optional[datetime]

    class Config:
        from_attributes = True


class SocialAccountListResponse(BaseModel):
    """Lista de cuentas sociales"""
    accounts: list[SocialAccountOut]
    total: int


# ==========================================
# REQUESTS
# ==========================================
class ConnectSocialAccountRequest(BaseModel):
    """Conectar nueva cuenta social"""
    platform: SocialPlatform
    username: str = Field(..., min_length=3, max_length=100, description="Usuario de la red social")
    declared_age: AccountAge = Field(..., description="Antigüedad declarada de la cuenta")


class PauseSocialAccountRequest(BaseModel):
    """Pausar cuenta social"""
    reason: Optional[str] = Field(None, max_length=500)
    hours: int = Field(..., ge=1, le=720, description="Horas de pausa (1-720)")


class ResumeSocialAccountRequest(BaseModel):
    """Reanudar cuenta social (sin body)"""
    pass