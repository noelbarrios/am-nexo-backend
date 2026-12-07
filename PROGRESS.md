# PROGRESS.md - Estado del Proyecto AM NEXO
> LEER ESTE ARCHIVO PRIMERO antes de tocar cualquier codigo.
> Al terminar tu trabajo, ACTUALIZA este archivo y haz commit.

## Ultima actualizacion: 2026-12-07 (por: coordinador)

## COMPLETADO
- [x] Docker: PostgreSQL 16 + Redis 7 corriendo
- [x] Schema BD: 32 tablas creadas
- [x] Seed: reglas de negocio cargadas (3 tareas/dia, referidos 15/5/2)
- [x] Auth completo: register, verify-email, setup-2fa, login, verify-pin, refresh, logout, /me
- [x] JWT access (15 min) + refresh (30 dias), PIN 2FA con pepper+bcrypt
- [x] Handlers de excepciones (ImpulsaError, DB, validacion)
- [x] Modulo de Tareas: available, pending, submit, history, daily-limit
- [x] Modulo de Billetera: balance, movements
- [x] Modulo de Cuentas Sociales: connect, list, get, pause, resume, unlink
- [x] Sistema de security_levels (4 niveles de antiguedad)
- [x] Landing page Next.js + Tailwind (branding AM NEXO)
- [x] README.md con documentacion completa
- [x] HANDOFF_GEMINI.md para frontend developer
- [x] Seed de datos: 5 tareas de prueba + 1 cuenta social activa

## EN PROGRESO
- [ ] Gemini: construyendo frontend (Fase 1: Auth + Fase 2: Dashboard)

## PENDIENTE
- [ ] Modulo de Referidos (endpoints + logica multinivel 15/5/2)
- [ ] Modulo de Notificaciones (push + preferencias)
- [ ] Modulo P2P / Apoyo Mutuo (marketplace + contratos + chat)
- [ ] Verificacion de tareas con IA (analizar screenshots)
- [ ] Sistema de disputas P2P
- [ ] KYC / verificacion de identidad
- [ ] Deploy a produccion

## REGLAS DE CONVIVENCIA
1. Cada IA trabaja SOLO en los archivos de su modulo.
2. NADIE edita app/main.py salvo el coordinador.
3. NADIE edita app/core/config.py ni app/core/security.py.
4. Errores siempre con ImpulsaError("codigo", status, "mensaje").
5. Endpoints protegidos: usar CurrentUser = Depends(get_current_user).
6. Al terminar: actualizar ESTE archivo + git commit.

## CREDENCIALES DE PRUEBA
- Email: noel13@impulsa.app
- Password: Xk9#mP2$vL7@qR4!wN8&zT5*
- PIN: 7394
- Codigo de invitacion: IMPULSA2026
