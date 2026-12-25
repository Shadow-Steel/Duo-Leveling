// The challenge rules.
export const PUSHUP_GOAL = 20;
export const ABS_GOAL = 30;
// Seasons are calendar years. Everything before the first one is the warm-up.
export const SEASON_FIRST_YEAR = 2027;

export const MAX_MEMBERS = 10;

// The party relay, a free Cloudflare Worker deployed from the relay folder.
export const RELAY_URL: string = process.env.EXPO_PUBLIC_RELAY_URL || '';
// Free public service that shows alerts on Android. No account needed.
export const NTFY_URL = process.env.EXPO_PUBLIC_NTFY_URL || 'https://ntfy.sh';
export const NTFY_HOST = NTFY_URL.replace(/^https?:\/\//, '');
