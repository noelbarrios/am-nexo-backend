"""
Endpoints del módulo de Tareas.
"""
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from ..core.deps import CurrentUser, get_current_user
from ..schemas.tasks import (
    BalanceResponse, DailyLimitResponse, MovementOut, TaskListResponse, TaskOut, TaskSubmitRequest,
)
from ..services import tasks_service as svc

router = APIRouter(prefix="/tasks", tags=["tareas"])


# ==========================================
# TAREAS
# ==========================================
@router.get("/available", response_model=TaskListResponse, summary="Tareas disponibles para el usuario")
async def available_tasks(user: CurrentUser = Depends(get_current_user)):
    """
    Lista tareas disponibles basadas en las cuentas sociales conectadas del usuario.
    Solo muestra tareas de cuentas activas.
    """
    return await svc.get_available_tasks(user.id)


@router.get("/pending", response_model=TaskListResponse, summary="Tareas pendientes de verificación")
async def pending_tasks(user: CurrentUser = Depends(get_current_user)):
    """Tareas que el usuario envió pero aún no han sido verificadas"""
    return await svc.get_pending_tasks(user.id)


@router.post("/{task_id}/submit", response_model=TaskOut, summary="Enviar evidencia de tarea completada")
async def submit_task(
    task_id: UUID,
    body: TaskSubmitRequest,
    user: CurrentUser = Depends(get_current_user)
):
    """
    El usuario envía una captura de pantalla como evidencia.
    Valida el límite diario de 3 tareas gratis.
    """
    return await svc.submit_task(user.id, task_id, body.screenshot_url, body.notes)


@router.get("/history", response_model=TaskListResponse, summary="Historial de tareas")
async def task_history(
    status: str = Query(None, description="Filtrar por status: pending, approved, rejected"),
    user: CurrentUser = Depends(get_current_user)
):
    """Historial completo de tareas del usuario"""
    return await svc.get_task_history(user.id, status)


@router.get("/daily-limit", response_model=DailyLimitResponse, summary="Límite de tareas del día")
async def daily_limit(user: CurrentUser = Depends(get_current_user)):
    """Cuántas tareas ha completado hoy y cuántas le quedan"""
    return await svc.get_daily_limit(user.id)


# ==========================================
# BILLETERA
# ==========================================
@router.get("/wallet/balance", response_model=BalanceResponse, summary="Balance del usuario")
async def balance(user: CurrentUser = Depends(get_current_user)):
    """Balance disponible, pendiente y total ganado"""
    return await svc.get_balance(user.id)


@router.get("/wallet/movements", response_model=list[MovementOut], summary="Historial de movimientos")
async def movements(user: CurrentUser = Depends(get_current_user)):
    """Últimos 50 movimientos del usuario"""
    return await svc.get_movements(user.id)