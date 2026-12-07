import type { ApiErrorPayload, BackendErrorCode, ValidationFieldError } from '../types/api';

export interface PasswordRulesStatus {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  isValid: boolean;
}

const WEAK_PINS = new Set([
  '0000',
  '1111',
  '2222',
  '3333',
  '4444',
  '5555',
  '6666',
  '7777',
  '8888',
  '9999',
  '1234',
  '2345',
  '3456',
  '4567',
  '5678',
  '6789',
  '9876',
  '8765',
  '7654',
  '6543',
  '5432',
  '4321',
  '0123',
  '1212',
  '2026',
]);

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function evaluatePassword(password: string): PasswordRulesStatus {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    isValid: minLength && hasUpper && hasLower && hasNumber && hasSpecial,
  };
}

export function validatePin(pin: string): { valid: boolean; reason?: string } {
  if (!/^\d{4}$/.test(pin)) {
    return { valid: false, reason: 'El PIN debe tener exactamente 4 dígitos numéricos.' };
  }
  if (WEAK_PINS.has(pin)) {
    return {
      valid: false,
      reason: 'Evita secuencias o números repetidos como 1234, 0000 o 1111.',
    };
  }
  return { valid: true };
}

export function validateOtpCode(code: string): boolean {
  return /^\d{6}$/.test(code.trim());
}

export function formatCurrencyUSD(amount: number | string | null | undefined): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : Number(amount ?? 0);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('es-419', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

const ERROR_MESSAGES: Record<BackendErrorCode, string> = {
  credenciales_invalidas: 'Correo o contraseña incorrectos.',
  pin_incorrecto: 'Ese PIN no es correcto.',
  pin_bloqueado: 'Por seguridad, tu PIN está bloqueado temporalmente.',
  email_ya_registrado: 'Ese correo ya tiene una cuenta. Inicia sesión o recupera tu acceso.',
  cuenta_sin_verificar: 'Primero verifica tu correo electrónico.',
  email_no_verificado: 'Primero verifica tu correo electrónico.',
  codigo_incorrecto: 'Código incorrecto.',
  codigo_invalido: 'El código ingresado no es válido.',
  codigo_expirado: 'Ese código venció. Pide uno nuevo.',
  codigo_intentos_agotados: 'Agotaste los intentos de este código. Pide uno nuevo.',
  limite_diario_alcanzado: 'Completaste las 3 tareas diarias gratuitas. ¡Ya desbloqueaste Apoyo Mutuo P2P!',
  max_cuentas_por_red: 'Ya tienes el máximo de cuentas en esa red social.',
  cooldown_revinculacion: 'Acabas de desvincular esa cuenta. Podrás volver a vincularla en 48 horas.',
  cuenta_no_encontrada: 'No encontramos esa cuenta social.',
  cuenta_ya_pausada: 'Esta cuenta ya está pausada.',
  cuenta_no_pausada: 'Esta cuenta no está pausada.',
  sesion_expirada: 'Tu sesión venció. Vuelve a empezar.',
  token_invalido: 'Este paso ya no es válido. Vuelve a empezar.',
  refresh_invalido: 'Tu sesión venció. Inicia sesión de nuevo.',
  datos_invalidos: 'Revisa los datos ingresados e inténtalo de nuevo.',
  pin_debil: 'Ese PIN es muy fácil de adivinar. Elige otro.',
  pins_no_coinciden: 'Los dos PIN no coinciden. Inténtalo de nuevo.',
};

export function mapApiErrorMessage(
  status: number,
  payload?: Partial<ApiErrorPayload> | null,
): { message: string; code: string; fields: ValidationFieldError[] } {
  const code = payload?.error?.code ?? `http_${status}`;
  const serverMessage = payload?.error?.message?.trim();
  const fields = Array.isArray(payload?.error?.fields) ? payload.error.fields : [];

  if (serverMessage) {
    return { message: serverMessage, code, fields };
  }

  if (code in ERROR_MESSAGES) {
    return { message: ERROR_MESSAGES[code], code, fields };
  }

  if (status === 422) {
    return {
      message: 'Revisa los datos ingresados en el formulario.',
      code,
      fields,
    };
  }
  if (status === 401) {
    return {
      message: 'Tu sesión expiró o las credenciales son incorrectas.',
      code,
      fields,
    };
  }
  if (status === 400) {
    return {
      message: 'No pudimos procesar tu solicitud. Revisa los datos e intenta de nuevo.',
      code,
      fields,
    };
  }
  if (status >= 500) {
    return {
      message: 'Tuvimos un inconveniente en el servidor. Intenta nuevamente en un momento.',
      code,
      fields,
    };
  }

  return {
    message: 'No pudimos completar la operación. Verifica tu conexión e intenta de nuevo.',
    code,
    fields,
  };
}
