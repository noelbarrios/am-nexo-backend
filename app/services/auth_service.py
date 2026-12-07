"""Lógica de autenticación y registro de IMPULSA.

REGLA CRÍTICA DE TRANSACCIONES
Los contadores de intentos fallidos (código de correo, PIN, preguntas de seguridad) deben GUARDARSE
aunque la petición termine en error. Si se lanzara la excepción dentro de `async with transaction()`,
PostgreSQL haría rollback y el contador nunca subiría (el bloqueo no funcionaría). Por eso esos flujos
guardan el error en una variable, salen del bloque (commit) y SOLO ENTONCES lo lanzan.
"""
import asyncio
import ipaddress
import logging
import uuid
from datetime import timezone as dt_timezone
from zoneinfo import ZoneInfo

import asyncpg
import jwt

from ..core import security as sec
from ..core.config import get_settings
from ..core.db import transaction
from ..core.errors import ImpulsaError
from ..core.redis import get_redis, hit_rate_limit, set_cooldown, try_acquire_slot
from ..schemas.auth import DeviceInfo, RecoveryIdentityRequest, RegisterRequest
from . import email_service as mail

log = logging.getLogger("impulsa.auth")

RESEND_COOLDOWN_MS = 45_000
SETUP_TOKEN_MIN = 15
CHALLENGE_TOKEN_MIN = 5
RECOVERY_TOKEN_MIN = 15
RESET_TOKEN_MIN = 10
RECOVERY_MAX_IDENTITY_FAILS = 3


# ------------------------------------------------------------------ Utilidades
_bg_tasks: set[asyncio.Task] = set()


def _background(coro) -> None:
    """Correos no críticos (bienvenida, alertas): no hacen esperar ni fallar la petición."""
    async def _safe():
        try:
            await coro
        except Exception:
            log.exception("Tarea en segundo plano falló")
    t = asyncio.create_task(_safe())
    _bg_tasks.add(t)
    t.add_done_callback(_bg_tasks.discard)


def _ip(ip: str | None):
    try:
        return ipaddress.ip_address(ip) if ip else None
    except ValueError:
        return None


async def _limit(key: str, limit: int, window_s: int) -> None:
    if not await hit_rate_limit(key, limit, window_s):
        raise ImpulsaError("demasiados_intentos", 429)


def _cool_key(purpose: str, email: str) -> str:
    return f"mailcool:{purpose}:{email}"


def _minutos(m: int) -> str:
    if m >= 120:
        return f"{round(m / 60)} horas"
    return f"{m} minuto{'s' if m != 1 else ''}"


def _check_tz(tz: str) -> None:
    try:
        ZoneInfo(tz)
    except Exception:
        raise ImpulsaError("zona_horaria_invalida", 422)


def _decode(token: str, scope: str) -> dict:
    try:
        return sec.decode_scoped_token(token, scope)
    except jwt.ExpiredSignatureError:
        raise ImpulsaError("sesion_expirada", 401)
    except jwt.InvalidTokenError:
        raise ImpulsaError("token_invalido", 401)


def _check_pins(pin: str, confirm: str) -> None:
    problemas = sec.validate_pin(pin)
    if problemas:
        raise ImpulsaError("pin_debil", 422, problemas[0])
    if pin != confirm:
        raise ImpulsaError("pins_no_coinciden", 422)


_dummy_hash: str | None = None


