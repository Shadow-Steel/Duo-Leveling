// Web version (used on iPhone from the Home Screen). A web page can't schedule its own
// alarms, so the party relay sends its reminder at the chosen time (see push.web.ts).
export const localReminders = false;

const isIOS = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true);

/** On iPhone, Safari only keeps data reliably for Home Screen web apps. */
export const needsHomeScreenInstall = () => isIOS() && !isStandalone();

export async function scheduleDailyReminder(_hour: number, _minute: number) {
  return true;
}

export async function cancelDailyReminder() {}
