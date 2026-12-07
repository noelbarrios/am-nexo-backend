# AM NEXO - Handoff Document para Gemini

## Descripcion del Proyecto

**AM NEXO** es una fintech latinoamericana donde usuarios ganan dinero real completando tareas de engagement en redes sociales (dar like, comentar, seguir) y mediante un sistema de referidos multinivel. Su nucleo es el "Apoyo Mutuo" (P2P), desbloqueable al completar 3 tareas diarias.

**Usuario final:** Latinoamericanos de 15-35 anos.
**Backend:** Ya construido en FastAPI (corriendo en localhost:8000).
**Tu mision:** Construir la aplicacion multiplataforma (web + movil + escritorio) que consuma esta API.

**Identidad de marca:**
- Nombre: **AM NEXO** (AM = Apoyo Mutuo, NEXO = vinculo/conexion)
- Colores: Azul #0066CC (confianza) + Verde #00C853 (crecimiento/dinero)
- Slogan: "Conectamos esfuerzo y recompensa"
- Tono: Profesional, cercano, sin jerga tecnica

---

## Stack Recomendado

**Opcion A (Recomendada): Next.js + React Native (Expo)**
- Web: Next.js 14+ con App Router + Tailwind CSS
- Movil: React Native con Expo (comparte logica con web)
- Lenguaje: TypeScript en todo el stack
- Estado: Zustand o React Context
- Navegacion: Next.js Router (web) + Expo Router (movil)

**Opcion B: Flutter**
- Una sola base de codigo para Android + iOS + Web
- Lenguaje: Dart
- Paquetes: http, flutter_secure_storage, provider, go_router

---

## API Backend

**URL base:**
- Desarrollo local: http://localhost:8000
- Emulador Android: http://10.0.2.2:8000
- Produccion: https://api.amnexo.app (por definir)

**Autenticacion:** Bearer token en header

**Formato de respuestas:**
- Exito: JSON con los datos
- Error: `{"error": {"code": "codigo_error", "message": "Mensaje amigable en espanol"}}`
- Validacion: `{"error": {"code": "datos_invalidos", "message": "...", "fields": [...]}}`

---

## Endpoints Disponibles

### 1. Autenticacion

#### 1.1. Login - Paso 1 (obtener challenge_token)

#### 1.3. Obtener perfil del usuario

#### 1.4. Registro (beta cerrada)

#### 1.5. Verificar email

#### 1.6. Configurar PIN (2FA)

#### 1.7. Cerrar sesion
#### 1.8. Renovar token'@ | Add-Content -Path "C:\Users\Noel\Downloads\Impulsa\HANDOFF_GEMINI.md" -Encoding UTF8
@'

---

### 2. Cuentas Sociales

#### 2.1. Conectar cuenta social

#### 2.3. Pausar cuenta

#### 2.4. Reanudar cuenta

#### 2.5. Desvincular cuenta

**Reglas:**
- Maximo 2 cuentas activas por plataforma
- Cooldown de 48 horas para volver a vincular la misma cuenta

---

### 3. Tareas

#### 3.1. Ver tareas disponibles

**Nota:** Solo muestra tareas de las plataformas donde el usuario tiene cuentas sociales activas.

#### 3.2. Ver tareas pendientes de verificacion
@'

---

## Pantallas a Construir (orden recomendado)

### Fase 1: Autenticacion
1. **Splash Screen** - Logo AM NEXO con animacion
2. **Login** - Email + password -> pantalla de PIN (2 pasos)
3. **Registro** - Codigo de invitacion obligatorio + validacion de contrasena fuerte
4. **Verificar email** - Input de 6 digitos con auto-focus entre campos
5. **Configurar PIN** - 4 digitos, pedir 2 veces, validar que coincidan

### Fase 2: Dashboard Principal
6. **Home** - Saludo personalizado + balance + tareas del dia + acceso rapido a Apoyo Mutuo
7. **Tareas disponibles** - Lista con: plataforma (icono), accion, monto, boton "Hacer"
8. **Detalle de tarea** - URL del contenido + boton "Subir captura" + instrucciones
9. **Historial de tareas** - Filtros por estado (pendiente/aprobada/rechazada)
10. **Billetera** - Balance disponible + boton "Retirar" + lista de movimientos

### Fase 3: Cuentas Sociales
11. **Conectar cuenta** - Selector de plataforma + input de usuario + antiguedad
12. **Mis cuentas** - Lista con: plataforma, usuario, nivel de seguridad (badge de color), toggle pausa
13. **Detalle de cuenta** - Stats + acciones (pausar/reanudar/desvincular)

### Fase 4: Apoyo Mutuo (P2P)
14. **Bloqueo de P2P** - Pantalla que muestra progreso de tareas diarias (3/3) para desbloquear
15. **Marketplace P2P** - Lista de ofertas de otros usuarios (una vez desbloqueado)
16. **Crear oferta** - Formulario para publicar servicio
17. **Chat** - Conversacion con contraparte (una vez matched)

