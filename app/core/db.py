"""
Pool de conexiones asyncpg para IMPULSA.
Arquitectura: sin ORM, todo pasa por funciones SQL del schema.sql.
La lógica de negocio vive en PostgreSQL (fn_aprobar_tarea, fn_solicitar_retiro, etc.)
"""
import asyncpg
from contextlib import asynccontextmanager
from app.core.config import settings

# Pool global de conexiones (singleton)
_pool: asyncpg.Pool | None = None


def _build_dsn() -> str:
    """
    Convierte la URL de SQLAlchemy (postgresql+asyncpg://...) 
    al formato que asyncpg entiende (postgresql://...).
    
    Esto permite usar la misma DATABASE_URL en config.py tanto para
    herramientas que esperan formato SQLAlchemy como para asyncpg puro.
    """
    url = settings.DATABASE_URL
    if "postgresql+asyncpg://" in url:
        url = url.replace("postgresql+asyncpg://", "postgresql://")
    elif "postgresql://" not in url:
        raise RuntimeError(
            f"DATABASE_URL no tiene formato válido: {url}. "
            "Debe empezar con postgresql:// o postgresql+asyncpg://"
        )
    return url


async def init_pool() -> asyncpg.Pool:
    """
    Inicializa el pool de conexiones al arrancar la app.
    Se llama desde el lifespan() de main.py.
    
    Configuración:
    - min_size=2: siempre hay 2 conexiones listas
    - max_size=20: máximo 20 conexiones simultáneas
    - max_inactive_connection_lifetime=300: cierra conexiones inactivas tras 5 min
    """
    global _pool
    if _pool is None:
        dsn = _build_dsn()
        _pool = await asyncpg.create_pool(
            dsn=dsn,
            min_size=2,
            max_size=20,
            max_inactive_connection_lifetime=300,
        )
        print(f"✅ Pool asyncpg inicializado (min=2, max=20)")
    return _pool


async def close_pool() -> None:
    """
    Cierra el pool al apagar la app.
    Se llama desde el lifespan() de main.py al hacer shutdown.
    """
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None
        print("🛑 Pool asyncpg cerrado")


def get_pool() -> asyncpg.Pool:
    """
    Devuelve el pool activo para usar en endpoints y servicios.
    
    Si no está inicializado, lanza error claro (nunca falla silenciosamente).
    Esto previene bugs donde el código intenta usar la DB antes de que el
    lifespan() haya terminado de arrancar.
    
    Uso típico:
        pool = get_pool()
        async with pool.acquire() as conn:
            result = await conn.fetch("SELECT * FROM users")
    """
    if _pool is None:
        raise RuntimeError(
            "Pool de base de datos no inicializado. "
            "Verifica que lifespan() de main.py llame a init_pool() "
            "y que el servidor haya terminado de arrancar."
        )
    return _pool


@asynccontextmanager
async def transaction():
    """
    Context manager para transacciones atómicas con asyncpg.
    
    CRÍTICO para operaciones financieras: garantiza que si algo falla
    dentro del bloque, TODA la transacción se revierte (rollback).
    Si todo sale bien, se confirma (commit) al salir del bloque.
    
    Uso:
        async with transaction() as conn:
            await conn.execute(
                "UPDATE users SET balance = balance - $1 WHERE id = $2",
                amount, user_id
            )
            await conn.execute(
                "INSERT INTO movements (user_id, amount, type) VALUES ($1, $2, $3)",
                user_id, amount, 'withdrawal'
            )
    
    Si la segunda query falla, la primera también se revierte.
    El saldo del usuario nunca queda inconsistente.
    
    Usado por auth_service.py, task_service.py, y cualquier servicio
    que modifique saldos o datos financieros.
    """
    pool = get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            yield conn


async def try_acquire_slot(key: str, seconds: int) -> bool:
    """
    Slot distribuido con Redis para respetar límites de APIs externas.
    
    Ejemplo: QvaPay permite 1 retiro cada 5 segundos. Si 100 usuarios
    piden retirar al mismo tiempo, esta función asegura que solo 1 worker
    procese un retiro cada 5 segundos, evitando que QvaPay nos bloquee.
    
    Args:
        key: Identificador único del slot (ej: "qvapay_withdrawal")
        seconds: Duración del bloqueo en segundos (ej: 5)
    
    Returns:
        True si este worker obtuvo el turno (puede proceder)
        False si otro worker ya tiene el turno (debe esperar)
    
    Uso:
        if await try_acquire_slot("qvapay_withdrawal", 5):
            # Este worker procesa el retiro
            await process_withdrawal(...)
        else:
            # Otro worker está procesando, reintentar después
            await asyncio.sleep(1)
    """
    from app.core.redis import redis_client
    
    # SET NX EX: pone la clave solo si NO existe, con expiración automática
    # NX = "set if Not eXists" (atómico, sin race conditions)
    # EX = "EXpire in N seconds"
    acquired = await redis_client.set(
        f"slot:{key}", 
        "1", 
        nx=True, 
        ex=seconds
    )
    return bool(acquired)