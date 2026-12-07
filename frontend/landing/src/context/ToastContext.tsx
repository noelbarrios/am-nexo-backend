import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ToastContainer } from '../components/ui/Toast';
import {
  dismissToastItem,
  enqueueToast,
  TOAST_AUTO_DISMISS_MS,
  type ToastMessage,
  type ToastType,
} from '../utils/toastQueue';

interface ToastContextValue {
  toasts: ToastMessage[];
  showToast: (type: ToastType, message: string) => string;
  dismissToast: (id: string) => void;
  success: (message: string) => string;
  error: (message: string) => string;
  info: (message: string) => string;
  warning: (message: string) => string;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => dismissToastItem(prev, id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string): string => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => enqueueToast(prev, { id, type, message }));

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => dismissToastItem(prev, id));
      }, TOAST_AUTO_DISMISS_MS);
      timersRef.current.set(id, timer);

      return id;
    },
    [],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const success = useCallback((message: string) => showToast('success', message), [showToast]);
  const error = useCallback((message: string) => showToast('error', message), [showToast]);
  const info = useCallback((message: string) => showToast('info', message), [showToast]);
  const warning = useCallback((message: string) => showToast('warning', message), [showToast]);

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showToast,
        dismissToast,
        success,
        error,
        info,
        warning,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast debe usarse dentro de ToastProvider');
  }
  return ctx;
}
