"""
Servicio de Cuentas Sociales: conectar, pausar, desconectar.
"""
from datetime import datetime, timedelta
from uuid import UUID

from ..core.db import get_pool
from ..core.errors import ImpulsaError
from ..schemas.social_accounts import (
    AccountStatus, SecurityLevelOut, SocialAccountListResponse, SocialAccountOut,
)


# ==========================================
# CONECTAR CUENTA SOCIAL
# ==========================================
async def connect_account(user_id: UUID, platform: str, username: str, declared_age: str) -> SocialAccountOut:
    """
    Conectar una nueva cuenta social.
    Valida:
    - Máximo 2 cuentas por plataforma (regla app_config)
    - Cooldown de 48h si fue desvinculada recientemente
    - Asigna security_level automáticamente según declared_age
    """
    async with get_pool().acquire() as conn:
        # 1. Obtener límite máximo de cuentas por plataforma
        config_row = await conn.fetchrow(
            "SELECT value FROM app_config WHERE key = 'max_social_accounts_per_platform'"
        )
        max_accounts = int(config_row["value"]) if config_row else 2
        
        # 2. Contar cuentas activas del usuario en esa plataforma
        count_row = await conn.fetchrow(
            """
            SELECT COUNT(*) as count
            FROM social_accounts
            WHERE user_id = $1 AND platform = $2::social_platform AND status != 'unlinked'
            """,
            user_id, platform
        )
        
        if count_row["count"] >= max_accounts:
            raise ImpulsaError(
                "max_cuentas_por_red",
                400,
                f"Ya tienes {max_accounts} cuentas en {platform}. Desvincula una primero."
            )
        
        # 3. Verificar cooldown de 48h si fue desvinculada
        cooldown_row = await conn.fetchrow(
            """
            SELECT unlinked_at
            FROM social_accounts
            WHERE user_id = $1 AND platform = $2::social_platform AND username = $3
              AND status = 'unlinked'
            ORDER BY unlinked_at DESC
            LIMIT 1
            """,
            user_id, platform, username
        )
        
        if cooldown_row and cooldown_row["unlinked_at"]:
            hours_since_unlink = (datetime.now(cooldown_row["unlinked_at"].tzinfo) - cooldown_row["unlinked_at"]).total_seconds() / 3600
            if hours_since_unlink < 48:
                remaining = 48 - hours_since_unlink
                raise ImpulsaError(
                    "cooldown_revinculacion",
                    400,
                    f"Acabas de desvincular esa cuenta. Podrás volver a vincularla en {remaining:.0f} horas."
                )
        
        # 4. Obtener security_level según declared_age
        level_row = await conn.fetchrow(
            "SELECT level FROM security_levels WHERE age_bracket = $1::account_age",
            declared_age
        )
        
        if not level_row:
            raise ImpulsaError("nivel_seguridad_invalido", 400, "Antigüedad de cuenta no válida")
        
        # 5. Insertar cuenta social
        new_account = await conn.fetchrow(
            """
            INSERT INTO social_accounts (user_id, platform, username, declared_age, security_level, status)
            VALUES ($1, $2::social_platform, $3, $4::account_age, $5, 'active')
            RETURNING *
            """,
            user_id, platform, username, declared_age, level_row["level"]
        )
        
        # 6. Obtener security_level completo para la respuesta
        security = await conn.fetchrow(
            "SELECT * FROM security_levels WHERE level = $1",
            level_row["level"]
        )
    
    return SocialAccountOut(
        id=new_account["id"],
        platform=new_account["platform"],
        username=new_account["username"],
        declared_age=new_account["declared_age"],
        security_level=SecurityLevelOut(**dict(security)),
        status=new_account["status"],
        paused_until=new_account["paused_until"],
        pause_reason=new_account["pause_reason"],
        linked_at=new_account["linked_at"],
        unlinked_at=new_account["unlinked_at"],
    )


# ==========================================
# LISTAR CUENTAS
# ==========================================
async def get_accounts(user_id: UUID) -> SocialAccountListResponse:
    """Listar todas las cuentas sociales del usuario (excepto desvinculadas)"""
    async with get_pool().acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT sa.*, sl.*
            FROM social_accounts sa
            JOIN security_levels sl ON sl.level = sa.security_level
            WHERE sa.user_id = $1 AND sa.status != 'unlinked'
            ORDER BY sa.linked_at DESC
            """,
            user_id
        )
    
    accounts = []
    for row in rows:
        accounts.append(SocialAccountOut(
            id=row["id"],
            platform=row["platform"],
            username=row["username"],
            declared_age=row["declared_age"],
            security_level=SecurityLevelOut(
                level=row["level"],
                name=row["name"],
                color=row["color"],
                age_bracket=row["age_bracket"],
                daily_total_max=row["daily_total_max"],
                allowed_actions=row["allowed_actions"],
            ),
            status=row["status"],
            paused_until=row["paused_until"],
            pause_reason=row["pause_reason"],
            linked_at=row["linked_at"],
            unlinked_at=row["unlinked_at"],
        ))
    
    return SocialAccountListResponse(accounts=accounts, total=len(accounts))


# ==========================================
# OBTENER CUENTA POR ID
# ==========================================
async def get_account(user_id: UUID, account_id: UUID) -> SocialAccountOut:
    """Obtener detalle de una cuenta social"""
    async with get_pool().acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT sa.*, sl.*
            FROM social_accounts sa
            JOIN security_levels sl ON sl.level = sa.security_level
            WHERE sa.id = $1 AND sa.user_id = $2 AND sa.status != 'unlinked'
            """,
            account_id, user_id
        )
    
    if not row:
        raise ImpulsaError("cuenta_no_encontrada", 404, "No encontramos esa cuenta social")
    
    return SocialAccountOut(
        id=row["id"],
        platform=row["platform"],
        username=row["username"],
        declared_age=row["declared_age"],
        security_level=SecurityLevelOut(
            level=row["level"],
            name=row["name"],
            color=row["color"],
            age_bracket=row["age_bracket"],
            daily_total_max=row["daily_total_max"],
            allowed_actions=row["allowed_actions"],
        ),
        status=row["status"],
        paused_until=row["paused_until"],
        pause_reason=row["pause_reason"],
        linked_at=row["linked_at"],
        unlinked_at=row["unlinked_at"],
    )


