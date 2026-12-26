export const colors = {
  bg: '#0A1120',
  bgAlt: '#0C1528',
  card: '#121C33',
  raised: '#1A2745',
  inset: '#0B1428', // inputs, and the track of a choice
  edge: '#2A3C62',
  picked: '#274070',
  hair: 'rgba(255, 255, 255, 0.08)',
  panel: 'rgba(12, 24, 48, 0.92)',
  panelEdge: '#2A7FFF',
  glow: '#4FC3FF',
  glowSoft: 'rgba(79, 195, 255, 0.18)',
  text: '#EFF4FF',
  textDim: '#9FB0CE',
  rival: '#A98BFF',
  rivalSoft: 'rgba(169, 139, 255, 0.18)',
  success: '#4DFFB8',
  danger: '#FF6B86',
  gold: '#FFD166',
  fire: '#FF8A4C',
  line: '#2B5A9E',
  ink: '#04121F', // on a bright colour
};

// Loaded in App.tsx. Never add fontWeight to these: Android would fall back to its own font.
export const display = 'ChakraPetch_600SemiBold';
export const displayBold = 'ChakraPetch_700Bold';

export const rankColors: Record<string, string> = {
  E: '#8FA3BF',
  D: '#6EE7B7',
  C: '#4FC3FF',
  B: '#A07BFF',
  A: '#FF7AB6',
  S: '#FFD166',
};
