"""
Configuración central de IMPULSA.
Carga variables de entorno y las expone como un objeto tipado.
Incluye un mapa de aliases para compatibilidad con security.py y email_service.py.
"""
from pydantic_settings import BaseSettings
from typing import Optional


# ==========================================
# MAPA DE ALIASES
# ==========================================
# Traduce automáticamente los nombres que usa el código de Claude
# a los nombres reales que tenemos definidos abajo.
ALIASES = {
    "jwt_secret": "SECRET_KEY",
    "jwt_algorithm": "ALGORITHM",
    "algorithm": "ALGORITHM",
    "access_token_expire_minutes": "ACCESS_TOKEN_EXPIRE_MINUTES",
    "access_token_minutes": "ACCESS_TOKEN_EXPIRE_MINUTES",
    "refresh_token_expire_days": "REFRESH_TOKEN_EXPIRE_DAYS",
    "refresh_token_days": "REFRESH_TOKEN_EXPIRE_DAYS",
    "pin_pepper": "PIN_PEPPER",
    "email_from": "EMAIL_FROM",
    "resend_api_key": "RESEND_API_KEY",
    "logo_url": "LOGO_URL",
    "debug": "DEBUG",
    "app_name": "APP_NAME",
    "api_v1_prefix": "API_V1_PREFIX",
    "database_url": "DATABASE_URL",
    "redis_url": "REDIS_URL",
    "redis_password": "REDIS_PASSWORD",
    "secret_key": "SECRET_KEY",
    "kyc_threshold": "KYC_THRESHOLD_MENSUAL",
    "user_share": "PORCENTAJE_USUARIO",
    "platform_share": "PORCENTAJE_IMPULSA",
    "app_base_url": "APP_BASE_URL",  # <-- CORRECCIÓN AÑADIDA
}


class Settings(BaseSettings):
    """
    Configuración de la aplicación.
    Lee automáticamente desde variables de entorno o archivo .env
    """

    # ==========================================
    # CONFIGURACIÓN GENERAL DE LA APP
    # ==========================================
    APP_NAME: str = "IMPULSA Backend"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    APP_BASE_URL: str = "http://127.0.0.1:8000"  # <-- CORRECCIÓN AÑADIDA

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

    def __getattr__(self, item: str):
        """
        Si el código pide un atributo que no existe directamente,
        busca en el mapa de ALIASES y devuelve el valor real.
        """
        if item in ALIASES:
            return super().__getattribute__(ALIASES[item])
        raise AttributeError(f"'{type(self).__name__}' object has no attribute '{item}'")

    class Config:
        env_file = ".env"
        case_sensitive = True


# ==========================================
# INSTANCIA GLOBAL Y FUNCIÓN DE ACCESO
# ==========================================
settings = Settings()


def get_settings() -> Settings:
    """
    Retorna la instancia de configuración.
    Usada por FastAPI (Depends) y por otros módulos.
    """
    return settings