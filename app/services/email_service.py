"""Correo transaccional con Resend (https://resend.com).

- Plantilla HTML con tablas e inline-CSS (compatible con Gmail/Outlook/móviles), colores de IMPULSA.
- La librería `resend` es síncrona: se ejecuta en un hilo para no bloquear el event loop.
- Si Resend falla se registra el detalle en el log y se lanza ImpulsaError("email_no_enviado", 502),
  que el frontend recibe como un mensaje claro y sin jerga.
- Desarrollo: sin RESEND_API_KEY el correo NO se envía y el contenido se imprime en el log.
  En producción la API key es obligatoria (lo valida config.py).
"""
import asyncio
import html
import logging

import resend

from ..core.config import get_settings
from ..core.errors import ImpulsaError

log = logging.getLogger("impulsa.email")

NARANJA = "#FF6B00"
AZUL = "#1A1A2E"
GRIS_TEXTO = "#4A4A5A"
GRIS_FONDO = "#F4F5F7"


# ------------------------------------------------------------------ Plantilla base
def _logo_html() -> str:
    s = get_settings()
    if s.logo_url:
        return (f'<img src="{html.escape(s.logo_url, quote=True)}" alt="IMPULSA" height="40" '
                'style="display:block;border:0;height:40px;width:auto;">')
    # Logotipo en texto/CSS: no depende de imágenes remotas (muchos clientes las bloquean por defecto)
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td width="40" height="40" align="center" valign="middle" style="background:{NARANJA};border-radius:10px;'
        'color:#ffffff;font:bold 24px Arial,Helvetica,sans-serif;line-height:40px;">&#8593;</td>'
        '<td style="padding-left:12px;color:#ffffff;font:bold 24px Arial,Helvetica,sans-serif;letter-spacing:3px;">'
        'IMPULSA</td></tr></table>'
    )


