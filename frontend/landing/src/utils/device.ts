import type { DeviceMetadata } from '../types/api';

const DEVICE_ID_STORAGE_KEY = 'am_nexo_device_id';

function generateFingerprint(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android Web';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Safari';
  if (/Mac/i.test(ua)) return 'Mac Browser';
  if (/Windows/i.test(ua)) return 'Windows Browser';
  return 'Web Browser';
}

export function getDeviceMetadata(): DeviceMetadata {
  let fingerprint = '';
  try {
    fingerprint = localStorage.getItem(DEVICE_ID_STORAGE_KEY) ?? '';
    if (!fingerprint || fingerprint.length < 8) {
      fingerprint = generateFingerprint();
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, fingerprint);
    }
  } catch {
    fingerprint = generateFingerprint();
  }

  return {
    fingerprint,
    label: getDeviceLabel(),
  };
}
