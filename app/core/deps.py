"""Dependencias FastAPI de autenticación para el resto de módulos.

    from ..core.deps import CurrentUser, get_current_user
    @router.get("/x")
    async def x(user: CurrentUser = Depends(get_current_user)): ...
"""
import uuid
from dataclasses import dataclass

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import security as sec
from .db import get_pool
from .errors import ImpulsaError

_bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class CurrentUser:
    id: uuid.UUID
    device_id: uuid.UUID
    email: str
    display_name: str
    role: str


async def get_current_user(cred: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> CurrentUser:
    if cred is None:
        raise ImpulsaError("sesion_expirada", 401)
    try:
        claims = sec.decode_access_token(cred.credentials)
        uid, did = uuid.UUID(claims["sub"]), uuid.UUID(claims["dev"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise ImpulsaError("sesion_expirada", 401)
    async with get_pool().acquire() as conn:
        row = await conn.fetchrow(
            """SELECT u.email::text AS email, u.display_name, u.role::text AS role
                 FROM users u JOIN user_devices d ON d.user_id = u.id
                WHERE u.id = $1 AND d.id = $2 AND d.revoked_at IS NULL
                  AND u.status = 'active' AND u.deleted_at IS NULL""", uid, did)
    if row is None:
        raise ImpulsaError("sesion_expirada", 401)     # dispositivo revocado o cuenta no activa
    return CurrentUser(id=uid, device_id=did, email=row["email"], display_name=row["display_name"], role=row["role"])
