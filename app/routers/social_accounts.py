"""
Endpoints de Cuentas Sociales.
"""
from uuid import UUID

from fastapi import APIRouter, Depends

from ..core.deps import CurrentUser, get_current_user
from ..schemas.social_accounts import (
    ConnectSocialAccountRequest, PauseSocialAccountRequest, SocialAccountListResponse, SocialAccountOut,
)
from ..services import social_accounts_service as svc

router = APIRouter(prefix="/social-accounts", tags=["cuentas sociales"])


@router.post("/connect", response_model=SocialAccountOut, status_code=201, summary="Conectar cuenta social")
async def connect(body: ConnectSocialAccountRequest, user: CurrentUser = Depends(get_current_user)):
    """
    Conectar una nueva cuenta social.
    Valida máximo 2 cuentas por plataforma y cooldown de 48h.
    """
    return await svc.connect_account(user.id, body.platform, body.username, body.declared_age)


@router.get("", response_model=SocialAccountListResponse, summary="Listar cuentas sociales")
async def list_accounts(user: CurrentUser = Depends(get_current_user)):
    """Lista todas las cuentas sociales conectadas del usuario"""
    return await svc.get_accounts(user.id)


@router.get("/{account_id}", response_model=SocialAccountOut, summary="Detalle de cuenta social")
async def get_account(account_id: UUID, user: CurrentUser = Depends(get_current_user)):
    """Obtener detalle de una cuenta social específica"""
    return await svc.get_account(user.id, account_id)


@router.post("/{account_id}/pause", response_model=SocialAccountOut, summary="Pausar cuenta social")
async def pause_account(
    account_id: UUID,
    body: PauseSocialAccountRequest,
    user: CurrentUser = Depends(get_current_user)
):
    """Pausar cuenta social por X horas (1-720)"""
    return await svc.pause_account(user.id, account_id, body.reason, body.hours)


@router.post("/{account_id}/resume", response_model=SocialAccountOut, summary="Reanudar cuenta social")
async def resume_account(account_id: UUID, user: CurrentUser = Depends(get_current_user)):
    """Reanudar cuenta social pausada"""
    return await svc.resume_account(user.id, account_id)


@router.delete("/{account_id}", summary="Desvincular cuenta social")
async def unlink_account(account_id: UUID, user: CurrentUser = Depends(get_current_user)):
    """
    Desvincular cuenta social (soft delete).
    Cooldown de 48h antes de poder volver a vincular la misma cuenta.
    """
    return await svc.unlink_account(user.id, account_id)