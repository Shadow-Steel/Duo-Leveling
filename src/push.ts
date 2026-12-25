import { APP_URL } from './config';
import { PushSetup } from './relay';

export type PushState = 'on' | 'off' | 'blocked' | 'none';

/**
 * The Android app has its own reminders, but it can't receive web push itself. Its party alerts arrive through the
 * phone's browser, which subscribes on a small page of the web version (AlertsPage). The web version is push.web.ts.
 */
export const pushState = async (): Promise<PushState> => 'none';
export const pushSubscription = async (): Promise<PushSetup['sub'] | null> => null;
export const enablePush = async (): Promise<PushState> => 'none';

/** The part after # never leaves the phone's browser, so no server sees the party code. */
export const alertsLink = (code: string, id: string) => `${APP_URL}#alerts=${code}.${id}`;
export const alertsVisit = (): { code: string; id: string } | null => null;
