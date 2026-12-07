import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { validateEmail } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';

interface LoginScreenProps {
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onToast }) => {
  const { loginStep1, setStep } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (!validateEmail(email)) {
      nextFieldErrors.email = 'Ingresa un correo electrónico válido.';
    }
    if (!password) {
      nextFieldErrors.password = 'Ingresa tu contraseña.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      await loginStep1(email, password);
      onToast('info', 'Paso 1 verificado. Ingresa tu PIN de seguridad.');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        if (err.fields.length > 0) {
          const map: Record<string, string> = {};
          for (const f of err.fields) map[f.field] = f.message;
          setFieldErrors(map);
        }
      } else {
        setErrorMessage('No pudimos conectar con el servidor. Intenta nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Inicia sesión en AM NEXO"
      subtitle="Ingresa tu correo y contraseña. Luego validaremos tu PIN de 4 dígitos."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            Correo electrónico
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-[#1A1A2E] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            Contraseña
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresa tu contraseña"
              className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-300 bg-white text-[#1A1A2E] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-[#1A1A2E]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-12 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Verificando...</span>
            </>
          ) : (
            <>
              <span>Continuar al PIN</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
          ¿Tienes código de invitación?{' '}
          <button
            type="button"
            onClick={() => setStep('register')}
            className="font-semibold text-[#0066CC] hover:underline py-1"
          >
            Crear cuenta
          </button>
        </div>
      </form>
    </AuthLayout>
  );
};
