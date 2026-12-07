# AM NEXO Backend v3.0.0

## 📋 Descripción del Proyecto

**AM NEXO** es una fintech latinoamericana que permite a los usuarios ganar dinero real completando tareas de engagement en redes sociales (dar like, comentar, seguir) y mediante un sistema de referidos multinivel. Su núcleo es el "Apoyo Mutuo" (P2P), desbloqueable al completar tareas diarias.

**Usuario final:** Latinoamericanos de 15-35 años.
**Modelo de negocio:** Plataforma de economía colaborativa y micro-tareas.
**Estado actual:** Beta cerrada (solo por código de invitación).

## 🏗️ Arquitectura Técnica
- **Backend:** FastAPI (Python 3.12)
- **Base de datos:** PostgreSQL 16 (via asyncpg)
- **Caché/Rate-limiting:** Redis 7
- **Autenticación:** JWT + 2FA (PIN de 4 dígitos)

## 🏗️ Arquitectura Técnica

### Stack
- **Backend:** FastAPI (Python 3.12)
- **Base de datos:** PostgreSQL 16 (via asyncpg)
- **Caché/Rate-limiting:** Redis 7
- **Contenedor:** Docker + Docker Compose
- **Autenticación:** JWT + 2FA (PIN de 4 dígitos)
- **Emails:** Resend (en dev se loguean a consola)

### Requisitos del Sistema
- Python 3.12+
- Docker Desktop (en Windows con WSL2)
- PostgreSQL 16 (corriendo en contenedor)
- Redis 7 (corriendo en contenedor)

---

## 📁 Estructura del Proyecto
Impulsa/
├── app/
│ ├── main.py # Entry point de FastAPI
│ ├── routers/
│ │ └── auth.py # Endpoints de autenticación
│ ├── core/
│ │ ├── config.py # Configuración (Settings, aliases)
│ │ ├── security.py # JWT, hash_password, hash_pin
│ │ ├── deps.py # Dependencias (CurrentUser)
│ │ ├── db.py # Pool asyncpg
│ │ └── errors.py # ImpulsaError personalizada
│ ├── services/
│ │ ├── auth_service.py # Lógica de registro/login/2FA
│ │ └── email_service.py # Envío de correos
│ └── schemas/
│ └── auth.py # Pydantic models (Request/Response)
├── migrations/ # SQL de creación de 32 tablas
├── seed/ # Datos iniciales (reglas de negocio)
├── venv/ # Entorno virtual Python
├── docker-compose.yml # PostgreSQL + Redis
├── .env # Variables de entorno (NO commitear)
└── README.md # Este archivo

---

## 🚀 Cómo Ejecutar el Proyecto

