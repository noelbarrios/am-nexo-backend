"""
IMPULSA Backend - Punto de entrada principal.
Arquitectura: asyncpg + schema.sql (funciones PL/pgSQL).
Sin ORM. La lógica de negocio vive en la base de datos.
"""
import asyncpg
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.db import init_pool, close_pool
from app.core.errors import (
    ImpulsaError,
    handle_db_error,
    handle_impulsa_error,
    handle_validation_error,
)
from app.routers import auth, tasks, social_accounts


# ==========================================
# Ciclo de vida de la aplicación
# ==========================================
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Se ejecuta al arrancar y al cerrar la app."""
    await init_pool()
    print(f"✅ {settings.APP_NAME} v3.0.0 listo")
    yield
    await close_pool()


app = FastAPI(
    title=settings.APP_NAME,
    description="API para la plataforma IMPULSA (Ganar, Crecer, P2P)",
    version="3.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)


# ==========================================
# Manejadores de excepciones (¡CRÍTICO!)
# ==========================================
# Sin estos handlers, ImpulsaError se convierte en 500 genérico.
app.add_exception_handler(ImpulsaError, handle_impulsa_error)
app.add_exception_handler(asyncpg.PostgresError, handle_db_error)
app.add_exception_handler(RequestValidationError, handle_validation_error)


# ==========================================
# CORS (frontend Cloudflare Pages → backend VPS)
# ==========================================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# Rutas
# ==========================================
app.include_router(auth.router, prefix="", tags=["Autenticación"])
app.include_router(tasks.router, prefix="", tags=["Tareas"])
app.include_router(social_accounts.router, prefix="", tags=["Cuentas Sociales"])


@app.get("/health")
async def health_check():
    """Health check con verificación real de DB y Redis."""
    from app.core.db import get_pool
    from app.core.redis import redis_client

    db_status = "error"
    redis_status = "error"

    try:
        pool = get_pool()
        async with pool.acquire() as conn:
            await conn.fetchval("SELECT 1")
        db_status = "ok"
    except Exception as e:
        db_status = f"error: {type(e).__name__}"

    try:
        await redis_client.ping()
        redis_status = "ok"
    except Exception as e:
        redis_status = f"error: {type(e).__name__}"

    overall = "ok" if db_status == "ok" and redis_status == "ok" else "degraded"
    return {
        "status": overall,
        "db": db_status,
        "redis": redis_status,
        "version": "3.0.0"
    }


@app.get("/health/reglas")
async def health_reglas():
    """
    Lee las reglas de negocio desde app_config (columnas: key, value).
    value es JSONB, asyncpg lo devuelve parseado a Python.
    """
    from app.core.db import get_pool

    try:
        pool = get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT key, value
                  FROM app_config
                 WHERE key IN (
                    'maintenance_tasks_per_day',
                    'user_share',
                    'platform_share',
                    'referral_rate_l1',
                    'referral_rate_l2',
                    'referral_rate_l3',
                    'referral_base',
                    'kyc_threshold_monthly'
                 )
                 ORDER BY key
                """
            )
        reglas = {r["key"]: r["value"] for r in rows}
        esperado = {
            "maintenance_tasks_per_day": 3,
            "user_share": 0.80,
            "platform_share": 0.20,
            "referral_rate_l1": 0.15,
            "referral_rate_l2": 0.05,
            "referral_rate_l3": 0.02,
            "referral_base": "user_share",
            "kyc_threshold_monthly": 500,
        }
        return {
            "reglas": reglas,
            "esperado": esperado,
            "coincide": reglas == esperado,
        }
    except Exception as e:
        return {"error": str(e)}


@app.get("/")
async def root():
    return {
        "mensaje": "IMPULSA API v3.0.0",
        "docs": "/docs" if settings.DEBUG else "no disponible en producción",
        "health": "/health",
        "reglas": "/health/reglas",
    }