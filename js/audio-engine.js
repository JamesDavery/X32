import { dbToGain, clamp } from './utils.js';
import { mixerState } from './state.js';

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.channels = [];
    this.buses = [];
    this.mainBus = null;
    this.fxSlots = [];
    this.analysers = { channels: [], main: null };
    this.sources = new Map();
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    this.ctx = new AudioContext({ sampleRate: 48000 });
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    this.mainGain = this.ctx.createGain();
    this.mainAnalyserL = this.ctx.createAnalyser();
    this.mainAnalyserR = this.ctx.createAnalyser();
    this.mainAnalyserL.fftSize = 2048;
    this.mainAnalyserR.fftSize = 2048;

    const mainSplitter = this.ctx.createChannelSplitter(2);
    this.mainGain.connect(mainSplitter);
    mainSplitter.connect(this.mainAnalyserL, 0);
    mainSplitter.connect(this.mainAnalyserR, 1);
    this.mainGain.connect(this.ctx.destination);
    this.mainBus = { gain: this.mainGain, splitter: mainSplitter };

    for (let i = 0; i < 16; i++) {
      const busGain = this.ctx.createGain();
      busGain.gain.value = 0;
      const busAnalyser = this.ctx.createAnalyser();
      busAnalyser.fftSize = 1024;
      busGain.connect(busAnalyser);
      this.buses.push({ gain: busGain, analyser: busAnalyser });
    }

    for (let i = 0; i < 32; i++) {
      this.channels.push(this.createChannelStrip(i));
    }

    this.initFxSlots();
    this.initialized = true;
    this.applyMainState();
  }

  createChannelStrip(index) {
    const inputGain = this.ctx.createGain();
    const lowCut = this.ctx.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = 80;
    lowCut.Q.value = 0.707;

    const eqBands = [];
    const eqTypes = ['lowshelf', 'peaking', 'peaking', 'highshelf'];
    const eqFreqs = [100, 500, 2000, 8000];
    for (let i = 0; i < 4; i++) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = eqTypes[i];
      filter.frequency.value = eqFreqs[i];
      filter.gain.value = 0;
      filter.Q.value = i === 0 || i === 3 ? 1 : 1.4;
      eqBands.push(filter);
    }

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.1;
    compressor.knee.value = 6;

    const faderGain = this.ctx.createGain();
    faderGain.gain.value = index === 0 ? 1 : 0;

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = 0;

    const muteGain = this.ctx.createGain();
    muteGain.gain.value = 1;

    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.8;

    inputGain.connect(lowCut);
    lowCut.connect(eqBands[0]);
    for (let i = 0; i < eqBands.length - 1; i++) {
      eqBands[i].connect(eqBands[i + 1]);
    }
    eqBands[eqBands.length - 1].connect(compressor);
    compressor.connect(faderGain);
    faderGain.connect(panner);
    panner.connect(muteGain);
    muteGain.connect(analyser);
    muteGain.connect(this.mainGain);

    const sendGains = [];
    for (let b = 0; b < 16; b++) {
      const sg = this.ctx.createGain();
      sg.gain.value = 0;
      faderGain.connect(sg);
      sg.connect(this.buses[b].gain);
      sendGains.push(sg);
    }

    return {
      inputGain, lowCut, eqBands, compressor,
      faderGain, panner, muteGain, analyser, sendGains,
      index
    };
  }

  initFxSlots() {
    for (let i = 0; i < 8; i++) {
      this.fxSlots.push({ type: 'none', nodes: [], input: null, output: null });
    }

    for (let i = 0; i < 4; i++) {
      this.createFxSideChain(i);
    }
  }

  createFxSideChain(slotIndex) {
    const slot = this.fxSlots[slotIndex];
    slot.input = this.ctx.createGain();
    slot.output = this.ctx.createGain();
    slot.output.connect(this.mainGain);
    slot.input.connect(slot.output);
  }

  setFxType(slotIndex, type) {
    const slot = this.fxSlots[slotIndex];
    for (const node of slot.nodes) {
      try { node.disconnect(); } catch {}
    }
    slot.nodes = [];

    if (!slot.input) return;
    slot.input.disconnect();

    switch (type) {
      case 'hall-reverb':
      case 'plate-reverb':
      case 'room-reverb':
        this.createReverbFx(slot, type);
        break;
      case 'stereo-delay':
        this.createDelayFx(slot);
        break;
      case 'chorus':
        this.createChorusFx(slot);
        break;
      default:
        slot.input.connect(slot.output);
        break;
    }
    slot.type = type;
  }

  createReverbFx(slot, type) {
    const convolver = this.ctx.createConvolver();
    const durations = { 'hall-reverb': 2.5, 'plate-reverb': 1.5, 'room-reverb': 0.8 };
    const dur = durations[type] || 2;
    convolver.buffer = this.generateImpulseResponse(dur, dur * 0.7);

    const wet = this.ctx.createGain();
    wet.gain.value = 0.5;
    const dry = this.ctx.createGain();
    dry.gain.value = 0.5;

    slot.input.connect(convolver);
    convolver.connect(wet);
    wet.connect(slot.output);
    slot.input.connect(dry);
    dry.connect(slot.output);

    slot.nodes = [convolver, wet, dry];
    slot.wet = wet;
    slot.dry = dry;
  }

  createDelayFx(slot) {
    const delayL = this.ctx.createDelay(2);
    const delayR = this.ctx.createDelay(2);
    delayL.delayTime.value = 0.375;
    delayR.delayTime.value = 0.5;

    const feedbackL = this.ctx.createGain();
    feedbackL.gain.value = 0.3;
    const feedbackR = this.ctx.createGain();
    feedbackR.gain.value = 0.3;

    const wet = this.ctx.createGain();
    wet.gain.value = 0.4;
    const dry = this.ctx.createGain();
    dry.gain.value = 0.6;

    const merger = this.ctx.createChannelMerger(2);

    slot.input.connect(delayL);
    slot.input.connect(delayR);
    delayL.connect(feedbackL);
    feedbackL.connect(delayL);
    delayR.connect(feedbackR);
    feedbackR.connect(delayR);
    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(wet);
    wet.connect(slot.output);
    slot.input.connect(dry);
    dry.connect(slot.output);

    slot.nodes = [delayL, delayR, feedbackL, feedbackR, wet, dry, merger];
    slot.wet = wet;
    slot.dry = dry;
  }

  createChorusFx(slot) {
    const delay = this.ctx.createDelay(0.1);
    delay.delayTime.value = 0.02;

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1.5;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.005;
    lfo.connect(lfoGain);
    lfoGain.connect(delay.delayTime);
    lfo.start();

    const wet = this.ctx.createGain();
    wet.gain.value = 0.5;
    const dry = this.ctx.createGain();
    dry.gain.value = 0.5;

    slot.input.connect(delay);
    delay.connect(wet);
    wet.connect(slot.output);
    slot.input.connect(dry);
    dry.connect(slot.output);

    slot.nodes = [delay, lfo, lfoGain, wet, dry];
    slot.wet = wet;
    slot.dry = dry;
  }

  generateImpulseResponse(duration, decay) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * duration;
    const buffer = this.ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  async loadAudioFile(channelIndex, file) {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.setChannelSource(channelIndex, audioBuffer);
  }

  setChannelSource(channelIndex, audioBuffer) {
    this.stopChannelSource(channelIndex);
    const source = this.ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.loop = true;
    source.connect(this.channels[channelIndex].inputGain);
    source.start();
    this.sources.set(channelIndex, { source, buffer: audioBuffer });
  }

  stopChannelSource(channelIndex) {
    const existing = this.sources.get(channelIndex);
    if (existing) {
      try { existing.source.stop(); } catch {}
      try { existing.source.disconnect(); } catch {}
      this.sources.delete(channelIndex);
    }
  }

  async startMicInput(channelIndex) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = this.ctx.createMediaStreamSource(stream);
      this.stopChannelSource(channelIndex);
      source.connect(this.channels[channelIndex].inputGain);
      this.sources.set(channelIndex, { source, stream, isMic: true });
      return true;
    } catch {
      return false;
    }
  }

  startTestTone(channelIndex, type = 'sine', freq = 1000) {
    this.stopChannelSource(channelIndex);
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const toneGain = this.ctx.createGain();
    toneGain.gain.value = 0.3;
    osc.connect(toneGain);
    toneGain.connect(this.channels[channelIndex].inputGain);
    osc.start();
    this.sources.set(channelIndex, { source: osc, gain: toneGain, isTone: true });
  }

  updateChannelGain(index, db) {
    if (!this.channels[index]) return;
    this.channels[index].inputGain.gain.setTargetAtTime(
      dbToGain(db), this.ctx.currentTime, 0.01
    );
  }

  updateChannelFader(index, db) {
    if (!this.channels[index]) return;
    this.channels[index].faderGain.gain.setTargetAtTime(
      dbToGain(db), this.ctx.currentTime, 0.01
    );
  }

  updateChannelPan(index, pan) {
    if (!this.channels[index]) return;
    this.channels[index].panner.pan.setTargetAtTime(
      clamp(pan, -1, 1), this.ctx.currentTime, 0.01
    );
  }

  updateChannelMute(index, muted) {
    if (!this.channels[index]) return;
    this.channels[index].muteGain.gain.setTargetAtTime(
      muted ? 0 : 1, this.ctx.currentTime, 0.005
    );
  }

  updateChannelEq(index, bandIndex, params) {
    const ch = this.channels[index];
    if (!ch) return;
    const filter = ch.eqBands[bandIndex];
    if (params.freq !== undefined) filter.frequency.value = params.freq;
    if (params.gain !== undefined) filter.gain.value = params.gain;
    if (params.q !== undefined) filter.Q.value = params.q;
    if (params.type !== undefined) filter.type = params.type;
  }

  updateChannelLowCut(index, enabled, freq) {
    const ch = this.channels[index];
    if (!ch) return;
    ch.lowCut.frequency.value = enabled ? freq : 10;
    ch.lowCut.Q.value = 0.707;
  }

  updateChannelCompressor(index, params) {
    const ch = this.channels[index];
    if (!ch) return;
    if (params.threshold !== undefined) ch.compressor.threshold.value = params.threshold;
    if (params.ratio !== undefined) ch.compressor.ratio.value = params.ratio;
    if (params.attack !== undefined) ch.compressor.attack.value = params.attack / 1000;
    if (params.release !== undefined) ch.compressor.release.value = params.release / 1000;
  }

  updateChannelSend(chIndex, busIndex, db) {
    const ch = this.channels[chIndex];
    if (!ch || !ch.sendGains[busIndex]) return;
    ch.sendGains[busIndex].gain.setTargetAtTime(
      dbToGain(db), this.ctx.currentTime, 0.01
    );
  }

  updateMainFader(db) {
    this.mainGain.gain.setTargetAtTime(
      dbToGain(db), this.ctx.currentTime, 0.01
    );
  }

  updateBusFader(busIndex, db) {
    if (!this.buses[busIndex]) return;
    this.buses[busIndex].gain.gain.setTargetAtTime(
      dbToGain(db), this.ctx.currentTime, 0.01
    );
  }

  getChannelLevel(index) {
    const ch = this.channels[index];
    if (!ch) return -Infinity;
    const data = new Float32Array(ch.analyser.fftSize);
    ch.analyser.getFloatTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
    }
    return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
  }

  getMainLevel() {
    const dataL = new Float32Array(this.mainAnalyserL.fftSize);
    const dataR = new Float32Array(this.mainAnalyserR.fftSize);
    this.mainAnalyserL.getFloatTimeDomainData(dataL);
    this.mainAnalyserR.getFloatTimeDomainData(dataR);
    let peakL = 0, peakR = 0;
    for (let i = 0; i < dataL.length; i++) {
      const absL = Math.abs(dataL[i]);
      const absR = Math.abs(dataR[i]);
      if (absL > peakL) peakL = absL;
      if (absR > peakR) peakR = absR;
    }
    return {
      left: peakL > 0 ? 20 * Math.log10(peakL) : -Infinity,
      right: peakR > 0 ? 20 * Math.log10(peakR) : -Infinity
    };
  }

  getRtaData() {
    if (!this.mainAnalyserL) return null;
    const analyser = this.mainAnalyserL;
    analyser.fftSize = 8192;
    const data = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(data);
    return data;
  }

  applyMainState() {
    const state = mixerState.state;
    this.updateMainFader(state.main.faderDb);
    for (let i = 0; i < Math.min(32, state.channels.length); i++) {
      const ch = state.channels[i];
      this.updateChannelFader(i, ch.faderDb);
      this.updateChannelGain(i, ch.gainDb);
      this.updateChannelPan(i, ch.pan);
      this.updateChannelMute(i, ch.mute);
      this.updateChannelLowCut(i, ch.lowCutEnabled, ch.lowCutFreq);
      for (let b = 0; b < 4; b++) {
        this.updateChannelEq(i, b, ch.eq.bands[b]);
      }
    }
  }
}

export const audioEngine = new AudioEngine();
