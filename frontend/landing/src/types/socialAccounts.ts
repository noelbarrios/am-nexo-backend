import type { SocialPlatform } from './api';

export type AccountStatus = 'active' | 'paused' | 'blocked' | 'unlinked';

export type AccountAge = 'lt_1m' | 'm1_3' | 'm3_6' | 'gt_6m';

export interface SecurityLevelOut {
  level: number;
  name: string;
  color: 'red' | 'yellow' | 'green' | 'blue' | string;
  age_bracket: AccountAge;
  daily_total_max: number;
  allowed_actions: string[];
}

export interface SocialAccount {
  id: string;
  platform: SocialPlatform;
  username: string;
  declared_age: AccountAge;
  security_level: SecurityLevelOut;
  status: AccountStatus;
  paused_until: string | null;
  pause_reason: string | null;
  linked_at: string;
  unlinked_at: string | null;
}

export interface SocialAccountListResponse {
  accounts: SocialAccount[];
  total: number;
}

export interface ConnectSocialAccountRequest {
  platform: SocialPlatform;
  username: string;
  declared_age: AccountAge;
}

export interface PauseSocialAccountRequest {
  reason?: string | null;
  hours: number;
}

export interface UnlinkSocialAccountResponse {
  message: string;
}

export const SOCIAL_PLATFORMS: Array<{
  id: SocialPlatform;
  label: string;
  placeholder: string;
}> = [
  { id: 'instagram', label: 'Instagram', placeholder: 'tu_usuario_ig' },
  { id: 'tiktok', label: 'TikTok', placeholder: 'tu_usuario_tiktok' },
  { id: 'facebook', label: 'Facebook', placeholder: 'tu.perfil.fb' },
  { id: 'youtube', label: 'YouTube', placeholder: 'tucanal' },
  { id: 'x', label: 'X (Twitter)', placeholder: 'tu_handle_x' },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'tu-perfil-linkedin' },
];

export const ACCOUNT_AGE_OPTIONS: Array<{
  value: AccountAge;
  label: string;
  previewLevel: SecurityLevelOut;
}> = [
  {
    value: 'lt_1m',
    label: 'Menos de 1 mes',
    previewLevel: {
      level: 1,
      name: 'Recién nacida',
      color: 'red',
      age_bracket: 'lt_1m',
      daily_total_max: 10,
      allowed_actions: ['view', 'like'],
    },
  },
  {
    value: 'm1_3',
    label: '1 a 3 meses',
    previewLevel: {
      level: 2,
      name: 'En calentamiento',
      color: 'yellow',
      age_bracket: 'm1_3',
      daily_total_max: 25,
      allowed_actions: ['view', 'like', 'follow', 'page_like'],
    },
  },
  {
    value: 'm3_6',
    label: '3 a 6 meses',
    previewLevel: {
      level: 3,
      name: 'Estable',
      color: 'green',
      age_bracket: 'm3_6',
      daily_total_max: 50,
      allowed_actions: ['view', 'like', 'follow', 'page_like', 'subscribe', 'connection'],
    },
  },
  {
    value: 'gt_6m',
    label: 'Más de 6 meses',
    previewLevel: {
      level: 4,
      name: 'Veterana',
      color: 'blue',
      age_bracket: 'gt_6m',
      daily_total_max: 100,
      allowed_actions: [
        'view',
        'like',
        'follow',
        'page_like',
        'subscribe',
        'connection',
        'comment',
      ],
    },
  },
];

export const ACTION_LABELS_ES: Record<string, string> = {
  view: 'Ver contenido',
  like: 'Dar like',
  follow: 'Seguir cuenta',
  page_like: 'Like a página',
  subscribe: 'Suscribirse',
  connection: 'Conectar',
  comment: 'Comentar',
};

export function formatAllowedActionsEs(actions: string[]): string[] {
  return actions.map((action) => ACTION_LABELS_ES[action] ?? action);
}
