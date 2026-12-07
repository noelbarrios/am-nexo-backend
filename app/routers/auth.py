"""Endpoints de autenticación y registro  ->  prefijo /auth

Registro:   POST /auth/register -> /auth/verify-email -> /auth/setup-2fa
Login:      POST /auth/login -> /auth/login/verify-pin
Sesión:     POST /auth/refresh · /auth/logout
Perfil:     GET  /auth/me
Recuperar:  POST /auth/recover-pin/request -> /verify-code -> /verify-identity -> /confirm
"""
from fastapi import APIRouter, Depends, Request

from ..core.deps import CurrentUser, get_current_user
from ..schemas.auth import (
    EmailOnly, LoginRequest, LoginResponse, MessageResponse, RecoveryConfirmRequest, RecoveryIdentityRequest,
    RecoveryVerifyCodeRequest, RefreshRequest, RegisterRequest, RegisterResponse, Setup2FARequest,
    SetupTokenResponse, StepTokenResponse, TokenResponse, VerifyEmailRequest, VerifyPinRequest,
)
from ..services import auth_service as svc

# ⚠️ IMPORTANTE: El tag debe ser EXACTAMENTE "Autenticación" (con acento, mayúscula inicial)
# para que no aparezca duplicado en Swagger.
router = APIRouter(prefix="/auth", tags=["Autenticación"])


def _ip(request: Request) -> str:
    return request.client.host if request.client else "desconocida"


# ---------------------------------------------------------------- Registro
@router.post("/register", response_model=RegisterResponse, status_code=201,
             summary="Crea la cuenta (beta cerrada: código de invitación obligatorio)")
async def register(body: RegisterRequest, request: Request):
    return await svc.register(body, _ip(request))


@router.post("/resend-code", response_model=MessageResponse, summary="Reenvía el código de verificación (cada 45 s)")
async def resend_code(body: EmailOnly):
    return await svc.resend_signup_code(body.email)


@router.post("/verify-email", response_model=SetupTokenResponse,
             summary="Verifica el código de 6 dígitos (3 intentos, vence en 10 min)")
async def verify_email(body: VerifyEmailRequest, request: Request):
    return await svc.verify_email(body.email, body.code, _ip(request))


@router.post("/setup-2fa", response_model=TokenResponse, status_code=201,
             summary="Crea el PIN de 4 dígitos y entra a la app")
async def setup_2fa(body: Setup2FARequest, request: Request):
    return await svc.setup_2fa(body.setup_token, body.pin, body.pin_confirm, body.device, _ip(request))


# ---------------------------------------------------------------- Login
@router.post("/login", response_model=LoginResponse, summary="Paso 1: correo y contraseña")
async def login(body: LoginRequest, request: Request):
    return await svc.login(body.email, body.password, body.device, _ip(request))


@router.post("/login/verify-pin", response_model=TokenResponse, summary="Paso 2: PIN de 2FA (5 fallos = bloqueo 30 min)")
async def login_verify_pin(body: VerifyPinRequest, request: Request):
    return await svc.verify_pin_login(body.challenge_token, body.pin, _ip(request))


# ---------------------------------------------------------------- Sesión
@router.post("/refresh", summary="Renueva el acceso con el refresh token (30 días de inactividad máx.)")
async def refresh(body: RefreshRequest):
    return await svc.refresh_session(body.refresh_token)


@router.post("/logout", response_model=MessageResponse, summary="Cierra la sesión de este dispositivo")
async def logout(user: CurrentUser = Depends(get_current_user)):
    await svc.logout(user.id, user.device_id)
    return {"message": "Sesión cerrada."}


# ---------------------------------------------------------------- Perfil del usuario (CORREGIDO)
@router.get("/me", summary="Devuelve el perfil del usuario autenticado")
async def me(user: CurrentUser = Depends(get_current_user)):
    """
    Endpoint protegido: requiere un access_token válido en el header Authorization.
    Devuelve los datos del usuario actualmente logueado.
    
    Solo devuelve los campos que existen en el objeto CurrentUser:
    - id: UUID del usuario
    - device_id: UUID del dispositivo actual
    - email: correo electrónico
    - display_name: nombre para mostrar
    - role: rol del usuario (user, admin, etc.)
    """
    return {
        "id": str(user.id),
        "device_id": str(user.device_id),
        "email": user.email,
        "display_name": user.display_name,
        "role": user.role,
    }


# ---------------------------------------------------------------- Recuperar PIN
@router.post("/recover-pin/request", response_model=MessageResponse, summary="1/4 · Envía el código por correo")
async def recover_request(body: EmailOnly, request: Request):
    return await svc.recovery_request(body.email, _ip(request))


@router.post("/recover-pin/verify-code", response_model=StepTokenResponse, summary="2/4 · Valida el código de 6 dígitos")
async def recover_verify_code(body: RecoveryVerifyCodeRequest, request: Request):
    return await svc.recovery_verify_code(body.email, body.code, _ip(request))


@router.post("/recover-pin/verify-identity", response_model=StepTokenResponse,
             summary="3/4 · Preguntas de seguridad (3 fallos = revisión por soporte)")
async def recover_verify_identity(body: RecoveryIdentityRequest, request: Request):
    return await svc.recovery_verify_identity(body, _ip(request))


@router.post("/recover-pin/confirm", response_model=MessageResponse, summary="4/4 · Nuevo PIN (cierra todas las sesiones)")
async def recover_confirm(body: RecoveryConfirmRequest, request: Request):
    return await svc.recovery_confirm(body.reset_token, body.new_pin, body.new_pin_confirm, _ip(request))