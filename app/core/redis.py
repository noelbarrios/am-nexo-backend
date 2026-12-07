"""
Cliente Redis y utilidades de rate limiting para IMPULSA.
Usado para:
- Control de intentos fallidos (PIN, códigos de correo)
- Bloqueos temporales (cuenta bloqueada 30 min)
- Slots distribuidos (respetar límites de APIs externas)
"""
import redis.asyncio as redis
from app.core.config import settings

# Cliente Redis global (singleton)
redis_client = redis.from_url(
    settings.REDIS_URL,
    password=settings.REDIS_PASSWORD,
    decode_responses=True
)


async def get_redis() -> redis.Redis:
    """Retorna el cliente Redis para usar en endpoints y servicios."""
    return redis_client


async def hit_rate_limit(key: str, max_attempts: int, window_seconds: int) -> tuple[bool, int]:
    """
    Incrementa el contador de intentos para una clave y verifica si se excedió el límite.
    
    Args:
        key: Identificador único (ej: "pin_attempts:user@example.com")
        max_attempts: Número máximo de intentos permitidos (ej: 5)
        window_seconds: Ventana de tiempo en segundos (ej: 1800 = 30 min)
    
    Returns:
        tuple[bool, int]:
            - bool: True si está dentro del límite (puede continuar)
                    False si excedió el límite (debe bloquearse)
            - int: Intentos restantes
    
    Ejemplo:
        allowed, remaining = await hit_rate_limit("pin:user@x.com", 5, 1800)
        if not allowed:
            raise ImpulsaError("pin_bloqueado", 429)
    """
    # Incrementar contador con expiración automática
    pipe = redis_client.pipeline()
    pipe.incr(key)
    pipe.expire(key, window_seconds)
    results = await pipe.execute()
    
    attempts = results[0]  # Número de intentos actuales
    
    if attempts > max_attempts:
        return False, 0  # Excedió el límite
    
    remaining = max_attempts - attempts
    return True, remaining


async def set_cooldown(key: str, seconds: int) -> None:
    """
    Bloquea una clave por un tiempo determinado (cooldown).
    
    Args:
        key: Identificador único (ej: "account_locked:user@example.com")
        seconds: Duración del bloqueo en segundos (ej: 1800 = 30 min)
    
    Ejemplo:
        await set_cooldown("locked:user@x.com", 1800)  # Bloquea 30 min
    """
    await redis_client.setex(key, seconds, "1")


async def check_cooldown(key: str) -> bool:
    """
    Verifica si una clave está en cooldown (bloqueada temporalmente).
    
    Args:
        key: Identificador único (ej: "account_locked:user@example.com")
    
    Returns:
        bool: True si está bloqueada, False si no
    
    Ejemplo:
        if await check_cooldown("locked:user@x.com"):
            raise ImpulsaError("cuenta_bloqueada", 429)
    """
    exists = await redis_client.exists(key)
    return bool(exists)


async def try_acquire_slot(key: str, seconds: int) -> bool:
    """
    Slot distribuido con Redis para respetar límites de APIs externas.
    
    Útil para APIs que tienen rate limits estrictos (ej: QvaPay permite
    1 retiro cada 5 segundos). Esta función asegura que solo 1 worker
    procese la acción a la vez.
    
    Args:
        key: Identificador único del slot (ej: "qvapay_withdrawal")
        seconds: Duración del bloqueo en segundos (ej: 5)
    
    Returns:
        bool: True si este worker obtuvo el turno (puede proceder)
              False si otro worker ya tiene el turno (debe esperar)
    
    Ejemplo:
        if await try_acquire_slot("qvapay_withdrawal", 5):
            await process_withdrawal(...)
        else:
            await asyncio.sleep(1)  # Reintentar después
    """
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


async def reset_rate_limit(key: str) -> None:
    """
    Resetea el contador de intentos (ej: después de login exitoso).
    
    Args:
        key: Identificador único (ej: "pin_attempts:user@example.com")
    
    Ejemplo:
        await reset_rate_limit("pin:user@x.com")  # Resetea tras login exitoso
    """
    await redis_client.delete(key)


async def get_time_remaining(key: str) -> int:
    """
    Obtiene el tiempo restante (en segundos) de un cooldown o rate limit.
    
    Args:
        key: Identificador único
    
    Returns:
        int: Segundos restantes (0 si la clave no existe)
    
    Ejemplo:
        remaining = await get_time_remaining("locked:user@x.com")
        print(f"Cuenta bloqueada por {remaining} segundos más")
    """
    ttl = await redis_client.ttl(key)
    return max(0, ttl)  # TTL retorna -2 si no existe, -1 si no tiene expiración