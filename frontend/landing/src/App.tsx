/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoginScreen } from './components/auth/LoginScreen';
import { PinVerifyScreen } from './components/auth/PinVerifyScreen';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { RegisterScreen } from './components/auth/RegisterScreen';
import { SetupPinScreen } from './components/auth/SetupPinScreen';
import { SplashScreen } from './components/auth/SplashScreen';
import { VerifyEmailScreen } from './components/auth/VerifyEmailScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const AppShell = lazy(() =>
  import('./components/dashboard/AppShell').then((m) => ({ default: m.AppShell })),
);

const LoginRoute: React.FC = () => {
  const { user, isLoadingSession, splashDurationMs, step, challengeToken } = useAuth();

  if (isLoadingSession) {
    return <SplashScreen durationMs={splashDurationMs} />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  if (step === 'login_pin' && challengeToken) {
    return <PinVerifyScreen />;
  }

  return <LoginScreen />;
};

const GuestAuthRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoadingSession, splashDurationMs } = useAuth();

  if (isLoadingSession) {
    return <SplashScreen durationMs={splashDurationMs} />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-[#F9FAFB] flex items-center justify-center p-6">
    <div className="w-8 h-8 rounded-full border-2 border-[#0066CC] border-t-transparent animate-spin" />
  </div>
);

function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Rutas públicas */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginRoute />} />
        <Route
          path="/register"
          element={
            <GuestAuthRoute>
              <RegisterScreen />
            </GuestAuthRoute>
          }
        />
        <Route
          path="/verify-email"
          element={
            <GuestAuthRoute>
              <VerifyEmailScreen />
            </GuestAuthRoute>
          }
        />
        <Route
          path="/setup-pin"
          element={
            <GuestAuthRoute>
              <SetupPinScreen />
            </GuestAuthRoute>
          }
        />

        {/* Rutas protegidas (requieren autenticación por cookie httpOnly) */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tasks"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        />
        <Route
          path="/social-accounts"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        />
        <Route
          path="/wallet"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        />

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
