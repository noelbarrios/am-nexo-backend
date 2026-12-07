"""Pruebas sin base de datos: plantillas de correo, schemas, tokens con alcance y errores."""
import os

os.environ.setdefault("DATABASE_URL", "postgresql://x:x@localhost/x")
os.environ.setdefault("REDIS_URL", "redis://localhost")
os.environ.setdefault("PIN_PEPPER", "p" * 40)
os.environ.setdefault("JWT_SECRET", "j" * 40)

import jwt
import pytest
from pydantic import ValidationError

from app.core import security as sec
from app.schemas.auth import RecoveryIdentityRequest, RegisterRequest
from app.services import email_service as mail


def _registro(**kw):
    base = dict(email="  Juan@Ejemplo.COM ", display_name="Juan  Pérez", password="Abcdef1!",
                invitation_code="juan2026", country="cu")
    base.update(kw)
    return RegisterRequest(**base)


def test_register_normaliza_datos():
    r = _registro()
    assert r.email == "juan@ejemplo.com"
    assert r.invitation_code == "JUAN2026"
    assert r.display_name == "Juan Pérez"
    assert r.country == "CU"


@pytest.mark.parametrize("campo,valor", [("invitation_code", "ab"), ("invitation_code", "AB-12345"),
                                         ("display_name", "<script>"), ("email", "no-es-correo")])
def test_register_rechaza_datos_malos(campo, valor):
    with pytest.raises(ValidationError):
        _registro(**{campo: valor})


def test_identidad_normaliza_usernames():
    r = RecoveryIdentityRequest(identity_token="x" * 30, created_month="2026-03",
                                linked_accounts=["@Juan.Fotos", " TikTokJuan ", "  "])
    assert r.linked_accounts == ["juan.fotos", "tiktokjuan"]
    with pytest.raises(ValidationError):
        RecoveryIdentityRequest(identity_token="x" * 30, created_month="2026-13", linked_accounts=["a"])


def test_plantilla_verificacion_tiene_codigo_y_colores():
    asunto, html, texto = mail.render_verification_email("472819")
    assert "472819" in asunto and "472819" in html and "472819" in texto
    assert "#FF6B00" in html and "#1A1A2E" in html and "IMPULSA" in html


def test_plantilla_bienvenida_escapa_html():
    _, html, _ = mail.render_welcome_email('<img src=x onerror=alert(1)> Ana')
    assert "<img src=x" not in html and "&lt;img" in html


def test_plantilla_recuperacion():
    asunto, html, _ = mail.render_recovery_email("000123")
    assert "000123" in html and "recuperar" in asunto.lower()


def test_tokens_con_alcance_no_sirven_como_acceso():
    t = sec.create_scoped_token("u1", "pin_challenge", 5, {"fp": "abc"})
    assert sec.decode_scoped_token(t, "pin_challenge")["fp"] == "abc"
    with pytest.raises(jwt.InvalidTokenError):
        sec.decode_scoped_token(t, "setup_2fa")        # otro alcance
    with pytest.raises(jwt.InvalidTokenError):
        sec.decode_access_token(t)                      # no es un token de acceso
    with pytest.raises(ValueError):
        sec.create_scoped_token("u1", "access", 5)


def test_token_de_acceso_no_sirve_como_paso_intermedio():
    a = sec.create_access_token("u1", "d1")
    with pytest.raises(jwt.InvalidTokenError):
        sec.decode_scoped_token(a, "pin_challenge")


def test_todos_los_codigos_de_error_de_la_bd_tienen_mensaje():
    from app.core.errors import ERRORES
    import re
    sql = open("db/schema.sql", encoding="utf-8").read()
    codigos = set(re.findall(r"IMPULSA:([a-z_0-9]+)", sql))
    faltan = sorted(c for c in codigos if c not in ERRORES)
    assert faltan == [], f"Códigos de la BD sin mensaje amable: {faltan}"
