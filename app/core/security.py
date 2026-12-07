"""Seguridad: contraseñas, PIN de 2FA, códigos por correo y tokens.

PIN de 4 dígitos = solo 10.000 combinaciones. Si se filtrara la base de datos, un hash bcrypt
normal se rompería en segundos. Por eso el PIN se firma con HMAC usando PIN_PEPPER (secreto que
vive en variable de entorno, NO en la BD) antes de pasar por bcrypt. Sin el pepper, el hash
filtrado es inútil. Además, el bloqueo tras 5 fallos (MAX_PIN_ATTEMPTS) frena el ataque online.
"""
import base64
import hashlib
import hmac
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from .config import get_settings

MAX_PIN_ATTEMPTS = 5
PIN_LOCK_MINUTES = 30
EMAIL_CODE_MINUTES = 10
EMAIL_CODE_MAX_ATTEMPTS = 3

_SIMBOLO = re.compile(r"""[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/;'`~]""")


# ---------------------------------------------------------------- Contraseña
def validate_password(password: str) -> list[str]:
    """Devuelve la lista de reglas que NO cumple (vacía = válida)."""
    faltan = []
    if len(password) < 8:
        faltan.append("Mínimo 8 caracteres")
    if not re.search(r"[A-Z]", password):
        faltan.append("Al menos 1 mayúscula")
    if not re.search(r"[a-z]", password):
        faltan.append("Al menos 1 minúscula")
    if not re.search(r"[0-9]", password):
        faltan.append("Al menos 1 número")
    if not _SIMBOLO.search(password):
        faltan.append("Al menos 1 símbolo (!@#$%^&*)")
    if len(password) > 128:
        faltan.append("Máximo 128 caracteres")
    return faltan


def password_strength(password: str) -> dict:
    """Medidor visual (0..4) para la barra de fuerza del registro."""
    p = 0
    p += len(password) >= 8
    p += len(password) >= 12
    p += bool(re.search(r"[A-Z]", password)) and bool(re.search(r"[a-z]", password))
    p += bool(re.search(r"[0-9]", password))
    p += bool(_SIMBOLO.search(password))
    nivel = 0 if p <= 2 else p - 2          # 3->1, 4->2, 5->3
    if p == 5 and len(password) >= 16:
        nivel = 4
    textos = ["Muy débil", "Débil", "Media", "Fuerte", "Muy fuerte"]
    colores = ["#FF0000", "#FF6B00", "#FFC107", "#4CAF50", "#00D9FF"]
    return {"nivel": nivel, "texto": textos[nivel], "color": colores[nivel]}


def _prehash_password(password: str) -> bytes:
    # bcrypt corta en 72 bytes: se normaliza con SHA-256 para no truncar contraseñas largas
    return base64.b64encode(hashlib.sha256(password.encode("utf-8")).digest())


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_prehash_password(password), bcrypt.gensalt(rounds=12)).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(_prehash_password(password), hashed.encode())
    except ValueError:
        return False


# ---------------------------------------------------------------- PIN 2FA
_PINS_DEBILES = {"2580", "1357", "2468", "1004", "1122", "6969", "1212", "2121", "2000", "2001", "1999", "0123", "9876"}


def validate_pin(pin: str) -> list[str]:
    """Devuelve motivos de rechazo (vacía = PIN aceptable)."""
    if not re.fullmatch(r"\d{4}", pin or ""):
        return ["El PIN debe tener exactamente 4 dígitos"]
    d = [int(c) for c in pin]
    if len(set(d)) == 1:
        return ["Ese PIN es muy fácil de adivinar. Elige otro"]
    pasos = {d[i + 1] - d[i] for i in range(3)}
    if pasos in ({1}, {-1}):                          # 1234, 4321, 3456...
        return ["Ese PIN es una secuencia muy común. Elige otro"]
    if pin[:2] == pin[2:] or pin in _PINS_DEBILES:    # 1212, 2580...
        return ["Ese PIN es muy común. Elige otro"]
    return []


