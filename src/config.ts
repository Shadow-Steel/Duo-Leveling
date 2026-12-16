// The challenge rules.
export const PUSHUP_GOAL = 20;
export const ABS_GOAL = 30;

// Free public relay used for syncing and alerts. No account needed.
// The party code is the secret part of every topic name.
export const NTFY_URL = process.env.EXPO_PUBLIC_NTFY_URL || 'https://ntfy.sh';
export const NTFY_HOST = NTFY_URL.replace(/^https?:\/\//, '');
