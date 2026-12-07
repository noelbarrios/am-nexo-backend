import React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Handshake,
  Lock,
  Wallet,
} from 'lucide-react';
import type {
  DailyLimitStatus,
  TaskItem,
  UserProfile,
  WalletBalance,
} from '../../types/api';
import type { SocialAccount } from '../../types/socialAccounts';
import { formatTaskAction, getTaskReward, getTaskTitle } from '../../utils/taskLabels';
import { formatCurrencyUSD } from '../../utils/validation';
import { formatPlatformName, PlatformIcon } from '../ui/PlatformIcon';
import type { DashboardTab } from './AppShell';

interface HomeDashboardProps {
  user: UserProfile;
  balance: WalletBalance;
  dailyLimit: DailyLimitStatus;
  availableTasks: TaskItem[];
  socialAccounts: SocialAccount[];
  loading: boolean;
  isOfflineFallback: boolean;
  onSelectTask: (task: TaskItem) => void;
  onNavigateTab: (tab: DashboardTab) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  user,
  balance,
  dailyLimit,
  availableTasks,
  socialAccounts,
  loading,
  isOfflineFallback,
  onSelectTask,
  onNavigateTab,
}) => {
  const completed = Math.min(dailyLimit.completed_count, dailyLimit.max_daily);
  const progressPct = Math.round((completed / Math.max(1, dailyLimit.max_daily)) * 100);
  const p2pUnlocked = completed >= dailyLimit.max_daily;
  const activeAccounts = socialAccounts.filter((a) => a.status === 'active');
  const primaryAccount = activeAccounts[0] ?? socialAccounts[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1A2E] tracking-tight">
            Hola, {user.display_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Completa tus tareas verificadas y suma saldo real hoy.
          </p>
        </div>
        {isOfflineFallback && (
          <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            Modo sin conexión · Mostrando datos guardados
          </p>
        )}
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section
          aria-label="Resumen de billetera"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600">Balance disponible</span>
              <Wallet className="w-5 h-5 text-[#0066CC]" aria-hidden="true" />
            </div>
            {loading ? (
              <div className="mt-3 h-10 w-36 bg-slate-100 rounded-lg animate-pulse" />
            ) : (
              <p className="mt-2 text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[#1A1A2E] tracking-tight">
                {formatCurrencyUSD(balance.available)}
              </p>
            )}
            <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-x-4 sm:gap-y-1 text-xs text-slate-600">
              <span>
                En verificación:{' '}
                <strong className="font-mono tabular-nums text-[#1A1A2E]">
                  {formatCurrencyUSD(balance.pending)}
                </strong>
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>
                Total ganado:{' '}
                <strong className="font-mono tabular-nums text-[#008A38]">
                  {formatCurrencyUSD(balance.total_earned)}
                </strong>
              </span>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('accounts')}
              className="text-xs text-slate-600 hover:text-[#0066CC] truncate text-left py-1"
            >
              {primaryAccount
                ? `@${primaryAccount.username} · Nivel ${primaryAccount.security_level.level} (${socialAccounts.length} cuentas)`
                : 'Conectar cuenta social'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('wallet')}
              className="text-sm font-semibold text-[#0066CC] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1"
            >
              <span>Ver billetera</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        <section
          aria-label="Progreso diario para Apoyo Mutuo"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-600">Progreso diario · Apoyo Mutuo P2P</p>
                <h2 className="mt-1 text-xl font-bold text-[#1A1A2E]">
                  {p2pUnlocked
                    ? '¡Apoyo Mutuo P2P desbloqueado!'
                    : `Te faltan ${dailyLimit.remaining} ${
                        dailyLimit.remaining === 1 ? 'tarea' : 'tareas'
                      } para desbloquear P2P`}
                </h2>
              </div>
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  p2pUnlocked
                    ? 'bg-[#00C853]/15 text-[#008A38]'
                    : 'bg-[#0066CC]/10 text-[#0066CC]'
                }`}
              >
                {p2pUnlocked ? (
                  <Handshake className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Lock className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-2">
                <span>Meta diaria gratuita</span>
                <span className="font-mono tabular-nums text-[#1A1A2E] font-semibold">
                  {completed} / {dailyLimit.max_daily} tareas
                </span>
              </div>
              <div
                className="w-full h-3 bg-slate-100 rounded-full overflow-hidden"
                role="progressbar"
                aria-valuenow={completed}
                aria-valuemin={0}
                aria-valuemax={dailyLimit.max_daily}
                aria-label="Progreso de tareas diarias para desbloquear Apoyo Mutuo"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    p2pUnlocked ? 'bg-[#00C853]' : 'bg-[#0066CC]'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 flex items-center gap-1.5">
              {p2pUnlocked ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#008A38] shrink-0" aria-hidden="true" />
                  <span>Acceso activo al intercambio P2P por el día de hoy.</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 text-[#0066CC] shrink-0" aria-hidden="true" />
                  <span>Completa 3 tareas hoy para habilitar ofertas entre usuarios.</span>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('tasks')}
              className="px-4 py-2 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {p2pUnlocked ? 'Ver historial' : 'Ir a tareas'}
            </button>
          </div>
        </section>
      </div>

      {/* Available Tasks */}
      <section aria-label="Tareas disponibles hoy" className="bg-white border border-slate-200 rounded-2xl">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#1A1A2E]">Tareas disponibles</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mostrando misiones compatibles con tus cuentas activas
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('tasks')}
            className="text-sm font-semibold text-[#0066CC] hover:underline whitespace-nowrap shrink-0 py-1"
          >
            Ver todas ({availableTasks.length})
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : availableTasks.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-[#1A1A2E]">
              No hay más tareas disponibles por ahora
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Conecta más cuentas activas o revisa tu historial de capturas enviadas.
            </p>
            <div className="mt-4 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab('accounts')}
                className="px-4 py-2 rounded-xl bg-[#0066CC] text-white text-xs font-semibold hover:bg-[#0052A3]"
              >
                Mis cuentas
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('history')}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#1A1A2E] hover:bg-slate-50"
              >
                Ver historial
              </button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {availableTasks.map((task) => {
              const title = getTaskTitle(task);
              const reward = getTaskReward(task);
              return (
                <li
                  key={task.id}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#0066CC]/8 text-[#0066CC] flex items-center justify-center shrink-0">
                      <PlatformIcon platform={task.platform} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1A1A2E] truncate">{title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatPlatformName(task.platform)} · {formatTaskAction(task.action)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-[#008A38]">
                      +{formatCurrencyUSD(reward)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      disabled={dailyLimit.remaining <= 0}
                      className="min-h-[40px] px-5 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-45 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      Hacer
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
