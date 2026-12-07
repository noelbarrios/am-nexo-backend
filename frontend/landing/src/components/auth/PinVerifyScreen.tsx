import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Delete, Loader2, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { AuthLayout } from './AuthLayout';

interface PinVerifyScreenProps {
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const KEYPAD_NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const PinVerifyScreen: React.FC<PinVerifyScreenProps> = ({ onToast }) => {
  const { pendingEmail, verifyLoginPin, setStep } = useAuth();
  const [pin, setPin] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submitPin = useCallback(
    async (pinValue: string) => {
      if (pinValue.length !== 4 || submitting) return;
      setErrorMessage('');
      setSubmitting(true);
      try {
        await verifyLoginPin(pinValue);
        onToast('success', '¡Bienvenido a AM NEXO!');
      } catch (err) {
        setPin('');
        if (err instanceof ApiError) {
          setErrorMessage(err.message);
          if (err.code === 'sesion_expirada') {
            setTimeout(() => setStep('login'), 1600);
          }
        } else {
          setErrorMessage('Error al validar tu PIN. Intenta nuevamente.');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [onToast, setStep, submitting, verifyLoginPin],
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (submitting) return;
      setErrorMessage('');
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          setTimeout(() => submitPin(next), 60);
        }
        return next;
      });
    },
    [submitting, submitPin],
  );

  const handleBackspace = useCallback(() => {
    if (submitting) return;
    setPin((prev) => prev.slice(0, -1));
  }, [submitting]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length === 4) {
        e.preventDefault();
        submitPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleDigit, pin, submitPin]);

  return (
    <AuthLayout
      title="Ingresa tu PIN de seguridad"
      subtitle={`Verificación en 2 pasos para ${pendingEmail || 'tu cuenta'}`}
    >
      <div className="space-y-6">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* 4-dot PIN display */}
        <div
          className="flex items-center justify-center gap-4 py-2"
          aria-label={`PIN ingresado: ${pin.length} de 4 dígitos`}
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`w-12 h-14 rounded-xl border-2 flex items-center justify-center transition-colors ${
                  filled
                    ? 'border-[#0066CC] bg-[#0066CC]/5'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                {filled ? (
                  <span className="w-3 h-3 rounded-full bg-[#0066CC]" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-slate-300" />
                )}
              </div>
            );
          })}
        </div>

        {/* Interactive numeric keypad */}
        <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto">
          {KEYPAD_NUMBERS.map((num) => (
            <button
              key={num}
              type="button"
              disabled={submitting}
              onClick={() => handleDigit(num)}
              aria-label={`Dígito ${num}`}
              className="h-14 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.97] text-xl font-semibold font-mono tabular-nums text-[#1A1A2E] transition-all flex items-center justify-center"
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={submitting}
            onClick={() => setStep('login')}
            aria-label="Volver al correo y contraseña"
            className="h-14 rounded-xl border border-transparent text-slate-600 hover:bg-slate-100 text-xs font-medium flex items-center justify-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleDigit('0')}
            aria-label="Dígito 0"
            className="h-14 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.97] text-xl font-semibold font-mono tabular-nums text-[#1A1A2E] transition-all flex items-center justify-center"
          >
            0
          </button>

          <button
            type="button"
            disabled={submitting || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="h-14 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-[#1A1A2E] flex items-center justify-center"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={submitting || pin.length !== 4}
          onClick={() => submitPin(pin)}
          className="w-full h-12 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Validando PIN...</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>Verificar e ingresar</span>
            </>
          )}
        </button>
      </div>
    </AuthLayout>
  );
};
