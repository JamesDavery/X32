import { CHANNEL_COLORS } from './utils.js';

function createChannelState(index) {
  return {
    name: `Ch ${index + 1}`,
    color: CHANNEL_COLORS[index % CHANNEL_COLORS.length],
    faderDb: index === 0 ? 0 : -Infinity,
    pan: 0,
    mute: false,
    solo: false,
    selected: index === 0,
    phantomPower: false,
    gainDb: 0,
    lowCutEnabled: false,
    lowCutFreq: 80,
    eq: {
      enabled: true,
      bands: [
        { type: 'lowshelf', freq: 100, gain: 0, q: 1 },
        { type: 'peaking', freq: 500, gain: 0, q: 1.4 },
        { type: 'peaking', freq: 2000, gain: 0, q: 1.4 },
        { type: 'highshelf', freq: 8000, gain: 0, q: 1 }
      ]
    },
    gate: {
      enabled: false,
      threshold: -80,
      range: -80,
      attack: 0.5,
      hold: 50,
      release: 50
    },
    compressor: {
      enabled: false,
      threshold: -20,
      ratio: 4,
      attack: 10,
      release: 100,
      gain: 0
    },
    sends: Array.from({ length: 16 }, () => ({ level: -Infinity, pre: false })),
    source: null,
    sceneSafe: false
  };
}

function createBusState(index, prefix = 'Bus') {
  return {
    name: `${prefix} ${index + 1}`,
    color: '#4488ff',
    faderDb: 0,
    pan: 0,
    mute: false,
    solo: false,
    eq: {
      enabled: true,
      bands: [
        { type: 'lowshelf', freq: 100, gain: 0, q: 1 },
        { type: 'peaking', freq: 300, gain: 0, q: 1.4 },
        { type: 'peaking', freq: 1000, gain: 0, q: 1.4 },
        { type: 'peaking', freq: 3000, gain: 0, q: 1.4 },
        { type: 'peaking', freq: 6000, gain: 0, q: 1.4 },
        { type: 'highshelf', freq: 10000, gain: 0, q: 1 }
      ]
    },
    compressor: {
      enabled: false,
      threshold: -20,
      ratio: 4,
      attack: 10,
      release: 100,
      gain: 0
    }
  };
}

function createFxSlotState(index) {
  return {
    type: index < 2 ? 'hall-reverb' : index < 3 ? 'stereo-delay' : 'none',
    enabled: false,
    params: {},
    mix: 50
  };
}

function createDcaState(index) {
  return {
    name: `DCA ${index + 1}`,
    faderDb: 0,
    mute: false,
    members: []
  };
}

export function createDefaultState() {
  return {
    channels: Array.from({ length: 32 }, (_, i) => createChannelState(i)),
    auxInputs: Array.from({ length: 6 }, (_, i) => {
      const ch = createChannelState(i);
      ch.name = `Aux ${i + 1}`;
      return ch;
    }),
    fxReturns: Array.from({ length: 8 }, (_, i) => {
      const ch = createChannelState(i);
      ch.name = `FX Ret ${i + 1}`;
      ch.color = '#ff44ff';
      return ch;
    }),
    buses: Array.from({ length: 16 }, (_, i) => createBusState(i, 'Bus')),
    matrices: Array.from({ length: 6 }, (_, i) => createBusState(i, 'Mtx')),
    main: {
      faderDb: 0,
      mute: false,
      solo: false,
      eq: {
        enabled: true,
        bands: [
          { type: 'lowshelf', freq: 100, gain: 0, q: 1 },
          { type: 'peaking', freq: 300, gain: 0, q: 1.4 },
          { type: 'peaking', freq: 1000, gain: 0, q: 1.4 },
          { type: 'peaking', freq: 3000, gain: 0, q: 1.4 },
          { type: 'peaking', freq: 6000, gain: 0, q: 1.4 },
          { type: 'highshelf', freq: 10000, gain: 0, q: 1 }
        ]
      }
    },
    fxSlots: Array.from({ length: 8 }, (_, i) => createFxSlotState(i)),
    dcaGroups: Array.from({ length: 8 }, (_, i) => createDcaState(i)),
    muteGroups: Array.from({ length: 6 }, () => ({ enabled: false, members: [] })),
    selectedChannel: 0,
    currentLayer: 0,
    sendsOnFader: false,
    sendsOnFaderBus: 0,
    soloMode: 'pfl',
    monitorLevel: 0,
    phonesLevel: 0,
    talkbackEnabled: false,
    tapTempo: 120,
    currentTftPage: 'home'
  };
}

