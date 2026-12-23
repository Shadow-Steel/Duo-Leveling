import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

// Safari can swallow the next words after a needless stop.
const busy = () => Platform.OS !== 'web' || window.speechSynthesis.speaking || window.speechSynthesis.pending;

/** Say something now, cutting off whatever was being said. */
export function say(text: string) {
  try {
    if (busy()) Speech.stop();
    Speech.speak(text, { language: 'en-US', rate: 1.15 });
  } catch {
    // No voice on this phone: the numbers on screen still count.
  }
}

export const hush = () => {
  try {
    Speech.stop();
  } catch {}
};
