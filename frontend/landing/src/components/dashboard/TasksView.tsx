import React, { useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import type { DailyLimitStatus, SocialPlatform, TaskItem } from '../../types/api';
import { formatTaskAction, getTaskReward, getTaskTitle } from '../../utils/taskLabels';
import { formatCurrencyUSD } from '../../utils/validation';
import { formatPlatformName, PlatformIcon } from '../ui/PlatformIcon';

interface TasksViewProps {
  tasks: TaskItem[];
  dailyLimit: DailyLimitStatus;
  loading: boolean;
  onSelectTask: (task: TaskItem) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  dailyLimit,
  loading,
  onSelectTask,
}) => {
  const [platformFilter, setPlatformFilter] = useState<'all' | SocialPlatform>('all');

  const filtered =
    platformFilter === 'all' ? tasks : tasks.filter((t) => t.platform === platformFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A2E] tracking-tight">
            Tareas disponibles
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Elige una misión, sigue las instrucciones y sube tu captura para recibir el pago.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
          {[
            { id: 'all' as const, label: 'Todas' },
            { id: 'instagram' as const, label: 'Instagram' },
            { id: 'tiktok' as const, label: 'TikTok' },
            { id: 'youtube' as const, label: 'YouTube' },
            { id: 'facebook' as const, label: 'Facebook' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPlatformFilter(tab.id)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                platformFilter === tab.id
                  ? 'bg-white text-[#1A1A2E] shadow-sm'
                  : 'text-slate-600 hover:text-[#1A1A2E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          {dailyLimit.remaining === 0 ? (
            <CheckCircle2 className="w-5 h-5 text-[#008A38] shrink-0" aria-hidden="true" />
          ) : (
            <Clock className="w-5 h-5 text-[#0066CC] shrink-0" aria-hidden="true" />
          )}
          <span className="font-medium text-[#1A1A2E]">
            {dailyLimit.remaining === 0
              ? 'Completaste tu cupo gratuito de 3 tareas por hoy.'
              : `Te quedan ${dailyLimit.remaining} de ${dailyLimit.max_daily} tareas gratuitas hoy.`}
          </span>
        </div>
        <span className="text-xs font-mono tabular-nums font-semibold text-slate-600">
          {dailyLimit.completed_count}/{dailyLimit.max_daily} completadas
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#1A1A2E]">
              No hay tareas disponibles para este filtro
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Solo mostramos tareas de plataformas donde tienes una cuenta social activa.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((task) => {
              const title = getTaskTitle(task);
              const reward = getTaskReward(task);
              return (
                <li
                  key={task.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#0066CC]/8 text-[#0066CC] flex items-center justify-center shrink-0">
                      <PlatformIcon platform={task.platform} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-[#1A1A2E]">{title}</h2>
                      <p className="mt-1 text-xs text-slate-500">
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
                      className="min-h-[42px] px-5 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-45 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      Hacer
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
