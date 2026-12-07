import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { usePageMeta } from '../../utils/pageMeta';
import { validatePin } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';

export const SetupPinScreen: React.FC = () => {
  const { setupPin2FA, setupToken } = useAuth();
  usePageMeta('Configurar PIN — AM NEXO');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pinCheck = validatePin(pin);
  const pinsMatch = pin.length === 4 && pin === pinConfirm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!pinCheck.valid) {
      setErrorMessage(pinCheck.reason ?? 'PIN inválido.');
      return;
    }
    if (pin !== pinConfirm) {
      setErrorMessage('Los dos PIN ingresados no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      await setupPin2FA(pin, pinConfirm);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('No pudimos guardar tu PIN. Intenta de nuevo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Configura tu PIN de seguridad"
      subtitle="Este PIN de 4 dígitos protege tus retiros y el acceso a tu cuenta."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {!setupToken && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
            Para configurar tu PIN primero debes crear una cuenta o iniciar sesión.{' '}
            <Link to="/login" className="font-semibold text-[#0066CC] hover:underline">
              Ir a iniciar sesión
            </Link>
          </div>
        )}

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
          <label htmlFor="setup-pin-1" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            Nuevo PIN (4 dígitos)
          </label>
          <input
            id="setup-pin-1"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              setErrorMessage('');
            }}
            placeholder="••••"
            className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-[#1A1A2E] font-mono text-lg tracking-[0.4em] text-center focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
          />
          {pin.length === 4 && !pinCheck.valid && (
            <p className="mt-1.5 text-xs text-red-600">{pinCheck.reason}</p>
          )}
        </div>

        <div>
          <label htmlFor="setup-pin-2" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            Confirma tu PIN
          </label>
          <input
            id="setup-pin-2"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinConfirm}
            onChange={(e) => {
              setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4));
              setErrorMessage('');
            }}
            placeholder="••••"
            className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-[#1A1A2E] font-mono text-lg tracking-[0.4em] text-center focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
          />
          {pinConfirm.length === 4 && (
            <p
              className={`mt-1.5 text-xs flex items-center gap-1 ${
                pinsMatch ? 'text-[#008A38]' : 'text-red-600'
              }`}
            >
              {pinsMatch ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Los PIN coinciden</span>
                </>
              ) : (
                <span>Los PIN no coinciden</span>
              )}
            </p>
          )}
        </div>

        <p className="text-xs text-slate-500">
          Por seguridad, nunca guardamos tu PIN en el navegador y evitamos secuencias como 1234 o 0000.
        </p>

        <button
          type="submit"
          disabled={submitting || !pinCheck.valid || !pinsMatch}
          className="w-full h-12 rounded-xl bg-[#00C853] hover:bg-[#00A844] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Activando cuenta...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Guardar PIN y entrar</span>
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
};
