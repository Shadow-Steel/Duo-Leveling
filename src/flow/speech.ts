import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

/** Plays recorded words at once. The Android one is in VoicePlayer.tsx; the web has none. */
export interface Player {
  /** False when a word was never recorded. */
  play(words: string[]): boolean;
  stop(): void;
  /** Let go of the phone's sound output. */
  close(): void;
}

let player: Player | null = null;
export const setPlayer = (p: Player | null) => {
  player = p;
};

// Safari can swallow the next words after a needless stop.
const busy = () => Platform.OS !== 'web' || window.speechSynthesis.speaking || window.speechSynthesis.pending;

/** "up, 107" is three recordings: up, 100, 7. */
const words = (text: string) =>
  text
    .toLowerCase()
    .split(', ')
    .flatMap((w) => (Number(w) > 100 && Number(w) < 200 ? ['100', String(Number(w) - 100)] : [w]));

/**
 * Say something now, cutting off whatever was being said.
 * Android's own voice can take over a second to start, longer than the time between two words,
 * so there it is only the backup for the recorded one.
 */
export function say(text: string) {
  if (player?.play(words(text))) return;
  try {
    if (busy()) Speech.stop();
    Speech.speak(text, { language: Platform.OS === 'web' ? 'en-US' : 'en', rate: 1.15 });
  } catch {
    // No voice on this phone: the numbers on screen still count.
  }
}

export const hush = () => {
  player?.stop();
  try {
    Speech.stop();
  } catch {}
};

/** Training is over. */
export const endSpeech = () => {
  hush();
  player?.close();
};
