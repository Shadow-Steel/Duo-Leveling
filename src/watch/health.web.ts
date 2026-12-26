import type { ExtraEntry } from '../types';
import { emptyHaul, Haul } from './body';
import type { Phone, Reading } from './data';

// A web page can't reach the health data on a phone. On an iPhone the numbers come in as pasted text (shortcut.ts).

export const PHONE: Phone = 'iphone';
export const HEALTH_CONNECT = '';

/** Only an iPhone or iPad has Shortcuts that can read health data. An iPad calls itself a Mac with a touch screen. */
export const canOpenShortcuts = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** In the same window: a Home Screen app would open an empty Safari page for a new one. */
export const openShortcuts = (url: string) => {
  window.location.href = url;
};

export type Availability = 'ready' | 'install' | 'none';
export const available = async (): Promise<Availability> => 'none';
export const askFor = async (_on: Reading[]): Promise<Reading[]> => [];
export const allowed = async (): Promise<Reading[]> => [];
export const openHealth = () => {};
export const readHealth = async (_on: Reading[], first: string, _extras: ExtraEntry[]): Promise<Haul> =>
  emptyHaul(first);
