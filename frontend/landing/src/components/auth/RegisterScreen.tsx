import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { evaluatePassword, validateEmail } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';

interface RegisterScreenProps {
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const LATAM_COUNTRIES = [
  { code: 'CO', country: 'Colombia', timezone: 'America/Bogota' },
  { code: 'MX', country: 'México', timezone: 'America/Mexico_City' },
  { code: 'AR', country: 'Argentina', timezone: 'America/Argentina/Buenos_Aires' },
  { code: 'PE', country: 'Perú', timezone: 'America/Lima' },
  { code: 'CL', country: 'Chile', timezone: 'America/Santiago' },
  { code: 'CU', country: 'Cuba', timezone: 'America/Havana' },
  { code: 'EC', country: 'Ecuador', timezone: 'America/Guayaquil' },
  { code: 'VE', country: 'Venezuela', timezone: 'America/Caracas' },
  { code: 'DO', country: 'República Dominicana', timezone: 'America/Santo_Domingo' },
];

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ onToast }) => {
  const { registerUser, setStep } = useAuth();
  const [invitationCode, setInvitationCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('CO');
  const [timezone, setTimezone] = useState('America/Bogota');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const passwordRules = useMemo(() => evaluatePassword(password), [password]);

  const handleCountryChange = (selectedCode: string) => {
    setCountry(selectedCode);
    const match = LATAM_COUNTRIES.find((c) => c.code === selectedCode);
    if (match) setTimezone(match.timezone);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (!invitationCode.trim()) {
      nextErrors.invitation_code = 'El código de invitación es obligatorio.';
    }
    if (displayName.trim().length < 2) {
      nextErrors.display_name = 'Ingresa tu nombre visible (mínimo 2 letras).';
    }
    if (!validateEmail(email)) {
      nextErrors.email = 'Ingresa un correo electrónico válido.';
    }
    if (!passwordRules.isValid) {
      nextErrors.password = 'La contraseña no cumple con todos los requisitos de seguridad.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await registerUser({
        invitation_code: invitationCode.trim().toUpperCase(),
        display_name: displayName.trim(),
        email: email.trim().toLowerCase(),
        password,
        country,
        timezone,
      });
      onToast('success', 'Cuenta creada. Verifica tu correo con el código de 6 dígitos.');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        if (err.fields.length > 0) {
          const map: Record<string, string> = {};
          for (const f of err.fields) map[f.field] = f.message;
          setFieldErrors(map);
        }
      } else {
        setErrorMessage('Error al registrar tu cuenta. Intenta de nuevo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Crea tu cuenta en AM NEXO"
      subtitle="Acceso exclusivo con código de invitación de la beta cerrada."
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
          <label htmlFor="reg-invite" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            Código de invitación
          </label>
          <input
            id="reg-invite"
            type="text"
            value={invitationCode}
            onChange={(e) => setInvitationCode(e.target.value.toUpperCase())}
            placeholder="Ej. IMPULSA2026"
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-[#1A1A2E] font-mono text-sm uppercase tracking-wide placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
          />
          {fieldErrors.invitation_code && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.invitation_code}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
              Nombre visible
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ej. Camila"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-[#1A1A2E] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
            />
            {fieldErrors.display_name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.display_name}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-country" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
              País
            </label>
            <select
              id="reg-country"
              value={country}
              onChange={(e) => handleCountryChange(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-[#1A1A2E] text-sm focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
            >
              {LATAM_COUNTRIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.country}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            Correo electrónico
          </label>
          <input
            id="reg-email"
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
          <label htmlFor="reg-password" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            Contraseña segura
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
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

          <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {[
              { ok: passwordRules.minLength, label: '8+ caracteres' },
              { ok: passwordRules.hasUpper, label: '1 mayúscula' },
              { ok: passwordRules.hasLower, label: '1 minúscula' },
              { ok: passwordRules.hasNumber, label: '1 número' },
              { ok: passwordRules.hasSpecial, label: '1 símbolo (!@#$)' },
            ].map((rule) => (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 ${
                  rule.ok ? 'text-[#008A38] font-medium' : 'text-slate-500'
                }`}
              >
                <Check className={`w-3.5 h-3.5 ${rule.ok ? 'opacity-100' : 'opacity-30'}`} aria-hidden="true" />
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-12 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Creando cuenta...</span>
            </>
          ) : (
            <span>Registrarme en AM NEXO</span>
          )}
        </button>

        <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
          ¿Ya tienes cuenta?{' '}
          <button
            type="button"
            onClick={() => setStep('login')}
            className="font-semibold text-[#0066CC] hover:underline py-1"
          >
            Inicia sesión
          </button>
        </div>
      </form>
    </AuthLayout>
  );
};
