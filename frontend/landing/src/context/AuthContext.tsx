import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [step, setStep] = useState<AuthStep>('splash');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [isLoadingSession, setIsLoadingSession] = useState(true);

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setChallengeToken('');
    setSetupToken('');
    setStep('login');
  }, []);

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
    const params = new URLSearchParams(window.location.search);
    const fastStart = params.get('autostart') === '1';
    const minSplashMs = fastStart ? 0 : 950;
    const startedAt = Date.now();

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

      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, minSplashMs - elapsed);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }

      if (!active) return;
      setUser(resolvedUser);
      setStep(resolvedStep);
      setIsLoadingSession(false);
    }

    bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  const loginStep1 = useCallback(async (email: string, password: string) => {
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
      return;
    }

    if (res.status === 'email_verification_required') {
      setStep('verify_email');
      return;
    }

    if (!res.challenge_token) {
      throw new ApiError(500, 'error_servidor', 'Respuesta incompleta del servidor al iniciar sesión.');
    }

    setChallengeToken(res.challenge_token);
    setStep('login_pin');
  }, []);

  const verifyLoginPin = useCallback(
    async (pin: string) => {
      if (!challengeToken) {
        throw new ApiError(401, 'sesion_expirada', 'Tu sesión temporal expiró. Inicia sesión de nuevo.');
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
    },
    [challengeToken, refreshProfile],
  );

  const registerUser = useCallback(async (payload: RegisterRequest) => {
    const res = await apiClient.post<RegisterResponse>('/auth/register', payload, true);
    setPendingEmail(res.email || payload.email.trim().toLowerCase());
    setStep('verify_email');
  }, []);

  const verifyEmailCode = useCallback(
    async (code: string) => {
      const res = await apiClient.post<VerifyEmailResponse>(
        '/auth/verify-email',
        { email: pendingEmail, code },
        true,
      );
      setSetupToken(res.setup_token);
      setStep('setup_pin');
    },
    [pendingEmail],
  );

  const setupPin2FA = useCallback(
    async (pin: string, pinConfirm: string) => {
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
    },
    [setupToken, refreshProfile],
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
  }, []);

  return (
    <AuthContext.Provider
      value={{
        step,
        user,
        pendingEmail,
        challengeToken,
        setupToken,
        isLoadingSession,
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
