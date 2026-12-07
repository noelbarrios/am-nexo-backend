"""Traduce los errores de negocio de PostgreSQL ('IMPULSA:<codigo>') a respuestas HTTP.

Regla de UX (sección 15 del documento maestro): nunca jerga técnica, nunca culpar al usuario,
siempre decir qué hacer. Por eso el mensaje es siempre amable y accionable.
"""
import asyncpg
from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# código -> (HTTP, mensaje para el usuario)
ERRORES: dict[str, tuple[int, str]] = {
    # Registro / invitaciones
    "codigo_invalido": (400, "Ese código de invitación no es válido o ya venció. Pídele uno nuevo a tu invitador."),
    "codigo_agotado": (400, "Ese código ya alcanzó su límite de usos. Pídele otro a tu invitador."),
    "usuario_no_existe": (404, "No encontramos esa cuenta."),
    "usuario_no_activo": (403, "Tu cuenta no está activa en este momento. Revisa tu correo o contacta a soporte."),
    "seguridad_incompleta": (403, "Antes de retirar, verifica tu correo y crea tu PIN de seguridad."),
    # Dinero
    "saldo_insuficiente": (402, "No tienes saldo suficiente para esta operación. Puedes recargar desde tu billetera."),
    "saldo_congelado": (403, "Tu saldo está en revisión temporal. Completa tu plan de recuperación para liberarlo."),
    "retiros_pausados": (403, "Tus retiros están pausados temporalmente. Completa tus tareas diarias para reactivarlos."),
    "wartime_retiros_pausados": (503, "Por alta demanda, los retiros están en pausa temporal. Tu saldo está seguro; vuelve en 24 horas."),
    "monto_minimo": (400, "El monto es menor al mínimo permitido para retirar."),
    "limite_diario_retiro": (429, "Llegaste al límite de retiro de hoy. Puedes seguir mañana."),
    "limite_mensual_retiro": (429, "Llegaste al límite de retiro de este mes. Sube de nivel completando más tareas."),
    "kyc_requerido": (403, "Para retirar más, completa tu verificación de identidad en QvaPay."),
    "retiro_no_existe": (404, "No encontramos ese retiro."),
    "deposito_no_existe": (404, "No encontramos esa recarga."),
    "movements_inmutable": (500, "Ocurrió un problema interno. Tu saldo no cambió."),
    # Tareas / cuentas sociales
    "tarea_no_existe": (404, "No encontramos esa tarea."),
    "max_cuentas_por_red": (400, "Ya tienes el máximo de cuentas en esa red social."),
    "cooldown_revinculacion": (400, "Acabas de desvincular esa cuenta. Podrás volver a vincularla en 48 horas."),
    "max_dispositivos": (403, "Ya tienes 3 dispositivos activos. Cierra sesión en uno desde Perfil → Seguridad."),
    # P2P
    "p2p_bloqueado": (403, "Completa tus 3 tareas diarias para desbloquear el Apoyo Mutuo."),
    "contrato_no_existe": (404, "No encontramos ese intercambio."),
    "contrato_no_activo": (409, "Ese intercambio ya no está activo."),
    "contrato_no_completado": (409, "Solo puedes calificar un intercambio ya completado."),
    "no_participante": (403, "No participas en ese intercambio."),
    # SMM / tienda
    "servicio_no_disponible": (404, "Ese servicio no está disponible ahora mismo."),
    "cantidad_fuera_de_rango": (400, "La cantidad está fuera del rango permitido para este servicio."),
    "orden_no_existe": (404, "No encontramos ese pedido."),
    "monto_reembolso_invalido": (400, "El monto de reembolso no es válido."),
    # Autenticación y registro
    "email_ya_registrado": (409, "Ese correo ya tiene una cuenta. Inicia sesión o recupera tu acceso."),
    "password_debil": (422, "Tu contraseña no es lo bastante fuerte."),
    "pin_debil": (422, "Ese PIN es muy fácil de adivinar. Elige otro."),
    "pins_no_coinciden": (422, "Los dos PIN no coinciden. Inténtalo de nuevo."),
    "zona_horaria_invalida": (422, "No reconocimos tu zona horaria."),
    "credenciales_invalidas": (401, "Correo o contraseña incorrectos."),
    "cuenta_sin_verificar": (403, "Primero verifica tu correo electrónico."),
    "cuenta_suspendida": (403, "Tu cuenta está en revisión. Escríbele a soporte para recuperarla."),
    "cuenta_no_disponible": (403, "Esta cuenta no está disponible."),
    "codigo_incorrecto": (400, "Código incorrecto."),
    "codigo_expirado": (400, "Ese código venció. Pide uno nuevo."),
    "codigo_intentos_agotados": (429, "Agotaste los intentos de este código. Pide uno nuevo."),
    "no_hay_codigo": (400, "No hay un código pendiente. Pide uno nuevo."),
    "espera_para_reenviar": (429, "Espera unos segundos antes de pedir otro código."),
    "sesion_expirada": (401, "Tu sesión venció. Vuelve a empezar."),
    "token_invalido": (401, "Este paso ya no es válido. Vuelve a empezar."),
    "refresh_invalido": (401, "Tu sesión venció. Inicia sesión de nuevo."),
    "pin_ya_configurado": (409, "Tu PIN ya está configurado."),
    "pin_incorrecto": (401, "Ese PIN no es correcto."),
    "pin_bloqueado": (423, "Por seguridad, tu PIN está bloqueado temporalmente."),
    "identidad_no_verificada": (403, "Esos datos no coinciden con tu cuenta."),
    "recuperacion_bloqueada": (423, "Por seguridad, la recuperación automática quedó bloqueada. Escríbele a soporte y verificaremos tu identidad."),
    "demasiados_intentos": (429, "Demasiados intentos. Espera unos minutos e inténtalo de nuevo."),
    "email_no_enviado": (502, "No pudimos enviar el correo ahora mismo. Inténtalo de nuevo en un momento."),
}


