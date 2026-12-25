import { pushKey, PushSetup } from './relay';

/** Alerts (and the iPhone's reminders) arrive as web push from the relay; public/sw.js shows them. */
export type PushState = 'on' | 'off' | 'blocked' | 'none';

const supported = () =>
  typeof window !== 'undefined' && 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;

async function subscription() {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function pushSubscription(): Promise<PushSetup['sub'] | null> {
  if (!supported() || Notification.permission !== 'granted') return null;
  return (await subscription().catch(() => null))?.toJSON() ?? null;
}

export async function pushState(): Promise<PushState> {
  if (!supported()) return 'none';
  if (Notification.permission === 'denied') return 'blocked';
  return (await pushSubscription()) ? 'on' : 'off';
}

const bytes = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Must be called from a tap: iPhones only ask for permission then. */
export async function enablePush(): Promise<PushState> {
  if (!supported()) return 'none';
  if ((await Notification.requestPermission()) !== 'granted') return pushState();
  // On a first visit the service worker may still be installing. It never gets ready if that failed.
  const slow = new Promise<never>((_, no) => setTimeout(() => no(new Error('This page is still loading')), 20000));
  const [key, registration] = await Promise.all([pushKey(), Promise.race([navigator.serviceWorker.ready, slow])]);
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  return 'on';
}

export const alertsLink = (code: string, id: string) => `#alerts=${code}.${id}`;

/** Set when the Android app opened this page to turn on its alerts. */
export function alertsVisit(): { code: string; id: string } | null {
  const m = typeof window !== 'undefined' && window.location.hash.match(/^#alerts=([A-Z0-9]{10})\.([0-9a-f-]{36})$/);
  return m ? { code: m[1], id: m[2] } : null;
}
