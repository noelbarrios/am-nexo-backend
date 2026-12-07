from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    # ==========================================
    # CONFIGURACIÓN GENERAL DE LA APP
    # ==========================================
    APP_NAME: str = "IMPULSA Backend"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # ==========================================
    # BASE DE DATOS (PostgreSQL)
    # ==========================================
    DATABASE_URL: str = "postgresql://impulsa_user:impulsa_password_2026@localhost:5432/impulsa_db"

    # ==========================================
    # REDIS (Caché y Colas)
    # ==========================================
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_PASSWORD: Optional[str] = None

    # ==========================================
    # SEGURIDAD Y AUTENTICACIÓN
    # ==========================================
    SECRET_KEY: str = "cambiar_esto_por_un_secreto_muy_seguro_de_al_menos_32_caracteres"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PIN_PEPPER: str = "cambiar_esto_por_otro_secreto_de_al_menos_32_caracteres"

    # ==========================================
    # SERVICIO DE CORREO (Resend)
    # ==========================================
    RESEND_API_KEY: Optional[str] = None
    EMAIL_FROM: str = "no-reply@impulsa.app"
    LOGO_URL: Optional[str] = None

    # ==========================================
    # REGLAS DE NEGOCIO (IMPULSA v3.0)
    # ==========================================
    TAREAS_GRATIS_DIARIAS: int = 3
    PORCENTAJE_USUARIO: float = 0.80
    PORCENTAJE_IMPULSA: float = 0.20
    KYC_THRESHOLD_MENSUAL: float = 500.0

    class Config:
        env_file = ".env"
        case_sensitive = True

# Instancia global
settings = Settings()

# ==========================================
# FUNCIÓN OBLIGATORIA (No la borres)
# ==========================================
def get_settings() -> Settings:
    """Retorna la configuración. Usada por FastAPI y security.py"""
    return settings