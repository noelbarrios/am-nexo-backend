import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Shield } from 'lucide-react';
import { ApiError } from '../../services/apiClient';
import { connectSocialAccount } from '../../services/socialAccounts';
import type { SocialPlatform } from '../../types/api';
import {
  ACCOUNT_AGE_OPTIONS,
  formatAllowedActionsEs,
  SOCIAL_PLATFORMS,
  type AccountAge,
  type SocialAccount,
} from '../../types/socialAccounts';
import type { ToastType } from '../../utils/toastQueue';
import { formatPlatformName, PlatformIcon } from '../ui/PlatformIcon';

interface ConnectAccountFormProps {
  existingAccounts: SocialAccount[];
  onConnected: () => Promise<void>;
  onCancel: () => void;
  onToast: (type: ToastType, message: string) => void;
}

const PREVIEW_BADGE_STYLES: Record<string, string> = {
  red: 'bg-red-50 text-red-700 border-red-200',
  yellow: 'bg-amber-50 text-amber-800 border-amber-200',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  blue: 'bg-blue-50 text-[#0066CC] border-blue-200',
};

export const ConnectAccountForm: React.FC<ConnectAccountFormProps> = ({
  existingAccounts,
  onConnected,
  onCancel,
  onToast,
}) => {
  const [platform, setPlatform] = useState<SocialPlatform>('instagram');
  const [username, setUsername] = useState('');
  const [declaredAge, setDeclaredAge] = useState<AccountAge>('m1_3');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const countByPlatform = useMemo(() => {
    const counts: Record<SocialPlatform, number> = {
      instagram: 0,
      tiktok: 0,
      facebook: 0,
      youtube: 0,
      x: 0,
      linkedin: 0,
    };
    for (const acc of existingAccounts) {
      if (acc.status !== 'unlinked') {
        counts[acc.platform] = (counts[acc.platform] ?? 0) + 1;
      }
    }
    return counts;
  }, [existingAccounts]);

  const currentPlatformCount = countByPlatform[platform] ?? 0;
  const maxReachedForSelected = currentPlatformCount >= 2;
  const selectedPlatformMeta =
    SOCIAL_PLATFORMS.find((p) => p.id === platform) ?? SOCIAL_PLATFORMS[0];
  const selectedAgeMeta =
    ACCOUNT_AGE_OPTIONS.find((opt) => opt.value === declaredAge) ?? ACCOUNT_AGE_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUsername = username.trim().replace(/^@+/, '');
    if (cleanUsername.length < 3 || cleanUsername.length > 100) {
      setErrorMessage('El nombre de usuario debe tener entre 3 y 100 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await connectSocialAccount({
        platform,
        username: cleanUsername,
        declared_age: declaredAge,
      });
      await onConnected();
      onToast(
        'success',
        `Cuenta @${created.username} conectada en Nivel ${created.security_level.level} (${created.security_level.name}).`,
      );
      onCancel();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'max_cuentas_por_red') {
          setErrorMessage(
            `Límite alcanzado (${err.code}): Ya tienes el máximo de 2 cuentas activas en ${formatPlatformName(platform)}. Desvincula una antes de agregar otra.`,
          );
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('No pudimos conectar la cuenta. Intenta de nuevo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Volver a Mis cuentas"
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver</span>
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A2E] tracking-tight">Conectar cuenta social</h1>
          <p className="text-sm text-slate-600">
            Máximo 2 cuentas activas por red social · Cooldown de 48h al desvincular.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-6"
      >
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Platform selector */}
        <div>
          <span className="block text-sm font-medium text-[#1A1A2E] mb-2">
            1. Elige la plataforma
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {SOCIAL_PLATFORMS.map((item) => {
              const selected = platform === item.id;
              const count = countByPlatform[item.id] ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPlatform(item.id);
                    setErrorMessage('');
                  }}
                  className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                    selected
                      ? 'border-[#0066CC] bg-[#0066CC]/8 text-[#0066CC]'
                      : 'border-slate-200 bg-white text-[#1A1A2E] hover:bg-slate-50'
                  }`}
                >
                  <PlatformIcon platform={item.id} className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight truncate">{item.label}</p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {count}/2 cuentas
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {maxReachedForSelected && (
            <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Ya alcanzaste el máximo de 2 cuentas en {selectedPlatformMeta.label}. Puedes intentar enviar para validar o elegir otra red.
            </p>
          )}
        </div>

        {/* Username input */}
        <div>
          <label htmlFor="social-username" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            2. Usuario de {selectedPlatformMeta.label}
          </label>
          <div className="relative">
            <span
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium"
              aria-hidden="true"
            >
              @
            </span>
            <input
              id="social-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={selectedPlatformMeta.placeholder}
              className="w-full h-11 pl-8 pr-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#1A1A2E] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
            />
          </div>
        </div>

        {/* Age selector */}
        <div>
          <label htmlFor="social-age" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
            3. Antigüedad de la cuenta
          </label>
          <select
            id="social-age"
            value={declaredAge}
            onChange={(e) => setDeclaredAge(e.target.value as AccountAge)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
          >
            {ACCOUNT_AGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Live Security Level Preview */}
          <div className="mt-3 p-4 rounded-xl bg-[#F9FAFB] border border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">
                Nivel de seguridad asignado:
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold ${
                  PREVIEW_BADGE_STYLES[selectedAgeMeta.previewLevel.color] ??
                  'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Nivel {selectedAgeMeta.previewLevel.level} · {selectedAgeMeta.previewLevel.name}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Límite diario:{' '}
              <strong className="font-mono tabular-nums text-[#1A1A2E]">
                {selectedAgeMeta.previewLevel.daily_total_max} acciones/día
              </strong>{' '}
              · Permitidas:{' '}
              <span className="text-[#1A1A2E] font-medium">
                {formatAllowedActionsEs(selectedAgeMeta.previewLevel.allowed_actions).join(', ')}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 px-5 rounded-xl border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-11 px-6 rounded-xl bg-[#00C853] hover:bg-[#00A844] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Conectando...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Conectar cuenta</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
