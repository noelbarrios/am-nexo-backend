import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { TaskItem, VerificationStatus } from '../../types/api';
import { formatTaskAction, getTaskReward, getTaskTitle } from '../../utils/taskLabels';
import { formatCurrencyUSD } from '../../utils/validation';
import { formatPlatformName, PlatformIcon } from '../ui/PlatformIcon';

interface TaskHistoryViewProps {
  historyTasks: TaskItem[];
  loading: boolean;
}

type HistoryFilter = 'all' | VerificationStatus;

export const TaskHistoryView: React.FC<TaskHistoryViewProps> = ({ historyTasks, loading }) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return historyTasks;
    return historyTasks.filter((t) => t.verification_status === filter);
  }, [filter, historyTasks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A2E] tracking-tight">
            Historial de tareas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulta el estado de verificación de todas tus capturas enviadas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
          {[
            { id: 'all' as const, label: 'Todas' },
            { id: 'pending' as const, label: 'Pendientes' },
            { id: 'approved' as const, label: 'Aprobadas' },
            { id: 'rejected' as const, label: 'Rechazadas' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-[#1A1A2E] shadow-sm'
                  : 'text-slate-600 hover:text-[#1A1A2E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#1A1A2E]">
              Aún no tienes tareas en esta categoría
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cuando envíes una captura de pantalla aparecerá aquí con su estado de revisión.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((task) => {
              const statusMeta =
                task.verification_status === 'approved'
                  ? {
                      icon: CheckCircle2,
                      text: 'Aprobada',
                      color: 'text-[#008A38]',
                    }
                  : task.verification_status === 'rejected'
                    ? {
                        icon: XCircle,
                        text: 'Rechazada',
                        color: 'text-red-600',
                      }
                    : task.verification_status === 'manual_review'
                      ? {
                          icon: Clock,
                          text: 'Revisión manual',
                          color: 'text-amber-700',
                        }
                      : {
                          icon: Clock,
                          text: 'Pendiente de revisión',
                          color: 'text-[#0066CC]',
                        };
              const StatusIcon = statusMeta.icon;
              const title = getTaskTitle(task);
              const reward = getTaskReward(task);

              return (
                <li
                  key={task.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#1A1A2E] flex items-center justify-center shrink-0">
                      <PlatformIcon platform={task.platform} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1A1A2E]">{title}</p>
                      <p className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                        <span>{formatPlatformName(task.platform)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTaskAction(task.action)}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`inline-flex items-center gap-1 font-medium ${statusMeta.color}`}>
                          <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{statusMeta.text}</span>
                        </span>
                      </p>
                      {task.rejection_reason && (
                        <p className="mt-1 text-xs text-red-600">{task.rejection_reason}</p>
                      )}
                    </div>
                  </div>

                  <span className="text-base font-bold font-mono tabular-nums text-[#1A1A2E] shrink-0">
                    {formatCurrencyUSD(reward)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
