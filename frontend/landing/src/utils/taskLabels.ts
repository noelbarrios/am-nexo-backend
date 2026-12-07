import type { TaskAction, TaskItem } from '../types/api';
import { formatPlatformName } from '../components/ui/PlatformIcon';

const TASK_ACTION_LABELS: Record<TaskAction, string> = {
  view: 'Ver contenido',
  like: 'Dar like',
  follow: 'Seguir cuenta',
  subscribe: 'Suscribirse',
  page_like: 'Like a página',
  connection: 'Conectar',
  comment: 'Comentar',
};

export function formatTaskAction(action: TaskAction): string {
  return TASK_ACTION_LABELS[action] ?? action;
}

export function getTaskTitle(task: TaskItem): string {
  if (task.title && task.title.trim()) return task.title;
  return `${formatTaskAction(task.action)} en ${formatPlatformName(task.platform)}`;
}

export function getTaskReward(task: TaskItem): number {
  const raw = task.user_amount ?? task.reward_gross ?? 0;
  const parsed = typeof raw === 'string' ? Number.parseFloat(raw) : Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getTaskInstructions(task: TaskItem): string {
  if (task.instructions && task.instructions.trim()) return task.instructions;
  return `Abre el enlace en ${formatPlatformName(task.platform)} con tu cuenta vinculada, realiza la acción "${formatTaskAction(task.action)}" y sube una captura de pantalla como comprobante.`;
}
