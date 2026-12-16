// Web version (used by the iPhone Home Screen app). Push here is standard Web Push:
// the Supabase "notify" function sends both the daily reminder and rival alerts.
import { VAPID_PUBLIC_KEY } from './config';

export type AlertStatus = 'native' | 'unsupported' | 'needs-install' | 'off' | 'on' | 'blocked';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;

let registration: Promise<ServiceWorkerRegistration | null> | null = null;
function getRegistration() {
  if (!registration) {
    registration =
      'serviceWorker' in navigator
        ? navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).catch(() => null)
        : Promise.resolve(null);
  }
  return registration;
}

export function alertStatus(): AlertStatus {
  if (isIOS() && !isStandalone()) return 'needs-install';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window) || !VAPID_PUBLIC_KEY)
    return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' ? 'on' : 'off';
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** Must be called from a button tap (iPhone requires it). Returns the subscription or null. */
export async function enableWebPush(): Promise<object | null> {
  if (alertStatus() === 'unsupported' || alertStatus() === 'needs-install') return null;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return null;
  return getWebPushSubscription(true);
}

export async function getWebPushSubscription(create = false): Promise<object | null> {
  try {
    if (alertStatus() !== 'on') return null;
    const reg = await getRegistration();
    if (!reg) return null;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && create) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }
    return sub ? sub.toJSON() : null;
  } catch {
    return null;
  }
}

// The daily reminder is sent by the server for web, so there's nothing to schedule here.
export async function scheduleDailyReminder(_hour: number, _minute: number) {
  getRegistration();
  return true;
}

export async function getPushToken(): Promise<string | null> {
  getRegistration();
  return null;
}
