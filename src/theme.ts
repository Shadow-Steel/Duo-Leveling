import { Platform } from 'react-native';

export const colors = {
  bg: '#05070D',
  bgAlt: '#0A1020',
  panel: 'rgba(12, 24, 48, 0.92)',
  panelEdge: '#2A7FFF',
  glow: '#4FC3FF',
  glowSoft: 'rgba(79, 195, 255, 0.18)',
  text: '#E6F1FF',
  textDim: '#7F93B5',
  rival: '#A07BFF',
  rivalSoft: 'rgba(160, 123, 255, 0.18)',
  success: '#4DFFB8',
  danger: '#FF5470',
  gold: '#FFD166',
};

export const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export const rankColors: Record<string, string> = {
  E: '#8FA3BF',
  D: '#6EE7B7',
  C: '#4FC3FF',
  B: '#A07BFF',
  A: '#FF7AB6',
  S: '#FFD166',
};
