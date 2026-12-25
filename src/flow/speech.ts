import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { LineId, LINES } from '../coach/lines';
import { LINE_CLIPS } from './voice.lines';

/** Plays recorded words at once. The Android one is in VoicePlayer.tsx; the web has none. */
export interface Player {
  /** False when these words were never recorded. */
  play(text: string): boolean;
  /** One of the coach's recorded sentences, as base64. */
  line(clip: string, onEnd: () => void): void;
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

/**
 * Say something now, cutting off whatever was being said.
 * Android's own voice can take over a second to start, longer than the time between two words,
 * so there it is only the backup for the recorded one.
 */
export function say(text: string) {
  if (player?.play(text.toLowerCase())) return;
  try {
    if (busy()) Speech.stop();
    Speech.speak(text, { language: Platform.OS === 'web' ? 'en-US' : 'en', rate: 1.15 });
  } catch {
    // No voice on this phone: the numbers on screen still count.
  }
}

/** Say one of the coach's sentences, and report when it is over. */
export function sayLine(id: LineId, onEnd: () => void) {
  const clip = LINE_CLIPS[id];
  if (player && clip) return player.line(clip, onEnd);
  try {
    if (busy()) Speech.stop();
    const language = Platform.OS === 'web' ? 'en-US' : 'en';
    Speech.speak(LINES[id], { language, rate: 1.05, onDone: onEnd, onStopped: onEnd, onError: onEnd });
  } catch {
    onEnd();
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
