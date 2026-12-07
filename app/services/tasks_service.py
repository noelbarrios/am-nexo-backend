"""
Servicio de Tareas: lógica de negocio para asignación, completado y balance.
"""
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from ..core.db import get_pool
from ..core.errors import ImpulsaError
from ..schemas.tasks import (
    BalanceResponse, DailyLimitResponse, MovementOut, TaskListResponse, TaskOut,
)


# ==========================================
# CONSTANTES
# ==========================================
MAX_DAILY_TASKS = 3  # Tareas gratis por día


# ==========================================
# TAREAS DISPONIBLES
# ==========================================
async def get_available_tasks(user_id: UUID) -> TaskListResponse:
    """
    Obtiene tareas disponibles para el usuario.
    Solo muestra tareas de sus cuentas sociales conectadas (status='active').
    """
    async with get_pool().acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT t.*
            FROM tasks t
            INNER JOIN social_accounts sa ON sa.id = t.social_account_id
            WHERE sa.user_id = $1
              AND sa.status = 'active'
              AND t.verification_status = 'pending'
              AND t.submitted_at IS NULL
            ORDER BY t.assigned_at DESC
            LIMIT 50
            """,
            user_id
        )
    
    tasks = [TaskOut(**dict(row)) for row in rows]
    return TaskListResponse(tasks=tasks, total=len(tasks))


# ==========================================
# TAREAS PENDIENTES (asignadas pero no enviadas)
# ==========================================
async def get_pending_tasks(user_id: UUID) -> TaskListResponse:
    """Tareas que el usuario ya empezó pero no envió evidencia"""
    async with get_pool().acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT * FROM tasks
            WHERE user_id = $1
              AND verification_status = 'pending'
              AND submitted_at IS NOT NULL
            ORDER BY submitted_at DESC
            """,
            user_id
        )
    
    tasks = [TaskOut(**dict(row)) for row in rows]
    return TaskListResponse(tasks=tasks, total=len(tasks))


# ==========================================
# ENVIAR EVIDENCIA (screenshot)
# ==========================================
async def submit_task(user_id: UUID, task_id: UUID, screenshot_url: str, notes: str = None) -> TaskOut:
    """
    El usuario envía evidencia de que completó la tarea.
    Valida límite diario (3 tareas gratis).
    """
    async with get_pool().acquire() as conn:
        # 1. Verificar que la tarea existe y pertenece al usuario
        task = await conn.fetchrow(
            "SELECT * FROM tasks WHERE id = $1 AND user_id = $2",
            task_id, user_id
        )
        if not task:
            raise ImpulsaError("tarea_no_existe", 404, "La tarea no existe o no te pertenece")
        
        if task["submitted_at"] is not None:
            raise ImpulsaError("tarea_ya_enviada", 400, "Ya enviaste evidencia de esta tarea")
        
        # 2. Verificar límite diario
        today = date.today()
        counter = await conn.fetchrow(
            "SELECT completed_count FROM daily_task_counters WHERE user_id = $1 AND task_date = $2",
            user_id, today
        )
        current_count = counter["completed_count"] if counter else 0
        
        if current_count >= MAX_DAILY_TASKS:
            raise ImpulsaError(
                "limite_diario_alcanzado",
                400,
                f"Ya completaste {MAX_DAILY_TASKS} tareas hoy. Vuelve mañana."
            )
        
        # 3. Actualizar tarea
        updated_task = await conn.fetchrow(
            """
            UPDATE tasks
            SET submitted_at = now(),
                verification_method = 'screenshot',
                screenshot_key = $3,
                daily_task_number = $4
            WHERE id = $1 AND user_id = $2
            RETURNING *
            """,
            task_id, user_id, screenshot_url, current_count + 1
        )
        
        # 4. Actualizar contador diario
        if counter:
            await conn.execute(
                "UPDATE daily_task_counters SET completed_count = completed_count + 1 WHERE user_id = $1 AND task_date = $2",
                user_id, today
            )
        else:
            await conn.execute(
                "INSERT INTO daily_task_counters (user_id, task_date, completed_count) VALUES ($1, $2, 1)",
                user_id, today
            )
    
    return TaskOut(**dict(updated_task))


# ==========================================
# HISTORIAL DE TAREAS
# ==========================================
async def get_task_history(user_id: UUID, status: str = None) -> TaskListResponse:
    """Historial completo de tareas del usuario"""
    query = "SELECT * FROM tasks WHERE user_id = $1"
    params = [user_id]
    
    if status:
        query += " AND verification_status = $2"
        params.append(status)
    
    query += " ORDER BY assigned_at DESC LIMIT 100"
    
    async with get_pool().acquire() as conn:
        rows = await conn.fetch(query, *params)
    
    tasks = [TaskOut(**dict(row)) for row in rows]
    return TaskListResponse(tasks=tasks, total=len(tasks))


# ==========================================
# BALANCE (CORREGIDO)
# ==========================================
async def get_balance(user_id: UUID) -> BalanceResponse:
    """
    Calcula el balance del usuario.
    
    IMPORTANTE: La tabla movements NO tiene columna 'status'.
    Los movimientos son inmutables (trigger trg_movements_immutable).
    
    Estrategia:
    - available: balance_after del último movimiento del usuario
    - pending: 0 (no hay concepto de "pendiente" en movements)
    - total_earned: suma de todos los amount donde type = 'task_payment'
    """
    async with get_pool().acquire() as conn:
        # Balance actual (último movimiento)
        last_movement = await conn.fetchrow(
            """
            SELECT balance_after
            FROM movements
            WHERE user_id = $1
            ORDER BY created_at DESC
            LIMIT 1
            """,
            user_id
        )
        available = last_movement["balance_after"] if last_movement else Decimal("0")
        
        # Total ganado de tareas
        total_row = await conn.fetchrow(
            """
            SELECT COALESCE(SUM(amount), 0) as total
            FROM movements
            WHERE user_id = $1 AND type = 'task_payment'
            """,
            user_id
        )
        total_earned = total_row["total"] if total_row else Decimal("0")
    
    return BalanceResponse(
        available=available,
        pending=Decimal("0"),  # No hay concepto de "pendiente" en movements
        total_earned=total_earned
    )


# ==========================================
# MOVIMIENTOS
# ==========================================
async def get_movements(user_id: UUID) -> list[MovementOut]:
    """Historial de movimientos del usuario"""
    async with get_pool().acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, type, amount, description, created_at
            FROM movements
            WHERE user_id = $1
            ORDER BY created_at DESC
            LIMIT 50
            """,
            user_id
        )
    
    return [MovementOut(**dict(row)) for row in rows]


# ==========================================
# LÍMITE DIARIO
# ==========================================
async def get_daily_limit(user_id: UUID) -> DailyLimitResponse:
    """Cuántas tareas ha completado hoy y cuántas le quedan"""
    today = date.today()
    
    async with get_pool().acquire() as conn:
        counter = await conn.fetchrow(
            "SELECT completed_count FROM daily_task_counters WHERE user_id = $1 AND task_date = $2",
            user_id, today
        )
    
    completed = counter["completed_count"] if counter else 0
    remaining = max(0, MAX_DAILY_TASKS - completed)
    
    return DailyLimitResponse(
        date=today.isoformat(),
        completed_count=completed,
        remaining=remaining,
        max_daily=MAX_DAILY_TASKS
    )