class MixerState {
  constructor() {
    this.state = createDefaultState();
    this.listeners = new Map();
    this.scenes = Array.from({ length: 100 }, () => null);
    this.snippets = Array.from({ length: 100 }, () => null);
    this.cueList = [];
    this.currentCue = -1;
  }

  get(path) {
    const parts = path.split('.');
    let obj = this.state;
    for (const part of parts) {
      if (obj == null) return undefined;
      if (/^\d+$/.test(part)) {
        obj = obj[parseInt(part)];
      } else {
        obj = obj[part];
      }
    }
    return obj;
  }

  set(path, value) {
    const parts = path.split('.');
    let obj = this.state;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = /^\d+$/.test(parts[i]) ? parseInt(parts[i]) : parts[i];
      obj = obj[part];
    }
    const lastPart = /^\d+$/.test(parts[parts.length - 1])
      ? parseInt(parts[parts.length - 1])
      : parts[parts.length - 1];
    obj[lastPart] = value;
    this.notify(path, value);
  }

  on(path, callback) {
    if (!this.listeners.has(path)) {
      this.listeners.set(path, []);
    }
    this.listeners.get(path).push(callback);
  }

  off(path, callback) {
    const cbs = this.listeners.get(path);
    if (cbs) {
      const idx = cbs.indexOf(callback);
      if (idx !== -1) cbs.splice(idx, 1);
    }
  }

  notify(path, value) {
    for (const [pattern, callbacks] of this.listeners) {
      if (path === pattern || path.startsWith(pattern + '.') || pattern.startsWith(path + '.')) {
        for (const cb of callbacks) {
          cb(value, path);
        }
      }
    }
    const wildcardCbs = this.listeners.get('*');
    if (wildcardCbs) {
      for (const cb of wildcardCbs) {
        cb(value, path);
      }
    }
  }

  storeScene(index) {
    this.scenes[index] = JSON.parse(JSON.stringify(this.state));
  }

  recallScene(index) {
    const scene = this.scenes[index];
    if (!scene) return false;
    const saved = JSON.parse(JSON.stringify(scene));
    for (let i = 0; i < this.state.channels.length; i++) {
      if (this.state.channels[i].sceneSafe) {
        saved.channels[i] = JSON.parse(JSON.stringify(this.state.channels[i]));
      }
    }
    this.state = saved;
    this.notify('*', this.state);
    return true;
  }

  storeSnippet(index, scope) {
    this.snippets[index] = { scope, data: JSON.parse(JSON.stringify(this.state)) };
  }

  addCue(sceneIndex, snippetIndex = -1) {
    this.cueList.push({ sceneIndex, snippetIndex });
  }

  goNextCue() {
    this.currentCue++;
    if (this.currentCue >= this.cueList.length) {
      this.currentCue = this.cueList.length - 1;
      return false;
    }
    const cue = this.cueList[this.currentCue];
    if (cue.sceneIndex >= 0) this.recallScene(cue.sceneIndex);
    return true;
  }

  exportState() {
    return JSON.stringify({
      state: this.state,
      scenes: this.scenes,
      snippets: this.snippets,
      cueList: this.cueList
    });
  }

  importState(json) {
    try {
      const data = JSON.parse(json);
      if (data.state) this.state = data.state;
      if (data.scenes) this.scenes = data.scenes;
      if (data.snippets) this.snippets = data.snippets;
      if (data.cueList) this.cueList = data.cueList;
      this.notify('*', this.state);
      return true;
    } catch {
      return false;
    }
  }

  saveToLocalStorage() {
    try {
      localStorage.setItem('x32-mixer-state', this.exportState());
    } catch { /* quota exceeded */ }
  }

  loadFromLocalStorage() {
    try {
      const data = localStorage.getItem('x32-mixer-state');
      if (data) return this.importState(data);
    } catch { /* no access */ }
    return false;
  }
}

export const mixerState = new MixerState();