class ImpulsaError(Exception):
    """Error de negocio lanzado desde Python (misma forma que los de la BD)."""

    def __init__(self, code: str, status: int = 400, message: str | None = None):
        self.code, self.status = code, status
        self.message = message or ERRORES.get(code, (status, "No pudimos completar la acción. Inténtalo de nuevo."))[1]
        super().__init__(code)


def _respuesta(code: str, status: int, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


async def handle_impulsa_error(_: Request, exc: ImpulsaError) -> JSONResponse:
    return _respuesta(exc.code, exc.status, exc.message)


async def handle_db_error(_: Request, exc: asyncpg.PostgresError) -> JSONResponse:
    """Errores 'IMPULSA:xxx' de las funciones SQL -> respuesta amable. Cualquier otro -> 500 genérico."""
    texto = getattr(exc, "message", "") or ""
    if texto.startswith("IMPULSA:"):
        code = texto.split(":", 1)[1].strip()
        status, msg = ERRORES.get(code, (400, "No pudimos completar la acción. Inténtalo de nuevo."))
        return _respuesta(code, status, msg)
    return _respuesta("error_interno", 500, "Tuvimos un problema de nuestro lado. Tu dinero está seguro; intenta de nuevo en unos minutos.")


_MSG_VALIDACION = {
    "missing": "Este campo es obligatorio.",
    "string_too_short": "Es demasiado corto.",
    "string_too_long": "Es demasiado largo.",
    "string_pattern_mismatch": "El formato no es válido.",
    "value_error": "El formato no es válido.",
    "uuid_parsing": "El formato no es válido.",
    "date_from_datetime_parsing": "La fecha no es válida.",
    "date_parsing": "La fecha no es válida.",
}


async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Los errores de formato de pydantic llegan al frontend sin jerga ni detalles internos."""
    campos = [
        {"field": ".".join(str(p) for p in e.get("loc", ()) if p not in ("body", "query", "path")),
         "message": _MSG_VALIDACION.get(e.get("type", ""), "Dato no válido.")}
        for e in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"error": {
        "code": "datos_invalidos", "message": "Revisa los datos ingresados e inténtalo de nuevo.", "fields": campos}})
