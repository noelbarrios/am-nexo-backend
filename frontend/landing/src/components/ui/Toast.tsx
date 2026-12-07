import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage, ToastType } from '../../utils/toastQueue';

export type { ToastMessage, ToastType };

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const TOAST_STYLES: Record<
  ToastType,
  {
    container: string;
    iconWrap: string;
    bar: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  success: {
    container: 'bg-white border-emerald-200 text-[#1A1A2E]',
    iconWrap: 'bg-[#00C853]/12 text-[#008A38]',
    bar: 'bg-[#00C853]',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-white border-red-200 text-[#1A1A2E]',
    iconWrap: 'bg-red-50 text-red-600',
    bar: 'bg-red-500',
    Icon: AlertCircle,
  },
  info: {
    container: 'bg-white border-blue-200 text-[#1A1A2E]',
    iconWrap: 'bg-[#0066CC]/10 text-[#0066CC]',
    bar: 'bg-[#0066CC]',
    Icon: Info,
  },
  warning: {
    container: 'bg-white border-amber-200 text-[#1A1A2E]',
    iconWrap: 'bg-amber-50 text-amber-700',
    bar: 'bg-amber-500',
    Icon: AlertTriangle,
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  return (
    <div
      className="fixed top-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      role="region"
      aria-label="Notificaciones"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const theme = TOAST_STYLES[toast.type];
          const Icon = theme.Icon;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, x: 48, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              role={toast.type === 'error' ? 'alert' : 'status'}
              data-toast-type={toast.type}
              className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 p-3.5 rounded-xl border shadow-lg ${theme.container}`}
            >
              <span
                className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center ${theme.iconWrap}`}
                aria-hidden="true"
              >
                <Icon className="w-4 h-4" />
              </span>
              <p className="text-sm font-medium leading-snug flex-1 pt-0.5">{toast.message}</p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Cerrar notificación"
                className="p-1 -m-1 text-slate-400 hover:text-slate-700 rounded-lg min-h-[32px] min-w-[32px] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <motion.span
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 4, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                aria-hidden="true"
                className={`absolute bottom-0 left-0 right-0 h-0.5 opacity-60 ${theme.bar}`}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