async def _gastar_tiempo_de_password(password: str) -> None:
    """Si el correo no existe, hacemos igual el cálculo bcrypt: así no se puede adivinar qué correos están registrados por el tiempo de respuesta."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = await asyncio.to_thread(sec.hash_password, "relleno-no-es-una-clave-real")
    await asyncio.to_thread(sec.verify_password, password, _dummy_hash)


async def _audit(conn, actor, action: str, entity: str, entity_id: str, details: dict | None = None, ip: str | None = None):
    await conn.execute(
        "INSERT INTO audit_log(actor_id, action, entity, entity_id, details, ip) VALUES ($1,$2,$3,$4,$5,$6)",
        actor, action, entity, entity_id, details or {}, _ip(ip))


async def _issue_email_code(conn, user_id: uuid.UUID, purpose: str) -> str:
    """Invalida códigos previos del mismo propósito y crea uno nuevo (se guarda solo el hash)."""
    await conn.execute(
        "UPDATE email_codes SET used_at = now() WHERE user_id = $1 AND purpose = $2::code_purpose AND used_at IS NULL",
        user_id, purpose)
    code = sec.generate_email_code()
    await conn.execute(
        """INSERT INTO email_codes(user_id, purpose, code_hash, expires_at)
           VALUES ($1, $2::code_purpose, $3, now() + make_interval(mins => $4))""",
        user_id, purpose, sec.hash_email_code(code, user_id, purpose), sec.EMAIL_CODE_MINUTES)
    return code


async def _check_code(conn, email: str, code: str, purpose: str) -> tuple[uuid.UUID | None, ImpulsaError | None]:
    """Valida un código de 6 dígitos (3 intentos, 10 min). Devuelve (user_id, None) o (None, error).
    NO lanza: el llamador debe hacer commit y luego lanzar el error (ver nota del módulo)."""
    u = await conn.fetchrow("SELECT id FROM users WHERE email = $1::text AND deleted_at IS NULL", email)
    if u is None:   # mismo mensaje que un código erróneo para no revelar si el correo existe
        return None, ImpulsaError("codigo_incorrecto", 400, f"Código incorrecto. Te quedan {sec.EMAIL_CODE_MAX_ATTEMPTS - 1} intentos.")
    uid = u["id"]
    row = await conn.fetchrow(
        """SELECT id, code_hash, attempts, (expires_at < now()) AS expired
             FROM email_codes
            WHERE user_id = $1 AND purpose = $2::code_purpose AND used_at IS NULL
            ORDER BY created_at DESC LIMIT 1 FOR UPDATE""", uid, purpose)
    if row is None:
        return None, ImpulsaError("no_hay_codigo", 400)
    if row["expired"]:
        return None, ImpulsaError("codigo_expirado", 400)
    if row["attempts"] >= sec.EMAIL_CODE_MAX_ATTEMPTS:
        return None, ImpulsaError("codigo_intentos_agotados", 429)
    if not sec.check_email_code(code, uid, purpose, row["code_hash"]):
        intentos = row["attempts"] + 1
        await conn.execute("UPDATE email_codes SET attempts = $2 WHERE id = $1", row["id"], intentos)
        quedan = sec.EMAIL_CODE_MAX_ATTEMPTS - intentos
        msg = f"Código incorrecto. Te quedan {quedan} intento{'s' if quedan != 1 else ''}." if quedan > 0 \
            else "Código incorrecto. Pide un código nuevo."
        return None, ImpulsaError("codigo_incorrecto", 400, msg)
    await conn.execute("UPDATE email_codes SET used_at = now() WHERE id = $1", row["id"])
    return uid, None


async def _create_session(conn, user_id: uuid.UUID, device: DeviceInfo, ip: str | None) -> tuple[dict, bool]:
    """Registra/actualiza el dispositivo (el trigger limita a 3 activos) y emite access + refresh."""
    s = get_settings()
    refresh, refresh_hash = sec.new_refresh_token()
    dev = await conn.fetchrow(
        "SELECT id FROM user_devices WHERE user_id = $1 AND fingerprint = $2 AND revoked_at IS NULL FOR UPDATE",
        user_id, device.fingerprint)
    is_new = dev is None
    if dev:
        device_id = dev["id"]
        await conn.execute(
            """UPDATE user_devices SET refresh_token_hash = $2, last_active_at = now(), last_ip = $3,
                      label = coalesce($4, label), trusted_at = coalesce(trusted_at, now()) WHERE id = $1""",
            device_id, refresh_hash, _ip(ip), device.label)
    else:
        device_id = await conn.fetchval(
            """INSERT INTO user_devices(user_id, fingerprint, label, last_ip, refresh_token_hash, trusted_at)
               VALUES ($1,$2,$3,$4,$5, now()) RETURNING id""",
            user_id, device.fingerprint, device.label, _ip(ip), refresh_hash)
    await conn.execute("UPDATE users SET last_seen_at = now() WHERE id = $1", user_id)
    u = await conn.fetchrow(
        "SELECT id, email::text AS email, display_name, timezone FROM users WHERE id = $1", user_id)
    bundle = {
        "access_token": sec.create_access_token(user_id, device_id),
        "refresh_token": refresh,
        "token_type": "bearer",
        "expires_in": s.access_token_minutes * 60,
        "user": dict(u),
    }
    return bundle, is_new


# ================================================================== REGISTRO
async def register(data: RegisterRequest, ip: str) -> dict:
    await _limit(f"reg:ip:{ip}", 10, 3600)
    faltan = sec.validate_password(data.password)
    if faltan:
        raise ImpulsaError("password_debil", 422, "Tu contraseña no es lo bastante fuerte. " + "; ".join(faltan) + ".")
    _check_tz(data.timezone)
    pw_hash = await asyncio.to_thread(sec.hash_password, data.password)

    user_id = uuid.uuid4()
    try:
        async with transaction() as conn:
            row = await conn.fetchrow(
                "SELECT id, email_verified_at FROM users WHERE email = $1::text AND deleted_at IS NULL", data.email)
            if row and row["email_verified_at"] is not None:
                raise ImpulsaError("email_ya_registrado", 409)
            if row:
                # Registro previo sin verificar: solo reenviamos el código (no se cambia la contraseña ni se
                # gasta otra invitación). Así nadie puede "secuestrar" un registro pendiente de otra persona.
                if not await try_acquire_slot(_cool_key("signup", data.email), RESEND_COOLDOWN_MS):
                    raise ImpulsaError("espera_para_reenviar", 429)
                user_id = row["id"]
            else:
                # Consume la invitación (atómico) y devuelve quién invitó (NULL si es código de admin)
                owner = await conn.fetchval("SELECT fn_consumir_invitacion($1::text, $2::uuid)", data.invitation_code, user_id)
                await conn.execute(
                    """INSERT INTO users(id, email, display_name, password_hash, timezone, country, referred_by)
                       VALUES ($1, $2::text, $3, $4, $5, $6, $7)""",
                    user_id, data.email, data.display_name, pw_hash, data.timezone, data.country, owner)
            code = await _issue_email_code(conn, user_id, "signup")
    except asyncpg.UniqueViolationError:
        raise ImpulsaError("email_ya_registrado", 409)

    await set_cooldown(_cool_key("signup", data.email), RESEND_COOLDOWN_MS)
    # Cuenta ya creada: si el correo falla, el usuario puede pedir reenvío con /auth/resend-code
    await mail.send_verification_code(data.email, code)
    return {"message": "Te enviamos un código de 6 dígitos a tu correo.", "email": data.email, "resend_in_seconds": 45}


async def resend_signup_code(email: str) -> dict:
    """Respuesta genérica siempre: no revela si el correo existe."""
    if not await try_acquire_slot(_cool_key("signup", email), RESEND_COOLDOWN_MS):
        raise ImpulsaError("espera_para_reenviar", 429)
    code = None
    async with transaction() as conn:
        u = await conn.fetchrow(
            "SELECT id FROM users WHERE email = $1::text AND email_verified_at IS NULL AND deleted_at IS NULL", email)
        if u:
            code = await _issue_email_code(conn, u["id"], "signup")
    if code:
        await mail.send_verification_code(email, code)
    return {"message": "Si el correo está pendiente de verificar, te enviamos un código nuevo."}


async def verify_email(email: str, code: str, ip: str) -> dict:
    await _limit(f"verify:ip:{ip}", 30, 900)
    error = None
    uid = None
    async with transaction() as conn:
        uid, error = await _check_code(conn, email, code, "signup")
        if uid is not None:
            await conn.execute("UPDATE users SET email_verified_at = now() WHERE id = $1 AND email_verified_at IS NULL", uid)
            # (el trigger trg_user_code crea aquí el código de invitación propio del usuario)
    if error:
        raise error          # <- ya con commit del contador de intentos
    token = sec.create_scoped_token(uid, "setup_2fa", SETUP_TOKEN_MIN)
    return {"setup_token": token, "expires_in": SETUP_TOKEN_MIN * 60}


# ================================================================== 2FA
async def setup_2fa(setup_token: str, pin: str, pin_confirm: str, device: DeviceInfo, ip: str) -> dict:
    claims = _decode(setup_token, "setup_2fa")
    uid = uuid.UUID(claims["sub"])
    _check_pins(pin, pin_confirm)
    pin_hash = await asyncio.to_thread(sec.hash_pin, pin)

    async with transaction() as conn:
        u = await conn.fetchrow(
            "SELECT email::text AS email, display_name, email_verified_at, pin_hash FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE", uid)
        if u is None or u["email_verified_at"] is None:
            raise ImpulsaError("cuenta_sin_verificar", 403)
        if u["pin_hash"]:
            raise ImpulsaError("pin_ya_configurado", 409)
        await conn.execute(
            "UPDATE users SET pin_hash = $2, pin_set_at = now(), pin_failed_attempts = 0, status = 'active' WHERE id = $1", uid, pin_hash)
        bundle, _ = await _create_session(conn, uid, device, ip)
    _background(mail.send_welcome_email(u["email"], u["display_name"]))
    return bundle


# ================================================================== LOGIN
async def login(email: str, password: str, device: DeviceInfo, ip: str) -> dict:
    await _limit(f"login:ip:{ip}", 30, 900)
    await _limit(f"login:email:{email}", 10, 900)

    async with transaction() as conn:
        u = await conn.fetchrow(
            """SELECT id, password_hash, status::text AS status, email_verified_at, pin_hash,
                      CEIL(GREATEST(EXTRACT(EPOCH FROM (pin_locked_until - now())), 0) / 60)::int AS lock_minutes
                 FROM users WHERE email = $1::text AND deleted_at IS NULL""", email)
        ok = False
        if u and u["password_hash"]:
            ok = await asyncio.to_thread(sec.verify_password, password, u["password_hash"])
        elif not u:
            await _gastar_tiempo_de_password(password)
        if not ok:
            raise ImpulsaError("credenciales_invalidas", 401)

        uid = u["id"]
        if u["status"] in ("blocked", "deleted"):
            raise ImpulsaError("cuenta_no_disponible", 403)
        if u["status"] == "suspended":
            raise ImpulsaError("cuenta_suspendida", 403)
        if u["email_verified_at"] is None:
            return {"status": "email_verification_required",
                    "message": "Verifica tu correo para continuar. Puedes pedir un código nuevo."}
        if not u["pin_hash"]:
            # Verificó el correo pero no terminó de crear su PIN: puede continuar ya mismo
            return {"status": "setup_2fa_required", "expires_in": SETUP_TOKEN_MIN * 60,
                    "setup_token": sec.create_scoped_token(uid, "setup_2fa", SETUP_TOKEN_MIN),
                    "message": "Falta un paso: crea tu PIN de seguridad."}
        if u["lock_minutes"] and u["lock_minutes"] > 0:
            raise ImpulsaError("pin_bloqueado", 423,
                               f"Por seguridad, tu PIN está bloqueado. Podrás intentarlo de nuevo en {_minutos(u['lock_minutes'])}.")

        # Capacidad de dispositivos: se comprueba aquí; la fila se crea al confirmar el PIN, para que
        # alguien que solo conozca la contraseña no pueda llenar tus 3 cupos de dispositivo.
        existente = await conn.fetchval(
            "SELECT 1 FROM user_devices WHERE user_id = $1 AND fingerprint = $2 AND revoked_at IS NULL", uid, device.fingerprint)
        activos = await conn.fetchval("SELECT count(*) FROM user_devices WHERE user_id = $1 AND revoked_at IS NULL", uid)
        max_dispositivos = int(await conn.fetchval("SELECT fn_cfg_num('max_active_devices')"))
        if not existente and activos >= max_dispositivos:
            raise ImpulsaError("max_dispositivos", 403)

    token = sec.create_scoped_token(uid, "pin_challenge", CHALLENGE_TOKEN_MIN,
                                    {"fp": device.fingerprint, "lbl": device.label})
    return {"status": "pin_required", "challenge_token": token, "expires_in": CHALLENGE_TOKEN_MIN * 60,
            "new_device": not existente}


async def verify_pin_login(challenge_token: str, pin: str, ip: str) -> dict:
    claims = _decode(challenge_token, "pin_challenge")
    uid = uuid.UUID(claims["sub"])
    device = DeviceInfo(fingerprint=claims["fp"], label=claims.get("lbl"))
    await _limit(f"pin:ip:{ip}", 40, 900)

    error: ImpulsaError | None = None
    bundle = None
    alerta_bloqueo_a: str | None = None
    async with transaction() as conn:
        u = await conn.fetchrow(
            """SELECT email::text AS email, pin_hash, pin_failed_attempts, status::text AS status,
                      CEIL(GREATEST(EXTRACT(EPOCH FROM (pin_locked_until - now())), 0) / 60)::int AS lock_minutes
                 FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE""", uid)
        if u is None or u["status"] != "active" or not u["pin_hash"]:
            error = ImpulsaError("cuenta_no_disponible", 403)
        elif u["lock_minutes"] and u["lock_minutes"] > 0:
            error = ImpulsaError("pin_bloqueado", 423,
                                 f"Por seguridad, tu PIN está bloqueado. Podrás intentarlo de nuevo en {_minutos(u['lock_minutes'])}.")
        elif await asyncio.to_thread(sec.verify_pin, pin, u["pin_hash"]):
            await conn.execute("UPDATE users SET pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = $1", uid)
            bundle, es_nuevo = await _create_session(conn, uid, device, ip)
            if es_nuevo and await conn.fetchval("SELECT count(*) FROM user_devices WHERE user_id = $1 AND revoked_at IS NULL", uid) > 1:
                await conn.execute(
                    """INSERT INTO notifications(user_id, priority, pref_key, title, body)
                       VALUES ($1, 'critical', 'security', 'Nuevo dispositivo', $2)""",
                    uid, f"Se inició sesión desde un dispositivo nuevo ({device.label or 'sin nombre'}). Si no fuiste tú, cambia tu PIN.")
        else:
            intentos = u["pin_failed_attempts"] + 1
            if intentos >= sec.MAX_PIN_ATTEMPTS:
                await conn.execute(
                    "UPDATE users SET pin_failed_attempts = 0, pin_locked_until = now() + make_interval(mins => $2) WHERE id = $1",
                    uid, sec.PIN_LOCK_MINUTES)
                await _audit(conn, uid, "pin_locked", "user", str(uid), {"minutes": sec.PIN_LOCK_MINUTES}, ip)
                alerta_bloqueo_a = u["email"]
                error = ImpulsaError("pin_bloqueado", 423,
                                     f"Por seguridad, bloqueamos tu PIN durante {sec.PIN_LOCK_MINUTES} minutos. Te avisamos por correo.")
            else:
                await conn.execute("UPDATE users SET pin_failed_attempts = $2 WHERE id = $1", uid, intentos)
                quedan = sec.MAX_PIN_ATTEMPTS - intentos
                error = ImpulsaError("pin_incorrecto", 401,
                                     f"Ese PIN no es correcto. Te quedan {quedan} intento{'s' if quedan != 1 else ''} antes de bloquear tu PIN.")
    if alerta_bloqueo_a:
        _background(mail.send_pin_locked_alert(alerta_bloqueo_a, sec.PIN_LOCK_MINUTES))
    if error:
        raise error          # <- después del commit del contador
    return bundle


# ================================================================== SESIONES
async def refresh_session(refresh_token: str) -> dict:
    """Rota el refresh token. Expira tras 30 días sin actividad."""
    s = get_settings()
    async with transaction() as conn:
        d = await conn.fetchrow(
            """SELECT d.id AS device_id, d.user_id
                 FROM user_devices d JOIN users u ON u.id = d.user_id
                WHERE d.refresh_token_hash = $1 AND d.revoked_at IS NULL
                  AND d.last_active_at > now() - make_interval(days => $2)
                  AND u.status = 'active' AND u.deleted_at IS NULL
                FOR UPDATE OF d""", sec.hash_refresh_token(refresh_token), s.refresh_token_days)
        if d is None:
            raise ImpulsaError("refresh_invalido", 401)
        nuevo, nuevo_hash = sec.new_refresh_token()
        await conn.execute("UPDATE user_devices SET refresh_token_hash = $2, last_active_at = now() WHERE id = $1", d["device_id"], nuevo_hash)
        await conn.execute("UPDATE users SET last_seen_at = now() WHERE id = $1", d["user_id"])
    return {"access_token": sec.create_access_token(d["user_id"], d["device_id"]), "refresh_token": nuevo,
            "token_type": "bearer", "expires_in": s.access_token_minutes * 60}


async def logout(user_id: uuid.UUID, device_id: uuid.UUID) -> None:
    async with transaction() as conn:
        await conn.execute(
            "UPDATE user_devices SET revoked_at = now(), refresh_token_hash = NULL WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL",
            device_id, user_id)


# ================================================================== RECUPERAR PIN
# Flujo: 1) request (correo + código)  2) verify-code  3) verify-identity (preguntas)  4) confirm (nuevo PIN)
async def recovery_request(email: str, ip: str) -> dict:
    """Respuesta SIEMPRE genérica (no revela si el correo existe, ni si el envío falló)."""
    await _limit(f"rec:ip:{ip}", 10, 3600)
    generica = {"message": "Si el correo tiene una cuenta, te enviamos un código de 6 dígitos."}
    if not await try_acquire_slot(_cool_key("pin_recovery", email), RESEND_COOLDOWN_MS):
        return generica
    code = None
    async with transaction() as conn:
        u = await conn.fetchrow(
            "SELECT id FROM users WHERE email = $1::text AND status = 'active' AND pin_hash IS NOT NULL AND deleted_at IS NULL", email)
        if u:
            code = await _issue_email_code(conn, u["id"], "pin_recovery")
    if code:
        try:
            await mail.send_recovery_code(email, code)
        except ImpulsaError:
            pass     # ya quedó en el log; no se le dice al cliente para no revelar que la cuenta existe
    return generica


async def recovery_verify_code(email: str, code: str, ip: str) -> dict:
    await _limit(f"recverify:ip:{ip}", 30, 900)
    uid = error = None
    async with transaction() as conn:
        uid, error = await _check_code(conn, email, code, "pin_recovery")
    if error:
        raise error
    return {"token": sec.create_scoped_token(uid, "pin_recovery_identity", RECOVERY_TOKEN_MIN), "expires_in": RECOVERY_TOKEN_MIN * 60}


async def recovery_verify_identity(data: RecoveryIdentityRequest, ip: str) -> dict:
    """Preguntas de seguridad: mes de creación, fecha de la última tarea y al menos 2 cuentas sociales vinculadas.
    3 fallos => recuperación automática bloqueada 24 h y revisión por soporte humano."""
    claims = _decode(data.identity_token, "pin_recovery_identity")
    uid = uuid.UUID(claims["sub"])
    error: ImpulsaError | None = None
    async with transaction() as conn:
        u = await conn.fetchrow(
            "SELECT created_at, timezone, balance FROM users WHERE id = $1 AND status = 'active' AND deleted_at IS NULL FOR UPDATE", uid)
        if u is None:
            raise ImpulsaError("cuenta_no_disponible", 403)
        tz = ZoneInfo(u["timezone"])
        reales = {r["username"].strip().lstrip("@").lower() for r in await conn.fetch(
            "SELECT username::text AS username FROM social_accounts WHERE user_id = $1 AND status <> 'unlinked'", uid)}
        ultima = await conn.fetchval(
            "SELECT max(verified_at) FROM tasks WHERE user_id = $1 AND verification_status = 'approved'", uid)

        # Sin datos con qué verificar (sin cuentas vinculadas ni tareas) y con saldo: lo revisa una persona
        if not reales and ultima is None and u["balance"] > 0:
            await _audit(conn, uid, "pin_recovery_manual_review", "user", str(uid), {"reason": "sin_factores"}, ip)
            error = ImpulsaError("recuperacion_bloqueada", 423)
        else:
            mes_ok = u["created_at"].astimezone(tz).strftime("%Y-%m") == data.created_month
            necesarias = min(2, len(reales))
            cuentas_ok = len(reales & set(data.linked_accounts)) >= necesarias
            if ultima is None:
                tarea_ok = True
            else:
                dia_real = ultima.astimezone(tz).date()
                tarea_ok = data.last_task_date is not None and abs((dia_real - data.last_task_date).days) <= 1
            if not (mes_ok and cuentas_ok and tarea_ok):
                r = get_redis()
                key = f"recfail:{uid}"
                fallos = await r.incr(key)
                if fallos == 1:
                    await r.expire(key, 86400)
                if fallos >= RECOVERY_MAX_IDENTITY_FAILS:
                    await conn.execute("UPDATE users SET pin_locked_until = now() + interval '24 hours' WHERE id = $1", uid)
                    await _audit(conn, uid, "pin_recovery_locked", "user", str(uid), {"fails": fallos}, ip)
                    error = ImpulsaError("recuperacion_bloqueada", 423)
                else:
                    quedan = RECOVERY_MAX_IDENTITY_FAILS - fallos
                    error = ImpulsaError("identidad_no_verificada", 403,
                                         f"Esos datos no coinciden con tu cuenta. Te quedan {quedan} intento{'s' if quedan != 1 else ''}.")
            else:
                await get_redis().delete(f"recfail:{uid}")
    if error:
        raise error
    return {"token": sec.create_scoped_token(uid, "pin_reset", RESET_TOKEN_MIN), "expires_in": RESET_TOKEN_MIN * 60}


async def recovery_confirm(reset_token: str, new_pin: str, new_pin_confirm: str, ip: str) -> dict:
    claims = _decode(reset_token, "pin_reset")
    uid = uuid.UUID(claims["sub"])
    _check_pins(new_pin, new_pin_confirm)         # se valida ANTES de consumir el token
    pin_hash = await asyncio.to_thread(sec.hash_pin, new_pin)
    # Un solo uso: si alguien reutiliza el mismo token, se rechaza
    if not await get_redis().set(f"used:{claims['jti']}", "1", nx=True, ex=RESET_TOKEN_MIN * 60 + 60):
        raise ImpulsaError("token_invalido", 401)
    async with transaction() as conn:
        u = await conn.fetchrow(
            """UPDATE users SET pin_hash = $2, pin_set_at = now(), pin_failed_attempts = 0, pin_locked_until = NULL
                WHERE id = $1 AND status = 'active' AND deleted_at IS NULL RETURNING email::text AS email""", uid, pin_hash)
        if u is None:
            raise ImpulsaError("cuenta_no_disponible", 403)
        # Se invalidan TODOS los dispositivos registrados (doc. 6.5, paso 6)
        await conn.execute("UPDATE user_devices SET revoked_at = now(), refresh_token_hash = NULL WHERE user_id = $1 AND revoked_at IS NULL", uid)
        await _audit(conn, uid, "pin_reset", "user", str(uid), {}, ip)
    await get_redis().delete(f"recfail:{uid}")
    _background(mail.send_pin_changed_alert(u["email"]))
    return {"message": "Listo, tu PIN fue cambiado. Por seguridad cerramos tus sesiones: inicia sesión de nuevo."}