### Fase 5: Referidos
18. **Mi codigo** - Codigo unico + QR + boton "Compartir"
19. **Mi arbol** - Referidos organizados por niveles (1, 2, 3)
20. **Comisiones** - Historial de ganancias por referidos

### Fase 6: Configuracion
21. **Perfil** - Editar nombre, timezone, pais
22. **Seguridad** - Cambiar PIN, ver dispositivos activos, cerrar sesiones
23. **Notificaciones** - Preferencias de notificaciones
24. **Cerrar sesion** - Con confirmacion

---

## Convenciones de UX para Latinoamerica

1. **Multiplataforma real** - Mismo diseno y funcionalidad en web, movil y escritorio
2. **Modo offline primero** - Cachear tareas y balance localmente (internet inestable en muchas regiones)
3. **Tamano optimizado** - Web: carga rapida con lazy loading. Movil: bundle pequeno
4. **Consumo de datos bajo** - No usar imagenes grandes, preferir iconos SVG
5. **Colores de marca:**
   - Primario: Azul #0066CC (confianza, profesionalismo)
   - Secundario: Verde #00C853 (dinero, crecimiento, exito)
   - Fondo: Blanco #FFFFFF y gris claro #F9FAFB
   - Texto: Gris oscuro #1A1A2E
6. **Tipografia:** Sans-serif moderna (Inter, Poppins o similar), tamanos grandes (min 14px body, 18px titulos)
7. **Idioma:** 100% espanol latinoamericano, tono cercano pero profesional
8. **Iconos:** Material Icons o Heroicons, estilo minimalista
9. **Accesibilidad:** Contraste AA minimo, soporte para lectores de pantalla
10. **Feedback visual:** Loading states, success/error toasts, confirmaciones antes de acciones destructivas

---

## Seguridad en el Cliente

1. **NUNCA** hardcodear contrasenas, tokens o credenciales en el codigo
2. Guardar access_token y refresh_token en **secure storage** (Keychain en iOS, Keystore en Android, httpOnly cookies en web)
3. **Auto-refresh:** Si el access_token expira (401), intentar refresh automaticamente con refresh_token ANTES de pedir re-login
4. El PIN de 2FA **nunca se guarda en el dispositivo**, siempre se envia al servidor
5. fingerprint del dispositivo: generar UUID unico por instalacion + metadata del device
6. **Validacion de contrasenas en cliente:** min 8 chars, 1 mayus, 1 minus, 1 numero, 1 especial
7. **Validacion de PIN:** exactamente 4 digitos, no secuencias obvias (1234, 0000, 1111)

---

## Credenciales de Prueba

- **Email:** noel13@impulsa.app
- **Contrasena:** Xk9#mP2$vL7@qR4!wN8&zT5*
- **PIN 2FA:** 7394
- **Codigo de invitacion:** IMPULSA2026

**Usuario ya tiene:**
- 1 cuenta social activa (Instagram: noel13_real_ig, nivel 2)
- 5 tareas disponibles en la base de datos
- Balance: $0.00 (no ha completado tareas aun)

---

## Primer Modulo a Construir (Recomendado)

**Login + Dashboard basico con datos reales:**

1. **Pantalla de Login** (email + password)
2. **Pantalla de PIN** (4 digitos, teclado numerico)
3. **Pantalla Home** con:
   - Saludo "Hola, {display_name}"
   - Balance actual (consumir /tasks/wallet/balance)
   - Lista de tareas disponibles (consumir /tasks/available) - ya hay 5 tareas reales
   - Indicador de progreso diario (3 tareas para desbloquear P2P)
   - Boton "Cerrar sesion"

**Objetivo:** Que el usuario pueda hacer login, ver sus tareas reales y entender el flujo completo antes de construir pantallas mas complejas.

---

## Como Pedir Ayuda

Si tienes dudas del backend o necesitas un endpoint nuevo:
1. Revisa este documento primero (todos los endpoints estan documentados)
2. Si necesitas algo que no existe, pidale a Noel que consulte con Claude (backend developer)
3. Claude puede crear nuevos endpoints en FastAPI siguiendo las convenciones del proyecto

---

## Reglas de Convivencia con el Backend

1. **No inventes endpoints** - Solo consume los documentados aqui
2. **Maneja todos los errores** - Cada endpoint puede devolver 400, 401, 403, 404, 422, 500
3. **Usa los codigos de error** - El campo error.code es tu mejor amigo para mostrar mensajes especificos
4. **Respeta los limites** - 3 tareas diarias gratis, 2 cuentas por plataforma, cooldown de 48h
5. **Actualiza el estado local** - Despues de cada accion exitosa, refresca los datos del servidor

---

## Exito = Usuario puede:

1. Registrarse con codigo de invitacion
2. Hacer login con email + password + PIN
3. Ver tareas disponibles reales
4. Conectar una cuenta social
5. Ver su balance
6. Entender que necesita completar 3 tareas para desbloquear Apoyo Mutuo

**Construye eso primero y luego iteramos!**
