import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, Upload, X } from 'lucide-react';
import { apiClient, ApiError } from '../../services/apiClient';
import type { TaskItem } from '../../types/api';
import { getTaskInstructions, getTaskReward, getTaskTitle, formatTaskAction } from '../../utils/taskLabels';
import { formatCurrencyUSD } from '../../utils/validation';
import type { ToastType } from '../../utils/toastQueue';
import { formatPlatformName, PlatformIcon } from '../ui/PlatformIcon';

interface TaskDetailModalProps {
  task: TaskItem | null;
  dailyRemaining: number;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
  onToast: (type: ToastType, message: string) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  dailyRemaining,
  onClose,
  onSubmitted,
  onToast,
}) => {
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!task) return null;

  const reward = getTaskReward(task);
  const title = getTaskTitle(task);
  const instructions = getTaskInstructions(task);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanUrl = screenshotUrl.trim();
    if (!cleanUrl) {
      setErrorMessage('Ingresa la URL o referencia de tu captura de pantalla.');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post(`/tasks/${encodeURIComponent(task.id)}/submit`, {
        screenshot_url: cleanUrl,
        notes: notes.trim() || null,
      });
      await onSubmitted();
      onToast('success', '¡Tarea enviada! La recompensa quedó en verificación.');
      setScreenshotUrl('');
      setNotes('');
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('No pudimos enviar la tarea. Intenta nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-slate-100">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <PlatformIcon platform={task.platform} className="w-3.5 h-3.5 text-[#0066CC]" />
              <span>{formatPlatformName(task.platform)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTaskAction(task.action)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#008A38] font-semibold">
                +{formatCurrencyUSD(reward)}
              </span>
            </p>
            <h2 id="task-modal-title" className="mt-1 text-lg font-bold text-[#1A1A2E] leading-snug">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle de tarea"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-[#1A1A2E] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {dailyRemaining <= 0 && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
              <span>Ya completaste tus 3 tareas gratuitas de hoy.</span>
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

          <div className="bg-[#F9FAFB] rounded-xl p-4 border border-slate-200/80 space-y-3">
            <p className="text-xs font-semibold text-[#1A1A2E]">Instrucciones paso a paso</p>
            <p className="text-sm text-slate-700 leading-relaxed">{instructions}</p>
            <a
              href={task.target}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0066CC] hover:underline py-1"
            >
              <span>Abrir contenido en {formatPlatformName(task.platform)}</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div>
            <label
              htmlFor="task-screenshot-url"
              className="block text-sm font-medium text-[#1A1A2E] mb-1.5"
            >
              Enlace de captura de pantalla (comprobante)
            </label>
            <div className="relative">
              <input
                id="task-screenshot-url"
                type="url"
                value={screenshotUrl}
                onChange={(e) => setScreenshotUrl(e.target.value)}
                placeholder="https://capturas.amnexo.app/mi-prueba.png"
                className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-300 bg-white text-sm text-[#1A1A2E] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
              />
              <Upload
                className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          <div>
            <label htmlFor="task-notes" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
              Notas para verificación (opcional)
            </label>
            <textarea
              id="task-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Realizado desde mi cuenta vinculada"
              className="w-full p-3 rounded-xl border border-slate-300 bg-white text-sm text-[#1A1A2E] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066CC]/25 focus:border-[#0066CC]"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-xl border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || dailyRemaining <= 0}
              className="h-11 px-6 rounded-xl bg-[#00C853] hover:bg-[#00A844] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Enviar captura</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
