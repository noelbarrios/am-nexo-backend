import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../services/apiClient';
import type {
  AuthSessionResponse,
  LoginStep1Response,
  RegisterRequest,
  RegisterResponse,
  UserProfile,
  VerifyEmailResponse,
} from '../types/api';
import { getDeviceMetadata } from '../utils/device';
import { clearOfflineCache } from '../utils/offlineCache';
import {
  getSplashDurationMs,
  markAppVisited,
  readHasVisitedApp,
} from '../utils/splash';
import { useToast } from './ToastContext';

export type AuthStep =
  | 'splash'
  | 'login'
  | 'login_pin'
  | 'register'
  | 'verify_email'
  | 'setup_pin'
  | 'authenticated';

interface AuthContextValue {
  step: AuthStep;
  user: UserProfile | null;
  pendingEmail: string;
  challengeToken: string;
  setupToken: string;
  isLoadingSession: boolean;
  splashDurationMs: number;
  setStep: (step: AuthStep) => void;
  loginStep1: (email: string, password: string) => Promise<void>;
  verifyLoginPin: (pin: string) => Promise<void>;
  registerUser: (payload: RegisterRequest) => Promise<void>;
  verifyEmailCode: (code: string) => Promise<void>;
  setupPin2FA: (pin: string, pinConfirm: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.message) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState<AuthStep>('splash');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [splashDurationMs] = useState<number>(() =>
    getSplashDurationMs(window.location.search, readHasVisitedApp()),
  );

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setChallengeToken('');
    setSetupToken('');
    setStep('login');
    toast.warning('Tu sesión expiró. Inicia sesión nuevamente.');
    navigate('/login', { replace: true });
  }, [navigate, toast]);

  useEffect(() => {
    apiClient.setOnSessionExpired(handleSessionExpired);
    return () => apiClient.setOnSessionExpired(undefined);
  }, [handleSessionExpired]);

  const refreshProfile = useCallback(async () => {
    const profile = await apiClient.get<UserProfile>('/auth/me');
    setUser(profile);
  }, []);

  useEffect(() => {
    let active = true;
    const startedAt = Date.now();
    const isLandingRoute = window.location.pathname === '/';

    async function bootstrapSession() {
      let resolvedStep: AuthStep = 'login';
      let resolvedUser: UserProfile | null = null;

      try {
        const session = await apiClient.get<{ authenticated: boolean; user: UserProfile | null }>(
          '/auth/session',
        );
        if (session.authenticated && session.user) {
          resolvedUser = session.user;
          resolvedStep = 'authenticated';
        }
      } catch {
        resolvedUser = null;
        resolvedStep = 'login';
      }

      if (!isLandingRoute) {
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, splashDurationMs - elapsed);
        if (remaining > 0) {
          await new Promise((resolve) => setTimeout(resolve, remaining));
        }
      }

      if (!active) return;
      markAppVisited();
      setUser(resolvedUser);
      setStep(resolvedStep);
      setIsLoadingSession(false);
    }

    bootstrapSession();
    return () => {
      active = false;
    };
  }, [splashDurationMs]);

  const loginStep1 = useCallback(
    async (email: string, password: string) => {
      try {
        const cleanEmail = email.trim().toLowerCase();
        const res = await apiClient.post<LoginStep1Response>(
          '/auth/login',
          {
            email: cleanEmail,
            password,
            device: getDeviceMetadata(),
          },
          true,
        );
        setPendingEmail(cleanEmail);

        if (res.status === 'setup_2fa_required' && res.setup_token) {
          setSetupToken(res.setup_token);
          setStep('setup_pin');
          toast.info('Configura tu PIN de 4 dígitos para continuar.');
          navigate('/setup-pin');
          return;
        }

        if (res.status === 'email_verification_required') {
          setStep('verify_email');
          toast.warning('Verifica tu correo electrónico para activar tu cuenta.');
          navigate('/verify-email');
          return;
        }

        if (!res.challenge_token) {
          throw new ApiError(
            500,
            'error_servidor',
            'Respuesta incompleta del servidor al iniciar sesión.',
          );
        }

        setChallengeToken(res.challenge_token);
        setStep('login_pin');
        toast.info('Paso 1 verificado. Ingresa tu PIN de seguridad.');
      } catch (err) {
        toast.error(
          extractErrorMessage(err, 'No pudimos validar tus credenciales. Intenta nuevamente.'),
        );
        throw err;
      }
    },
    [navigate, toast],
  );

  const verifyLoginPin = useCallback(
    async (pin: string) => {
      try {
        if (!challengeToken) {
          throw new ApiError(
            401,
            'sesion_expirada',
            'Tu sesión temporal expiró. Inicia sesión de nuevo.',
          );
        }
        const res = await apiClient.post<AuthSessionResponse>(
          '/auth/login/verify-pin',
          { challenge_token: challengeToken, pin },
          true,
        );
        if (res.user) {
          setUser(res.user);
        } else {
          await refreshProfile();
        }
        setChallengeToken('');
        setStep('authenticated');
        toast.success('¡Bienvenido a AM NEXO!');

        const state = location.state as { from?: { pathname?: string } } | null;
        const nextPath = state?.from?.pathname && state.from.pathname !== '/login'
          ? state.from.pathname
          : '/dashboard';
        navigate(nextPath, { replace: true });
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Error al validar tu PIN. Intenta nuevamente.'));
        throw err;
      }
    },
    [challengeToken, location.state, navigate, refreshProfile, toast],
  );

  const registerUser = useCallback(
    async (payload: RegisterRequest) => {
      try {
        const res = await apiClient.post<RegisterResponse>('/auth/register', payload, true);
        setPendingEmail(res.email || payload.email.trim().toLowerCase());
        setStep('verify_email');
        toast.success('Cuenta creada. Verifica tu correo con el código de 6 dígitos.');
        navigate('/verify-email');
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Error al registrar tu cuenta. Intenta de nuevo.'));
        throw err;
      }
    },
    [navigate, toast],
  );

  const verifyEmailCode = useCallback(
    async (code: string) => {
      try {
        const res = await apiClient.post<VerifyEmailResponse>(
          '/auth/verify-email',
          { email: pendingEmail, code },
          true,
        );
        setSetupToken(res.setup_token);
        setStep('setup_pin');
        toast.success('Correo verificado. Ahora configura tu PIN de 4 dígitos.');
        navigate('/setup-pin');
      } catch (err) {
        toast.error(extractErrorMessage(err, 'No pudimos validar el código. Intenta de nuevo.'));
        throw err;
      }
    },
    [navigate, pendingEmail, toast],
  );

  const setupPin2FA = useCallback(
    async (pin: string, pinConfirm: string) => {
      try {
        if (!setupToken) {
          throw new ApiError(401, 'sesion_expirada', 'Tu token de configuración expiró.');
        }
        const res = await apiClient.post<AuthSessionResponse>(
          '/auth/setup-2fa',
          {
            setup_token: setupToken,
            pin,
            pin_confirm: pinConfirm,
            device: getDeviceMetadata(),
          },
          true,
        );
        if (res.user) {
          setUser(res.user);
        } else {
          await refreshProfile();
        }
        setSetupToken('');
        setStep('authenticated');
        toast.success('¡PIN configurado! Ya estás dentro de AM NEXO.');
        navigate('/dashboard', { replace: true });
      } catch (err) {
        toast.error(extractErrorMessage(err, 'No pudimos guardar tu PIN. Intenta de nuevo.'));
        throw err;
      }
    },
    [navigate, refreshProfile, setupToken, toast],
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout', {}, true);
    } catch {
      // Clear client state regardless of network failure
    }
    clearOfflineCache();
    setUser(null);
    setChallengeToken('');
    setSetupToken('');
    setStep('login');
    toast.info('Sesión cerrada correctamente.');
    navigate('/login', { replace: true });
  }, [navigate, toast]);

  return (
    <AuthContext.Provider
      value={{
        step,
        user,
        pendingEmail,
        challengeToken,
        setupToken,
        isLoadingSession,
        splashDurationMs,
        setStep,
        loginStep1,
        verifyLoginPin,
        registerUser,
        verifyEmailCode,
        setupPin2FA,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
