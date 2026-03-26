import { audioEngine } from './audio-engine.js';
import { mixerState } from './state.js';

export const FX_TYPES = [
  { id: 'none', name: '-- None --', category: 'none' },
  { id: 'hall-reverb', name: 'Hall Reverb', category: 'reverb' },
  { id: 'plate-reverb', name: 'Plate Reverb', category: 'reverb' },
  { id: 'room-reverb', name: 'Room Reverb', category: 'reverb' },
  { id: 'chamber-reverb', name: 'Chamber Reverb', category: 'reverb' },
  { id: 'vintage-reverb', name: 'Vintage Reverb', category: 'reverb' },
  { id: 'gated-reverb', name: 'Gated Reverb', category: 'reverb' },
  { id: 'ambience', name: 'Ambience', category: 'reverb' },
  { id: 'stereo-delay', name: 'Stereo Delay', category: 'delay' },
  { id: 'triple-delay', name: 'Triple Delay', category: 'delay' },
  { id: 'rhythm-delay', name: 'Rhythm Delay', category: 'delay' },
  { id: 'chorus', name: 'Stereo Chorus', category: 'chorus' },
  { id: 'dimension-chorus', name: 'Dimension Chorus', category: 'chorus' },
  { id: 'flanger', name: 'Stereo Flanger', category: 'modulation' },
  { id: 'phaser', name: 'Stereo Phaser', category: 'modulation' },
  { id: 'rotary-speaker', name: 'Rotary Speaker', category: 'modulation' },
  { id: 'tremolo-panner', name: 'Tremolo/Panner', category: 'modulation' },
  { id: 'exciter', name: 'Exciter', category: 'compressor' },
  { id: 'combinator', name: 'Combinator', category: 'compressor' },
  { id: 'fair-comp', name: 'Fair Compressor', category: 'compressor' },
  { id: 'leisure-comp', name: 'Leisure Compressor', category: 'compressor' },
  { id: 'ultimo-comp', name: 'Ultimo Compressor', category: 'compressor' },
  { id: 'stereo-imager', name: 'Stereo Imager', category: 'enhancer' },
  { id: 'deesser', name: 'De-Esser', category: 'special' },
  { id: 'guitar-amp', name: 'Guitar Amp', category: 'special' },
  { id: 'tube-stage', name: 'Tube Stage', category: 'special' },
  { id: 'pitch-shifter', name: 'Pitch Shifter', category: 'special' },
  { id: 'suboctaver', name: 'Suboctaver', category: 'special' },
  { id: 'wave-designer', name: 'Wave Designer', category: 'special' },
  { id: 'precision-limiter', name: 'Precision Limiter', category: 'special' },
  { id: 'geq-stereo', name: 'Graphic EQ (Stereo)', category: 'eq' },
  { id: 'xtec-eq1', name: 'Xtec EQ1', category: 'eq' },
  { id: 'xtec-eq5', name: 'Xtec EQ5', category: 'eq' },
  { id: 'delay-chamber', name: 'Delay + Chamber', category: 'combo' },
  { id: 'chorus-chamber', name: 'Chorus + Chamber', category: 'combo' },
  { id: 'flanger-chamber', name: 'Flanger + Chamber', category: 'combo' },
  { id: 'delay-chorus', name: 'Delay + Chorus', category: 'combo' },
  { id: 'delay-flanger', name: 'Delay + Flanger', category: 'combo' }
];

export function getFxParams(type) {
  switch (type) {
    case 'hall-reverb':
    case 'plate-reverb':
    case 'room-reverb':
    case 'chamber-reverb':
    case 'vintage-reverb':
    case 'ambience':
      return [
        { id: 'mix', label: 'Mix', min: 0, max: 100, value: 50, unit: '%' },
        { id: 'predelay', label: 'Pre Delay', min: 0, max: 200, value: 20, unit: 'ms' },
        { id: 'decay', label: 'Decay', min: 0.1, max: 10, value: 2.5, step: 0.1, unit: 's' },
        { id: 'size', label: 'Size', min: 1, max: 100, value: 60, unit: '%' },
        { id: 'damping', label: 'Damping', min: 0, max: 100, value: 50, unit: '%' },
        { id: 'locut', label: 'Lo Cut', min: 20, max: 500, value: 100, unit: 'Hz' },
        { id: 'hicut', label: 'Hi Cut', min: 1000, max: 20000, value: 8000, unit: 'Hz' }
      ];
    case 'gated-reverb':
      return [
        { id: 'mix', label: 'Mix', min: 0, max: 100, value: 50, unit: '%' },
        { id: 'gate', label: 'Gate Time', min: 50, max: 500, value: 200, unit: 'ms' },
        { id: 'decay', label: 'Decay', min: 0.1, max: 5, value: 1, step: 0.1, unit: 's' },
        { id: 'attack', label: 'Attack', min: 0, max: 100, value: 10, unit: 'ms' },
        { id: 'density', label: 'Density', min: 0, max: 100, value: 70, unit: '%' }
      ];
    case 'stereo-delay':
    case 'triple-delay':
    case 'rhythm-delay':
      return [
        { id: 'mix', label: 'Mix', min: 0, max: 100, value: 40, unit: '%' },
        { id: 'timeL', label: 'Time L', min: 1, max: 2000, value: 375, unit: 'ms' },
        { id: 'timeR', label: 'Time R', min: 1, max: 2000, value: 500, unit: 'ms' },
        { id: 'feedback', label: 'Feedback', min: 0, max: 95, value: 30, unit: '%' },
        { id: 'locut', label: 'Lo Cut', min: 20, max: 500, value: 100, unit: 'Hz' },
        { id: 'hicut', label: 'Hi Cut', min: 1000, max: 20000, value: 8000, unit: 'Hz' },
        { id: 'factor', label: 'Factor', min: 1, max: 4, value: 1, step: 1 }
      ];
    case 'chorus':
    case 'dimension-chorus':
      return [
        { id: 'mix', label: 'Mix', min: 0, max: 100, value: 50, unit: '%' },
        { id: 'delay', label: 'Delay', min: 0.5, max: 50, value: 7, step: 0.5, unit: 'ms' },
        { id: 'depth', label: 'Depth', min: 0, max: 100, value: 50, unit: '%' },
        { id: 'rate', label: 'Rate', min: 0.05, max: 5, value: 1.5, step: 0.05, unit: 'Hz' },
        { id: 'spread', label: 'Spread', min: 0, max: 180, value: 90, unit: 'deg' }
      ];
    case 'flanger':
      return [
        { id: 'mix', label: 'Mix', min: 0, max: 100, value: 50, unit: '%' },
        { id: 'delay', label: 'Delay', min: 0.1, max: 10, value: 3, step: 0.1, unit: 'ms' },
        { id: 'depth', label: 'Depth', min: 0, max: 100, value: 60, unit: '%' },
        { id: 'rate', label: 'Rate', min: 0.05, max: 5, value: 0.5, step: 0.05, unit: 'Hz' },
        { id: 'feedback', label: 'Feedback', min: -95, max: 95, value: 50, unit: '%' }
      ];
    default:
      return [
        { id: 'mix', label: 'Mix', min: 0, max: 100, value: 50, unit: '%' }
      ];
  }
}

export function applyFxSlot(slotIndex, type) {
  mixerState.set(`fxSlots.${slotIndex}.type`, type);
  if (audioEngine.initialized) {
    audioEngine.setFxType(slotIndex, type);
  }
}
