import { apiClient } from './apiClient';
import type {
  ConnectSocialAccountRequest,
  PauseSocialAccountRequest,
  SocialAccount,
  SocialAccountListResponse,
  UnlinkSocialAccountResponse,
} from '../types/socialAccounts';

export async function listSocialAccounts(): Promise<SocialAccountListResponse> {
  return apiClient.get<SocialAccountListResponse>('/social-accounts');
}

export async function getSocialAccount(accountId: string): Promise<SocialAccount> {
  return apiClient.get<SocialAccount>(`/social-accounts/${encodeURIComponent(accountId)}`);
}

export async function connectSocialAccount(
  payload: ConnectSocialAccountRequest,
): Promise<SocialAccount> {
  return apiClient.post<SocialAccount>('/social-accounts/connect', {
    ...payload,
    username: payload.username.trim().replace(/^@+/, ''),
  });
}

export async function pauseSocialAccount(
  accountId: string,
  payload: PauseSocialAccountRequest,
): Promise<SocialAccount> {
  return apiClient.post<SocialAccount>(
    `/social-accounts/${encodeURIComponent(accountId)}/pause`,
    payload,
  );
}

export async function resumeSocialAccount(accountId: string): Promise<SocialAccount> {
  return apiClient.post<SocialAccount>(
    `/social-accounts/${encodeURIComponent(accountId)}/resume`,
    {},
  );
}

export async function unlinkSocialAccount(
  accountId: string,
): Promise<UnlinkSocialAccountResponse> {
  return apiClient.delete<UnlinkSocialAccountResponse>(
    `/social-accounts/${encodeURIComponent(accountId)}`,
  );
}