def _pin_digest(pin: str) -> bytes:
    pepper = get_settings().pin_pepper.encode()
    return hmac.new(pepper, pin.encode(), hashlib.sha256).hexdigest().encode()   # 64 bytes < límite de bcrypt


def hash_pin(pin: str) -> str:
    return bcrypt.hashpw(_pin_digest(pin), bcrypt.gensalt(rounds=12)).decode()


def verify_pin(pin: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(_pin_digest(pin), hashed.encode())
    except ValueError:
        return False


def pin_lock_until(now: datetime | None = None) -> datetime:
    return (now or datetime.now(timezone.utc)) + timedelta(minutes=PIN_LOCK_MINUTES)


# ---------------------------------------------------------------- Código de 6 dígitos por correo
def generate_email_code() -> str:
    return f"{secrets.randbelow(10**6):06d}"


def hash_email_code(code: str, user_id: uuid.UUID | str, purpose: str) -> str:
    """Se guarda solo el hash (HMAC); así un volcado de la BD no revela códigos vigentes."""
    clave = get_settings().jwt_secret.encode()
    return hmac.new(clave, f"{user_id}:{purpose}:{code}".encode(), hashlib.sha256).hexdigest()


def check_email_code(code: str, user_id: uuid.UUID | str, purpose: str, stored_hash: str) -> bool:
    return hmac.compare_digest(hash_email_code(code, user_id, purpose), stored_hash)


# ---------------------------------------------------------------- Tokens
def create_access_token(user_id: uuid.UUID | str, device_id: uuid.UUID | str) -> str:
    s = get_settings()
    ahora = datetime.now(timezone.utc)
    claims = {
        "sub": str(user_id), "dev": str(device_id), "typ": "access", "jti": uuid.uuid4().hex,
        "iat": ahora, "exp": ahora + timedelta(minutes=s.access_token_minutes),
    }
    return jwt.encode(claims, s.jwt_secret, algorithm=s.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    """Lanza jwt.InvalidTokenError (incluye expirado) si no es válido."""
    s = get_settings()
    claims = jwt.decode(token, s.jwt_secret, algorithms=[s.jwt_algorithm], options={"require": ["exp", "sub"]})
    if claims.get("typ") != "access":
        raise jwt.InvalidTokenError("tipo de token incorrecto")
    return claims


def new_refresh_token() -> tuple[str, str]:
    """(token para el cliente, hash para guardar en user_devices.refresh_token_hash)."""
    token = secrets.token_urlsafe(48)
    return token, hash_refresh_token(token)


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# ---------------------------------------------------------------- Tokens con alcance limitado
# Sirven para pasos intermedios (setup_2fa, pin_challenge, pin_recovery_identity, pin_reset).
# NO sirven como token de acceso: decode_access_token exige typ == "access".
def create_scoped_token(user_id: uuid.UUID | str, scope: str, minutes: int, extra: dict | None = None) -> str:
    if scope == "access":
        raise ValueError("'access' está reservado para el token de sesión")
    s = get_settings()
    ahora = datetime.now(timezone.utc)
    claims = {
        "sub": str(user_id), "typ": scope, "jti": uuid.uuid4().hex,
        "iat": ahora, "exp": ahora + timedelta(minutes=minutes), **(extra or {}),
    }
    return jwt.encode(claims, s.jwt_secret, algorithm=s.jwt_algorithm)


def decode_scoped_token(token: str, scope: str) -> dict:
    """Lanza jwt.ExpiredSignatureError / jwt.InvalidTokenError si no es válido para ese alcance."""
    s = get_settings()
    claims = jwt.decode(token, s.jwt_secret, algorithms=[s.jwt_algorithm], options={"require": ["exp", "sub", "jti"]})
    if claims.get("typ") != scope:
        raise jwt.InvalidTokenError("alcance de token incorrecto")
    return claims