# ==========================================
# PAUSAR CUENTA
# ==========================================
async def pause_account(user_id: UUID, account_id: UUID, reason: str, hours: int) -> SocialAccountOut:
    """Pausar cuenta social por X horas"""
    async with get_pool().acquire() as conn:
        # Verificar que la cuenta existe y pertenece al usuario
        account = await conn.fetchrow(
            "SELECT * FROM social_accounts WHERE id = $1 AND user_id = $2 AND status != 'unlinked'",
            account_id, user_id
        )
        
        if not account:
            raise ImpulsaError("cuenta_no_encontrada", 404, "No encontramos esa cuenta social")
        
        if account["status"] == "paused":
            raise ImpulsaError("cuenta_ya_pausada", 400, "Esta cuenta ya está pausada")
        
        # Pausar
        paused_until = datetime.now(account["linked_at"].tzinfo) + timedelta(hours=hours)
        updated = await conn.fetchrow(
            """
            UPDATE social_accounts
            SET status = 'paused', paused_until = $3, pause_reason = $4
            WHERE id = $1 AND user_id = $2
            RETURNING *
            """,
            account_id, user_id, paused_until, reason
        )
        
        # Obtener security_level
        security = await conn.fetchrow(
            "SELECT * FROM security_levels WHERE level = $1",
            account["security_level"]
        )
    
    return SocialAccountOut(
        id=updated["id"],
        platform=updated["platform"],
        username=updated["username"],
        declared_age=updated["declared_age"],
        security_level=SecurityLevelOut(**dict(security)),
        status=updated["status"],
        paused_until=updated["paused_until"],
        pause_reason=updated["pause_reason"],
        linked_at=updated["linked_at"],
        unlinked_at=updated["unlinked_at"],
    )


# ==========================================
# REANUDAR CUENTA
# ==========================================
async def resume_account(user_id: UUID, account_id: UUID) -> SocialAccountOut:
    """Reanudar cuenta social pausada"""
    async with get_pool().acquire() as conn:
        account = await conn.fetchrow(
            "SELECT * FROM social_accounts WHERE id = $1 AND user_id = $2",
            account_id, user_id
        )
        
        if not account:
            raise ImpulsaError("cuenta_no_encontrada", 404, "No encontramos esa cuenta social")
        
        if account["status"] != "paused":
            raise ImpulsaError("cuenta_no_pausada", 400, "Esta cuenta no está pausada")
        
        updated = await conn.fetchrow(
            """
            UPDATE social_accounts
            SET status = 'active', paused_until = NULL, pause_reason = NULL
            WHERE id = $1 AND user_id = $2
            RETURNING *
            """,
            account_id, user_id
        )
        
        security = await conn.fetchrow(
            "SELECT * FROM security_levels WHERE level = $1",
            account["security_level"]
        )
    
    return SocialAccountOut(
        id=updated["id"],
        platform=updated["platform"],
        username=updated["username"],
        declared_age=updated["declared_age"],
        security_level=SecurityLevelOut(**dict(security)),
        status=updated["status"],
        paused_until=updated["paused_until"],
        pause_reason=updated["pause_reason"],
        linked_at=updated["linked_at"],
        unlinked_at=updated["unlinked_at"],
    )


# ==========================================
# DESVINCULAR CUENTA
# ==========================================
async def unlink_account(user_id: UUID, account_id: UUID) -> dict:
    """
    Desvincular cuenta social (soft delete).
    Marca como 'unlinked' y registra unlinked_at para el cooldown de 48h.
    """
    async with get_pool().acquire() as conn:
        account = await conn.fetchrow(
            "SELECT * FROM social_accounts WHERE id = $1 AND user_id = $2 AND status != 'unlinked'",
            account_id, user_id
        )
        
        if not account:
            raise ImpulsaError("cuenta_no_encontrada", 404, "No encontramos esa cuenta social")
        
        await conn.execute(
            """
            UPDATE social_accounts
            SET status = 'unlinked', unlinked_at = now()
            WHERE id = $1 AND user_id = $2
            """,
            account_id, user_id
        )
    
    return {"message": "Cuenta desvinculada. Podrás volver a vincularla en 48 horas."}