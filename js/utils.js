export function dbToGain(db) {
  if (db <= -100) return 0;
  return Math.pow(10, db / 20);
}

export function gainToDb(gain) {
  if (gain <= 0) return -Infinity;
  return 20 * Math.log10(gain);
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function mapRange(value, inMin, inMax, outMin, outMax) {
  return outMin + ((value - inMin) / (inMax - inMin)) * (outMax - outMin);
}

export function faderPositionToDb(pos) {
  if (pos <= 0) return -Infinity;
  if (pos <= 0.12) return mapRange(pos, 0, 0.12, -90, -30);
  if (pos <= 0.32) return mapRange(pos, 0.12, 0.32, -30, -10);
  if (pos <= 0.76) return mapRange(pos, 0.32, 0.76, -10, 0);
  return mapRange(pos, 0.76, 1, 0, 10);
}

export function dbToFaderPosition(db) {
  if (db <= -90) return 0;
  if (db <= -30) return mapRange(db, -90, -30, 0, 0.12);
  if (db <= -10) return mapRange(db, -30, -10, 0.12, 0.32);
  if (db <= 0) return mapRange(db, -10, 0, 0.32, 0.76);
  return mapRange(db, 0, 10, 0.76, 1);
}

export function formatDb(db) {
  if (db <= -90) return '-inf';
  return db.toFixed(1);
}

export function hslToString(h, s, l) {
  return `hsl(${h}, ${s}%, ${l}%)`;
}

export const CHANNEL_COLORS = [
  '#00ff88', '#00ccff', '#ff6644', '#ffcc00',
  '#ff44ff', '#44ff44', '#ff8800', '#8888ff',
  '#ff4488', '#44ffcc', '#ccff44', '#ff44cc',
  '#4488ff', '#ffff44', '#44ccff', '#cc44ff'
];

export const LAYER_NAMES = [
  'Ch 1-8', 'Ch 9-16', 'Aux In', 'FX Ret',
  'Bus 1-8', 'Bus 9-16', 'Matrix', 'DCA'
];

export const BUS_NAMES = Array.from({ length: 16 }, (_, i) => `MixBus ${i + 1}`);
export const MATRIX_NAMES = Array.from({ length: 6 }, (_, i) => `Matrix ${i + 1}`);
export const DCA_NAMES = Array.from({ length: 8 }, (_, i) => `DCA ${i + 1}`);
