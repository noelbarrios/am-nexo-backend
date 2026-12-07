export type BackendErrorCode =
  | 'credenciales_invalidas'
  | 'pin_incorrecto'
  | 'pin_bloqueado'
  | 'email_ya_registrado'
  | 'cuenta_sin_verificar'
  | 'codigo_incorrecto'
  | 'codigo_invalido'
  | 'codigo_expirado'
  | 'codigo_intentos_agotados'
  | 'limite_diario_alcanzado'
  | 'max_cuentas_por_red'
  | 'cooldown_revinculacion'
  | 'cuenta_no_encontrada'
  | 'cuenta_ya_pausada'
  | 'cuenta_no_pausada'
  | 'sesion_expirada'
  | 'token_invalido'
  | 'refresh_invalido'
  | 'datos_invalidos'
  | 'pin_debil'
  | string;

export interface ValidationFieldError {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: BackendErrorCode;
    message: string;
    fields?: ValidationFieldError[];
  };
}

export interface DeviceMetadata {
  fingerprint: string;
  label?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  role?: string;
  device_id?: string;
  country?: string;
  timezone?: string;
}

export interface LoginStep1Request {
  email: string;
  password: string;
  device: DeviceMetadata;
}

export interface LoginStep1Response {
  status?: 'pin_required' | 'setup_2fa_required' | 'email_verification_required';
  challenge_token?: string | null;
  setup_token?: string | null;
  expires_in?: number | null;
  new_device?: boolean | null;
  message?: string | null;
  requires_pin?: boolean;
}

export interface VerifyPinRequest {
  challenge_token: string;
  pin: string;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  expires_in?: number;
  user?: UserProfile;
}

export interface RegisterRequest {
  email: string;
  password: string;
  invitation_code: string;
  timezone: string;
  display_name: string;
  country: string;
}

export interface RegisterResponse {
  message: string;
  email: string;
  resend_in_seconds?: number;
}

export interface VerifyEmailRequest {
  email: string;
  code: string;
}

export interface VerifyEmailResponse {
  setup_token: string;
  expires_in?: number;
}

export interface Setup2FARequest {
  setup_token: string;
  pin: string;
  pin_confirm: string;
  device: DeviceMetadata;
}

export type SocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'youtube'
  | 'x'
  | 'linkedin';

export type TaskAction =
  | 'view'
  | 'like'
  | 'follow'
  | 'subscribe'
  | 'page_like'
  | 'connection'
  | 'comment';

export type VerificationStatus = 'pending' | 'manual_review' | 'approved' | 'rejected';

export interface TaskItem {
  id: string;
  platform: SocialPlatform;
  action: TaskAction;
  target: string;
  reward_gross: number | string;
  user_amount?: number | string | null;
  platform_amount?: number | string | null;
  verification_status: VerificationStatus;
  assigned_at: string;
  submitted_at?: string | null;
  verified_at?: string | null;
  daily_task_number?: number | null;
  // Optional descriptive fields if provided
  title?: string;
  instructions?: string;
  rejection_reason?: string;
}

export interface TaskListResponse {
  tasks: TaskItem[];
  total: number;
}

export interface DailyLimitStatus {
  date: string;
  completed_count: number;
  remaining: number;
  max_daily: number;
}

export interface WalletBalance {
  available: number | string;
  pending: number | string;
  total_earned: number | string;
}

export interface WalletMovement {
  id: number | string;
  type: string;
  amount: number | string;
  description: string;
  created_at: string;
}
