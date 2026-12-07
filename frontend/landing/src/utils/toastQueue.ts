export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  createdAt: number;
}

export const TOAST_AUTO_DISMISS_MS = 4000;
export const MAX_VISIBLE_TOASTS = 5;

export function enqueueToast(
  current: ToastMessage[],
  incoming: Omit<ToastMessage, 'createdAt'> & { createdAt?: number },
  maxVisible = MAX_VISIBLE_TOASTS,
): ToastMessage[] {
  const cleanMessage = incoming.message.trim();
  if (!cleanMessage) return current;

  const entry: ToastMessage = {
    id: incoming.id,
    type: incoming.type,
    message: cleanMessage,
    createdAt: incoming.createdAt ?? Date.now(),
  };

  // Stack newest at the top and bound visible stack
  return [entry, ...current].slice(0, maxVisible);
}

export function dismissToastItem(current: ToastMessage[], id: string): ToastMessage[] {
  return current.filter((item) => item.id !== id);
}
