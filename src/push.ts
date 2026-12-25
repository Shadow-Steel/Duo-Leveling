import { PushSetup } from './relay';

export type PushState = 'on' | 'off' | 'blocked' | 'none';

/** Android has its own reminders and gets party alerts in the ntfy app. The web version is push.web.ts. */
export const pushState = async (): Promise<PushState> => 'none';
export const pushSubscription = async (): Promise<PushSetup['sub'] | null> => null;
export const enablePush = async (): Promise<PushState> => 'none';
