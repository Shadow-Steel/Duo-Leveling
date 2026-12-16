// Sync settings. Fill these in (or set them as EXPO_PUBLIC_* environment
// variables in a .env file) after creating a free Supabase project.
// Leave them empty and the app still works on a single phone, without a rival.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const syncEnabled = () => SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;

// The challenge rules.
export const PUSHUP_GOAL = 20;
export const ABS_GOAL = 30;