### 1. Iniciar base de datos (Terminal 1 - dejar corriendo)
```powershell
docker compose up -d
2. Activar entorno virtual
powershell
.\venv\Scripts\Activate.ps1
3. Iniciar servidor FastAPI (Terminal 2 - dejar corriendo)
powershell
uvicorn app.main:app --reload
El servidor estará disponible en:
API: http://127.0.0.1:8000
Documentación Swagger: http://127.0.0.1:8000/docs
Health check: http://127.0.0.1:8000/health
⚠️ IMPORTANTE para usuarios con proxy
Si usas Windows con proxy corporativo/VPN, los scripts de Python que consuman la API deben desactivar el proxy:
python
async with httpx.AsyncClient(trust_env=False, proxies=None) as client:
    ...
🗄️ Base de Datos
Tablas principales (32 en total)
Tabla
Propósito
users
Usuarios registrados (email, password_hash, status)
user_devices
Dispositivos vinculados a cada usuario (para 2FA)
social_accounts
Cuentas de redes sociales conectadas (IG, TikTok, YT)
tasks
Tareas disponibles de engagement
daily_task_counters
Límite de tareas gratis por día
transactions
Movimientos de dinero (ganancias, retiros)
referrals
Árbol de referidos (15%/5%/2% multinivel)
referral_commissions
Comisiones ganadas por referidos
rules
Reglas de negocio cargadas desde seed/
🔐 Sistema de Autenticación (IMPLEMENTADO ✅)
Flujo de Registro (Beta Cerrada)
POST /auth/register        → Requiere código de invitación
  ↓ (código de 6 dígitos llega por email/logs)
POST /auth/verify-email    → Verifica el código
  ↓ (devuelve setup_token)
POST /auth/setup-2fa       → Crea PIN de 4 dígitos y devuelve tokens
  ↓
  access_token (15 min) + refresh_token (30 días)
Flujo de Login
POST /auth/login           → email + password → challenge_token
  ↓
POST /auth/login/verify-pin → challenge_token + PIN (4 dígitos)
  ↓
  access_token + refresh_token
Endpoints de Sesión
Método
Endpoint
Descripción
POST
/auth/refresh
Renueva access_token con refresh_token
POST
/auth/logout
Cierra sesión del dispositivo actual
GET
/auth/me
Perfil del usuario autenticado (requiere Bearer token)
POST
/auth/recover-pin/request
Paso 1/4 recuperar PIN
POST
/auth/recover-pin/verify-code
Paso 2/4
POST
/auth/recover-pin/verify-identity
Paso 3/4
POST
/auth/recover-pin/confirm
Paso 4/4 (cierra todas las sesiones)
Autorizar en Swagger
Hacer login + verify-pin para obtener access_token
Clic en botón "Authorize" 🔒 (arriba a la derecha)
Pegar: Bearer <tu_token> (con "Bearer" + espacio)
📊 Reglas de Negocio (seed/rules)
Regla
Valor
Descripción
TAREAS_GRATIS_DIARIAS
3
Máximo de tareas gratis por día
PORCENTAJE_USUARIO
80%
Lo que recibe el usuario
PORCENTAJE_IMPULSA
20%
Comisión de la plataforma
KYC_THRESHOLD_MENSUAL
500 USD
Monto que requiere verificación de identidad
Comisión nivel 1
15%
Del referido directo
Comisión nivel 2
5%
Del referido del referido
Comisión nivel 3
2%
Del tercer nivel
🧪 Credenciales de Prueba (Desarrollo)
Usuario de prueba ya creado
Email: noel13@impulsa.app
Contraseña: Xk9#mP2$vL7@qR4!wN8&zT5*
PIN 2FA: 7394
Código de invitación: IMPULSA2026
Script de testing automático
Para probar el flujo completo sin copiar/pegar tokens:
python
import httpx
import asyncio

async def main():
    async with httpx.AsyncClient(trust_env=False) as client:
        # Login
        r1 = await client.post("http://127.0.0.1:8000/auth/login", json={
            "email": "noel13@impulsa.app",
            "password": "Xk9#mP2$vL7@qR4!wN8&zT5*",
            "device": {"name": "Test", "os": "Windows", "browser": "Chrome", "fingerprint": "test-001"}
        })
        challenge = r1.json()["challenge_token"]
        
        # Verify PIN
        r2 = await client.post("http://127.0.0.1:8000/auth/login/verify-pin", json={
            "challenge_token": challenge,
            "pin": "7394"
        })
        access_token = r2.json()["access_token"]
        
        # Probar endpoint protegido
        r3 = await client.get("http://127.0.0.1:8000/auth/me",
                             headers={"Authorization": f"Bearer {access_token}"})
        print(r3.json())

asyncio.run(main())
🎯 Módulos Pendientes de Implementar
1. Cuentas Sociales (PRÓXIMO)
Propósito: Usuario conecta Instagram/TikTok/YouTube para recibir tareas.
Endpoints a crear:
POST /social-accounts/connect - Conectar nueva cuenta
GET /social-accounts - Listar cuentas del usuario
DELETE /social-accounts/{id} - Desconectar cuenta
Tabla ya existe: social_accounts con columnas user_id, platform, handle, access_token_encrypted, status.
2. Tareas y Engagement
Propósito: Usuario ve tareas disponibles, completa y gana XP + dinero.
Endpoints a crear:
GET /tasks/available - Listar tareas disponibles
POST /tasks/{id}/start - Iniciar tarea
POST /tasks/{id}/complete - Marcar como completada
GET /tasks/history - Historial del usuario
Tablas ya existen: tasks, daily_task_counters, transactions.
3. Sistema de Referidos
Propósito: Usuario invita amigos y gana comisiones multinivel.
Endpoints a crear:
GET /referrals/my-code - Obtener código personal de referido
GET /referrals/my-tree - Ver árbol de referidos
GET /referrals/commissions - Ver comisiones ganadas
Tablas ya existen: referrals, referral_commissions.
4. Billetera y Retiros
Propósito: Usuario ve su balance y solicita retiros.
Endpoints a crear:
GET /wallet/balance - Ver balance actual
GET /wallet/transactions - Historial de transacciones
POST /wallet/withdraw - Solicitar retiro
Tabla ya existe: transactions.
🛠️ Convenciones de Código
Errores
Usar siempre ImpulsaError (definida en app/core/errors.py):
python
raise ImpulsaError("codigo_error", 400, "Mensaje en español para el usuario")
Respuestas
Todos los endpoints devuelven JSON
Status codes: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 422 Validation
Formato de error: {"detail": "mensaje"} o {"detail": [{"loc": [...], "msg": "..."}]}
Autenticación
Para endpoints protegidos, usar la dependencia CurrentUser:
python
from ..core.deps import CurrentUser, get_current_user

@router.get("/algo")
async def algo(user: CurrentUser = Depends(get_current_user)):
    return {"user_id": user.id, "email": user.email}
Base de datos
Usar async with get_pool().acquire() as conn: para queries.
📝 Notas para IA que continúe el desarrollo
El sistema de autenticación está 100% funcional y probado. No lo modifiques sin motivo.
El archivo config.py tiene un mapa de ALIASES que traduce nombres internos de Claude (jwt_secret, pin_pepper) a nombres reales (SECRET_KEY, PIN_PEPPER). Si agregas nuevos campos, añádelos al mapa.
El schema de device requiere el campo fingerprint además de name, os, browser.
En modo desarrollo, los correos no se envían. El código de verificación aparece en los logs de uvicorn: | 123456 es tu código de verificación de IMPULSA.
Las contraseñas deben ser fuertes: mínimo 8 caracteres, mayúsculas, minúsculas, números, especiales.
El PIN de 2FA son 4 dígitos (string, no integer). Se almacena con pepper + bcrypt.
Las 32 tablas ya están creadas en PostgreSQL. Solo falta construir los endpoints y la lógica de negocio.
🆘 Troubleshooting Común
Problema
Solución
Server disconnected en scripts Python
Usar httpx.AsyncClient(trust_env=False) para ignorar proxy
ModuleNotFoundError: No module named 'httpx'
Activar el venv: .\venv\Scripts\Activate.ps1
sesion_expirada en /auth/me
El token expiró (dura 15 min). Hacer login de nuevo
Tag "Autenticación" duplicado en Swagger
Usar exactamente tags=["Autenticación"] (con acento)
JSON decode error en Swagger
El JSON tiene dos objetos pegados. Borrar todo y pegar solo uno
Error 422 en /auth/register
Verificar que el JSON tenga todos los campos requeridos (email, password, invitation_code, timezone, display_name, country)
👤 Desarrollador
Nombre: Noel
Proyecto: IMPULSA v3.0.0
Fecha de creación: Diciembre 2026
Ubicación: La Habana, Cuba