import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  PauseCircle,
  PlayCircle,
  Plus,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError } from '../../services/apiClient';
import {
  pauseSocialAccount,
  resumeSocialAccount,
  unlinkSocialAccount,
} from '../../services/socialAccounts';
import {
  formatAllowedActionsEs,
  type SocialAccount,
} from '../../types/socialAccounts';
import type { ToastType } from '../../utils/toastQueue';
import { formatPlatformName, PlatformIcon } from '../ui/PlatformIcon';

interface SocialAccountsListProps {
  accounts: SocialAccount[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onOpenConnect: () => void;
  onToast: (type: ToastType, message: string) => void;
}

function getLevelBadgeStyles(color: string): string {
  switch (color) {
    case 'red':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'yellow':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'green':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'blue':
      return 'bg-blue-50 text-[#0066CC] border-blue-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const SocialAccountsList: React.FC<SocialAccountsListProps> = ({
  accounts,
  loading,
  onRefresh,
  onOpenConnect,
  onToast,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pauseTarget, setPauseTarget] = useState<SocialAccount | null>(null);
  const [pauseHours, setPauseHours] = useState<number>(24);
  const [pauseReason, setPauseReason] = useState<string>('');
  const [unlinkTarget, setUnlinkTarget] = useState<SocialAccount | null>(null);

  const handleResume = async (account: SocialAccount) => {
    setBusyId(account.id);
    try {
      await resumeSocialAccount(account.id);
      await onRefresh();
      onToast('success', `Cuenta @${account.username} reanudada.`);
    } catch (err) {
      onToast('error', err instanceof ApiError ? err.message : 'No pudimos reanudar la cuenta.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmPause = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pauseTarget) return;

    setBusyId(pauseTarget.id);
    try {
      await pauseSocialAccount(pauseTarget.id, {
        hours: pauseHours,
        reason: pauseReason.trim() || null,
      });
      await onRefresh();
      onToast('info', `Cuenta @${pauseTarget.username} pausada por ${pauseHours} horas.`);
      setPauseTarget(null);
      setPauseReason('');
      setPauseHours(24);
    } catch (err) {
      onToast('error', err instanceof ApiError ? err.message : 'No pudimos pausar la cuenta.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmUnlink = async () => {
    if (!unlinkTarget) return;
    setBusyId(unlinkTarget.id);
    try {
      const res = await unlinkSocialAccount(unlinkTarget.id);
      await onRefresh();
      onToast('warning', res.message || 'Cuenta desvinculada. Cooldown de 48 horas aplicado.');
      setUnlinkTarget(null);
    } catch (err) {
      onToast(
        'error',
        err instanceof ApiError ? err.message : 'No pudimos desvincular la cuenta.',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A2E] tracking-tight">Mis cuentas sociales</h1>
          <p className="mt-1 text-sm text-slate-600">
            Administra tus perfiles vinculados (máximo 2 cuentas por red social).
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenConnect}
          className="h-11 px-5 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 self-start sm:self-auto transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Conectar cuenta</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div key={item} className="h-40 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-[#1A1A2E]">
            Aún no tienes cuentas sociales vinculadas
          </p>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Conecta al menos una cuenta de Instagram, TikTok, Facebook, YouTube, X o LinkedIn para recibir tareas disponibles.
          </p>
          <button
            type="button"
            onClick={onOpenConnect}
            className="mt-5 h-11 px-5 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white font-semibold text-sm inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Conectar mi primera cuenta</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {accounts.map((account) => {
            const isPaused = account.status === 'paused';
            const isBlocked = account.status === 'blocked';
            const isBusy = busyId === account.id;
            const actionsEs = formatAllowedActionsEs(account.security_level.allowed_actions);

            return (
              <article
                key={account.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#0066CC]/10 text-[#0066CC] flex items-center justify-center shrink-0">
                      <PlatformIcon platform={account.platform} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-base font-bold text-[#1A1A2E] truncate">
                          @{account.username}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold ${getLevelBadgeStyles(
                            account.security_level.color,
                          )}`}
                        >
                          <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Nivel {account.security_level.level} · {account.security_level.name}
                          </span>
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-slate-600">
                        {formatPlatformName(account.platform)} ·{' '}
                        <span
                          className={
                            isPaused
                              ? 'text-amber-700 font-semibold'
                              : isBlocked
                                ? 'text-red-600 font-semibold'
                                : 'text-[#008A38] font-semibold'
                          }
                        >
                          {isPaused ? 'Pausada' : isBlocked ? 'Bloqueada' : 'Activa'}
                        </span>{' '}
                        · Vinculada el{' '}
                        {new Date(account.linked_at).toLocaleDateString('es-419', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>

                  {/* Toggle Pause/Resume + Unlink */}
                  <div className="flex items-center gap-2 shrink-0">
                    {!isBlocked && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          isPaused ? handleResume(account) : setPauseTarget(account)
                        }
                        aria-label={
                          isPaused
                            ? `Reanudar cuenta @${account.username}`
                            : `Pausar cuenta @${account.username}`
                        }
                        className={`min-h-[40px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          isPaused
                            ? 'border-[#00C853] bg-[#00C853]/10 text-[#008A38] hover:bg-[#00C853]/20'
                            : 'border-slate-200 bg-white text-[#1A1A2E] hover:bg-slate-50'
                        }`}
                      >
                        {isPaused ? (
                          <>
                            <PlayCircle className="w-4 h-4" aria-hidden="true" />
                            <span>Reanudar</span>
                          </>
                        ) : (
                          <>
                            <PauseCircle className="w-4 h-4" aria-hidden="true" />
                            <span>Pausar</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setUnlinkTarget(account)}
                      aria-label={`Desvincular cuenta @${account.username}`}
                      className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Desvincular</span>
                    </button>
                  </div>
                </div>

                {/* Security level capacity & allowed actions */}
                <div className="pt-3.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Límite diario de seguridad:</span>{' '}
                    <strong className="font-mono tabular-nums text-[#1A1A2E]">
                      {account.security_level.daily_total_max} acciones/día
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Acciones permitidas:</span>{' '}
                    <span className="font-medium text-[#1A1A2E]">{actionsEs.join(' · ')}</span>
                  </div>
                </div>

                {isPaused && (account.pause_reason || account.paused_until) && (
                  <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                    <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                    <span>
                      Pausada
                      {account.paused_until
                        ? ` hasta el ${new Date(account.paused_until).toLocaleString('es-419', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : ''}
                      {account.pause_reason ? ` — Motivo: ${account.pause_reason}` : ''}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Pause Account Modal */}
      {pauseTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="pause-modal-title" className="text-lg font-bold text-[#1A1A2E]">
                  Pausar @{pauseTarget.username}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  No recibirás tareas para esta cuenta mientras esté pausada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPauseTarget(null)}
                aria-label="Cerrar diálogo de pausa"
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPause} className="mt-5 space-y-4">
              <div>
                <label htmlFor="pause-hours" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                  Duración de la pausa
                </label>
                <select
                  id="pause-hours"
                  value={pauseHours}
                  onChange={(e) => setPauseHours(Number(e.target.value))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
                >
                  <option value={12}>12 horas</option>
                  <option value={24}>24 horas (1 día)</option>
                  <option value={72}>72 horas (3 días)</option>
                  <option value={168}>168 horas (7 días)</option>
                  <option value={720}>720 horas (30 días)</option>
                </select>
              </div>

              <div>
                <label htmlFor="pause-reason" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                  Motivo (opcional)
                </label>
                <input
                  id="pause-reason"
                  type="text"
                  maxLength={500}
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  placeholder="Ej. Descanso temporal para evitar límites de red"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#1A1A2E] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPauseTarget(null)}
                  className="flex-1 h-11 rounded-xl border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busyId === pauseTarget.id}
                  className="flex-1 h-11 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-60 text-white font-semibold text-sm"
                >
                  {busyId === pauseTarget.id ? 'Pausando...' : 'Confirmar pausa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Unlink Confirmation Modal (48h cooldown warning) */}
      {unlinkTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlink-modal-title"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => setUnlinkTarget(null)}
                aria-label="Cerrar confirmación de desvinculación"
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h2 id="unlink-modal-title" className="mt-4 text-lg font-bold text-[#1A1A2E]">
              ¿Desvincular @{unlinkTarget.username}?
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Si desvinculas esta cuenta de {formatPlatformName(unlinkTarget.platform)},{' '}
              <strong className="text-[#1A1A2E]">
                aplicará un cooldown de 48 horas
              </strong>{' '}
              antes de que puedas volver a vincular el mismo usuario.
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={busyId === unlinkTarget.id}
                onClick={() => setUnlinkTarget(null)}
                className="flex-1 h-11 rounded-xl border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyId === unlinkTarget.id}
                onClick={handleConfirmUnlink}
                className="flex-1 h-11 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold text-sm"
              >
                {busyId === unlinkTarget.id ? 'Desvinculando...' : 'Sí, desvincular'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
