import React, { useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { validateOtpCode } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';

interface VerifyEmailScreenProps {
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const VerifyEmailScreen: React.FC<VerifyEmailScreenProps> = ({ onToast }) => {
  const { pendingEmail, verifyEmailCode, setStep } = useAuth();
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  const submitCode = async (code: string) => {
    if (!validateOtpCode(code) || submitting) return;
    setErrorMessage('');
    setSubmitting(true);
    try {
      await verifyEmailCode(code);
      onToast('success', 'Correo verificado. Ahora configura tu PIN de 4 dígitos.');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('No pudimos validar el código. Intenta de nuevo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    setErrorMessage('');

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < pasted.length; i += 1) {
        next[i] = pasted[i];
      }
      setDigits(next);
      const focusIdx = Math.min(5, pasted.length);
      inputsRef.current[focusIdx]?.focus();
      const joined = next.join('');
      if (joined.length === 6) submitCode(joined);
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);

    if (clean && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }

    const joined = next.join('');
    if (joined.length === 6) {
      submitCode(joined);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const fullCode = digits.join('');

  return (
    <AuthLayout
      title="Verifica tu correo"
      subtitle={`Ingresa el código de 6 dígitos que enviamos a ${pendingEmail || 'tu correo'}.`}
    >
      <div className="space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 sm:gap-2.5">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputsRef.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              value={digit}
              aria-label={`Dígito ${index + 1} de 6`}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-bold font-mono tabular-nums rounded-xl border border-slate-300 bg-white text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
            />
          ))}
        </div>

        <p className="text-xs text-slate-500 text-center">
          Puedes pegar los 6 dígitos directamente en la primera casilla.
        </p>

        <button
          type="button"
          disabled={submitting || !validateOtpCode(fullCode)}
          onClick={() => submitCode(fullCode)}
          className="w-full h-12 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Verificando código...</span>
            </>
          ) : (
            <>
              <MailCheck className="w-4 h-4" aria-hidden="true" />
              <span>Confirmar código</span>
            </>
          )}
        </button>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <button
            type="button"
            onClick={() => setStep('register')}
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#1A1A2E] py-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cambiar correo</span>
          </button>
          <span className="text-slate-500">Revisa spam si no aparece</span>
        </div>
      </div>
    </AuthLayout>
  );
};
