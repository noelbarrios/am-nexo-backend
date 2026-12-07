/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { PinVerifyScreen } from './components/auth/PinVerifyScreen';
import { RegisterScreen } from './components/auth/RegisterScreen';
import { SetupPinScreen } from './components/auth/SetupPinScreen';
import { SplashScreen } from './components/auth/SplashScreen';
import { VerifyEmailScreen } from './components/auth/VerifyEmailScreen';
import { AppShell } from './components/dashboard/AppShell';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';

function AppRouter() {
  const { step } = useAuth();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts([{ id, type, message }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast],
  );

  return (
    <>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      {step === 'splash' && <SplashScreen />}
      {step === 'login' && <LoginScreen onToast={pushToast} />}
      {step === 'login_pin' && <PinVerifyScreen onToast={pushToast} />}
      {step === 'register' && <RegisterScreen onToast={pushToast} />}
      {step === 'verify_email' && <VerifyEmailScreen onToast={pushToast} />}
      {step === 'setup_pin' && <SetupPinScreen onToast={pushToast} />}
      {step === 'authenticated' && <AppShell onToast={pushToast} />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
