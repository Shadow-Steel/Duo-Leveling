import * as Speech from 'expo-speech';

/** Say something now, cutting off whatever was being said. */
export function say(text: string) {
  try {
    Speech.stop();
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