def _layout(preheader: str, titulo: str, cuerpo_html: str, nota_pie: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(titulo)}</title></head>
<body style="margin:0;padding:0;background:{GRIS_FONDO};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:{GRIS_FONDO};">{html.escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:{GRIS_FONDO};">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"
         style="width:100%;max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;">
    <tr><td style="background:{AZUL};padding:22px 28px;">{_logo_html()}</td></tr>
    <tr><td style="height:4px;background:{NARANJA};font-size:0;line-height:0;">&nbsp;</td></tr>
    <tr><td style="padding:32px 28px 8px 28px;font-family:Arial,Helvetica,sans-serif;color:{GRIS_TEXTO};font-size:16px;line-height:24px;">
      <h1 style="margin:0 0 16px 0;font-size:22px;line-height:28px;color:{AZUL};">{html.escape(titulo)}</h1>
      {cuerpo_html}
    </td></tr>
    <tr><td style="padding:16px 28px 28px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8A8A99;border-top:1px solid #ECECF1;">
      {nota_pie}<br>&mdash; Equipo IMPULSA<br>
      Nunca te pediremos tu PIN ni tu contraseña por correo, chat o redes sociales.
    </td></tr>
  </table>
</td></tr></table></body></html>"""


def _caja_codigo(codigo: str) -> str:
    return (f'<div style="margin:20px 0;padding:18px;text-align:center;background:{GRIS_FONDO};'
            f'border:2px dashed {NARANJA};border-radius:12px;font:bold 34px/40px \'Courier New\',monospace;'
            f'letter-spacing:10px;color:{AZUL};">{html.escape(codigo)}</div>')


def _boton(texto: str, url: str) -> str:
    return (f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0;"><tr>'
            f'<td style="background:{NARANJA};border-radius:10px;"><a href="{html.escape(url, quote=True)}" '
            'style="display:inline-block;padding:14px 28px;font:bold 16px Arial,Helvetica,sans-serif;'
            f'color:#ffffff;text-decoration:none;">{html.escape(texto)}</a></td></tr></table>')


# ------------------------------------------------------------------ Contenido de cada correo
def render_verification_email(code: str) -> tuple[str, str, str]:
    """(asunto, html, texto_plano)"""
    asunto = f"{code} es tu código de verificación de IMPULSA"
    cuerpo = ("<p style='margin:0 0 8px 0;'>Usa este código para verificar tu correo y terminar de crear tu cuenta:</p>"
              f"{_caja_codigo(code)}"
              "<p style='margin:0;'>Vence en <strong>10 minutos</strong>. Tienes 3 intentos para ingresarlo.</p>")
    pie = "Si no creaste una cuenta en IMPULSA, ignora este correo: nadie podrá entrar sin este código."
    texto = (f"Tu código de verificación de IMPULSA es: {code}\n\nVence en 10 minutos. Tienes 3 intentos.\n"
             "Si no creaste una cuenta, ignora este correo.\n\n— Equipo IMPULSA")
    return asunto, _layout("Tu código vence en 10 minutos", "Verifica tu correo", cuerpo, pie), texto


def render_recovery_email(code: str) -> tuple[str, str, str]:
    asunto = f"{code} es tu código para recuperar tu acceso a IMPULSA"
    cuerpo = ("<p style='margin:0 0 8px 0;'>Pediste recuperar tu PIN de seguridad. Ingresa este código en la app:</p>"
              f"{_caja_codigo(code)}"
              "<p style='margin:0 0 8px 0;'>Vence en <strong>10 minutos</strong>. Después te haremos unas preguntas "
              "sobre tu cuenta para confirmar que eres tú.</p>"
              f"<p style='margin:0;color:{NARANJA};'><strong>&iquest;No fuiste tú?</strong> No compartas este código con nadie "
              "y cambia tu contrase&ntilde;a.</p>")
    pie = "Recibiste este correo porque alguien pidió recuperar el PIN de esta cuenta."
    texto = (f"Tu código para recuperar el acceso a IMPULSA es: {code}\n\nVence en 10 minutos.\n"
             "Si no fuiste tú, no lo compartas con nadie.\n\n— Equipo IMPULSA")
    return asunto, _layout("Código para recuperar tu PIN", "Recupera tu acceso", cuerpo, pie), texto


def render_welcome_email(name: str) -> tuple[str, str, str]:
    s = get_settings()
    nombre = html.escape(name.strip().split(" ")[0] or "creador")
    asunto = "¡Bienvenido a IMPULSA!"
    paso = lambda n, t: (f"<tr><td width='32' valign='top' style='padding:6px 0;'>"  # noqa: E731
                         f"<div style='width:26px;height:26px;border-radius:13px;background:{NARANJA};color:#fff;"
                         f"text-align:center;font:bold 14px/26px Arial,sans-serif;'>{n}</div></td>"
                         f"<td style='padding:6px 0 6px 8px;'>{t}</td></tr>")
    cuerpo = (f"<p style='margin:0 0 12px 0;'>Hola <strong>{nombre}</strong>, tu cuenta ya está protegida y lista.</p>"
              "<p style='margin:0 0 8px 0;'>Así funciona IMPULSA, sin humo:</p>"
              "<table role='presentation' cellpadding='0' cellspacing='0' border='0' width='100%'>"
              + paso(1, "Vincula tus redes sociales y cuéntanos su antigüedad: así protegemos tus cuentas de baneos.")
              + paso(2, "Completa tus <strong>3 tareas diarias</strong>. Son tu aporte al mantenimiento de la plataforma y "
                        "desbloquean el Apoyo Mutuo (crecimiento gratis).")
              + paso(3, "Desde la tarea #4 de cada día, <strong>ganas el 80%</strong> de lo que paga cada tarea.")
              + "</table>"
              "<p style='margin:14px 0 0 0;'>No te haremos millonario. Pero cada centavo que ganes es real y lo puedes "
              "usar en recargas, gift cards o retirar en cripto.</p>"
              + _boton("Abrir IMPULSA", s.app_base_url))
    pie = "Recibiste este correo porque creaste una cuenta en IMPULSA."
    texto = (f"Hola {name.strip().split(' ')[0] or 'creador'}, tu cuenta de IMPULSA está lista.\n\n"
             "1) Vincula tus redes sociales.\n2) Completa tus 3 tareas diarias (mantenimiento + desbloquean el Apoyo Mutuo).\n"
             f"3) Desde la tarea #4 ganas el 80%.\n\nAbre la app: {s.app_base_url}\n\n— Equipo IMPULSA")
    return asunto, _layout("Tu cuenta está lista", "¡Bienvenido a IMPULSA!", cuerpo, pie), texto


def render_pin_locked_email(minutes: int) -> tuple[str, str, str]:
    asunto = "Bloqueamos tu PIN temporalmente por seguridad"
    cuerpo = (f"<p style='margin:0 0 12px 0;'>Hubo <strong>5 intentos fallidos</strong> de ingresar el PIN de tu cuenta. "
              f"Por seguridad lo bloqueamos durante <strong>{minutes} minutos</strong>.</p>"
              "<p style='margin:0;'>Si fuiste tú, espera y vuelve a intentarlo. Si no fuiste tú, usa "
              "&ldquo;&iquest;Olvidaste tu PIN?&rdquo; en la app para recuperar tu acceso y cambia tu contraseña.</p>")
    texto = (f"Hubo 5 intentos fallidos de ingresar tu PIN. Lo bloqueamos {minutes} minutos por seguridad.\n"
             "Si no fuiste tú, recupera tu acceso desde la app y cambia tu contraseña.\n\n— Equipo IMPULSA")
    return asunto, _layout("Tu PIN fue bloqueado temporalmente", "Alerta de seguridad", cuerpo,
                           "Este aviso se envía automáticamente cuando detectamos intentos fallidos."), texto


def render_pin_changed_email() -> tuple[str, str, str]:
    asunto = "Tu PIN de IMPULSA fue cambiado"
    cuerpo = ("<p style='margin:0 0 12px 0;'>El PIN de tu cuenta se cambió correctamente y cerramos la sesión en todos "
              "tus dispositivos por seguridad.</p>"
              f"<p style='margin:0;color:{NARANJA};'><strong>&iquest;No fuiste tú?</strong> Escr&iacute;bele a soporte de inmediato.</p>")
    texto = ("Tu PIN de IMPULSA fue cambiado y cerramos tus sesiones abiertas.\n"
             "Si no fuiste tú, escríbele a soporte de inmediato.\n\n— Equipo IMPULSA")
    return asunto, _layout("Tu PIN fue cambiado", "PIN actualizado", cuerpo,
                           "Este aviso se envía cada vez que cambia el PIN de la cuenta."), texto


# ------------------------------------------------------------------ Envío
def _enmascarar(email: str) -> str:
    local, _, dominio = email.partition("@")
    return f"{local[:1]}***@{dominio}"


def _send_sync(to: str, asunto: str, cuerpo_html: str, texto: str, tag: str) -> None:
    s = get_settings()
    if not s.resend_api_key:
        # Solo desarrollo (en producción config.py impide arrancar sin API key)
        log.warning("[DEV] RESEND_API_KEY vacía. Correo NO enviado a %s | %s\n%s", to, asunto, texto)
        return
    resend.api_key = s.resend_api_key
    resend.Emails.send({
        "from": s.email_from,
        "to": [to],
        "subject": asunto,
        "html": cuerpo_html,
        "text": texto,
        "tags": [{"name": "type", "value": tag}],
    })


async def _deliver(to: str, rendered: tuple[str, str, str], tag: str) -> None:
    asunto, cuerpo_html, texto = rendered
    try:
        await asyncio.to_thread(_send_sync, to, asunto, cuerpo_html, texto, tag)
        log.info("Correo '%s' enviado a %s", tag, _enmascarar(to))
    except Exception as exc:  # resend lanza distintos tipos según versión (red, 4xx, 5xx)
        log.error("Resend falló al enviar '%s' a %s: %s: %s", tag, _enmascarar(to), type(exc).__name__, exc)
        raise ImpulsaError("email_no_enviado", 502) from exc


async def send_verification_code(email: str, code: str) -> None:
    await _deliver(email, render_verification_email(code), "verification_code")


async def send_recovery_code(email: str, code: str) -> None:
    await _deliver(email, render_recovery_email(code), "recovery_code")


async def send_welcome_email(email: str, name: str) -> None:
    await _deliver(email, render_welcome_email(name), "welcome")


async def send_pin_locked_alert(email: str, minutes: int) -> None:
    await _deliver(email, render_pin_locked_email(minutes), "pin_locked")


async def send_pin_changed_alert(email: str) -> None:
    await _deliver(email, render_pin_changed_email(), "pin_changed")
