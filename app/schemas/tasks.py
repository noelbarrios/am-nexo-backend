"""
Esquemas Pydantic para el módulo de Tareas.
"""
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


# ==========================================
# ENUMS (deben coincidir con los de PostgreSQL)
# ==========================================
class SocialPlatform(str, Enum):
    instagram = "instagram"
    tiktok = "tiktok"
    facebook = "facebook"
    youtube = "youtube"
    x = "x"
    linkedin = "linkedin"


class TaskAction(str, Enum):
    view = "view"
    like = "like"
    follow = "follow"
    subscribe = "subscribe"
    page_like = "page_like"
    connection = "connection"
    comment = "comment"


class VerificationStatus(str, Enum):
    pending = "pending"
    manual_review = "manual_review"
    approved = "approved"
    rejected = "rejected"


# ==========================================
# RESPONSES
# ==========================================
class TaskOut(BaseModel):
    """Tarea individual"""
    id: UUID
    platform: SocialPlatform
    action: TaskAction
    target: str
    reward_gross: Decimal
    user_amount: Optional[Decimal]
    platform_amount: Optional[Decimal]
    verification_status: VerificationStatus
    assigned_at: datetime
    submitted_at: Optional[datetime]
    verified_at: Optional[datetime]
    daily_task_number: Optional[int]

    class Config:
        from_attributes = True


class TaskListResponse(BaseModel):
    """Lista de tareas"""
    tasks: list[TaskOut]
    total: int


class DailyLimitResponse(BaseModel):
    """Límite de tareas del día"""
    date: str
    completed_count: int
    remaining: int
    max_daily: int


class MovementOut(BaseModel):
    """Movimiento de dinero"""
    id: int
    type: str
    amount: Decimal
    description: str
    created_at: datetime

    class Config:
        from_attributes = True


class BalanceResponse(BaseModel):
    """Balance del usuario"""
    available: Decimal
    pending: Decimal
    total_earned: Decimal


# ==========================================
# REQUESTS
# ==========================================
class TaskSubmitRequest(BaseModel):
    """Enviar evidencia de tarea completada"""
    screenshot_url: str = Field(..., description="URL de la captura de pantalla")
    notes: Optional[str] = None