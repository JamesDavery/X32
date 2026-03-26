import { mixerState } from './state.js';
import { audioEngine } from './audio-engine.js';
import { Fader } from './ui-fader.js';
import { Knob } from './ui-knob.js';
import { Meter } from './ui-meter.js';
import { ScribbleStrip } from './ui-scribble-strip.js';
import { TftScreen } from './ui-tft-screen.js';
import { RTA } from './rta.js';
import { LAYER_NAMES, formatDb, clamp } from './utils.js';

class MixerApp {
  constructor() {
    this.channelStrips = [];
    this.channelFaders = [];
    this.channelMeters = [];
    this.scribbleStrips = [];
    this.mainFader = null;
    this.mainMeter = null;
    this.tftScreen = null;
    this.rta = null;
    this.meterAnimationId = null;
    this.detailKnobs = {};
    this.currentLayer = 0;
    window.mixerApp = this;
  }

  async init() {
    this.buildUI();
    this.startMeters();

    mixerState.loadFromLocalStorage();

    setInterval(() => mixerState.saveToLocalStorage(), 5000);

    document.addEventListener('click', async () => {
      if (!audioEngine.initialized) {
        await audioEngine.init();
      }
    }, { once: true });
  }

  buildUI() {
    const app = document.getElementById('app');

    const header = document.createElement('div');
    header.className = 'mixer-header';
    header.innerHTML = `
      <div class="logo">BEHRINGER</div>
      <div class="model">X32 COMPACT</div>
      <div class="status">VIRTUAL - 48kHz / 24bit &bull; Click anywhere to enable audio</div>
    `;
    app.appendChild(header);

    const body = document.createElement('div');
    body.className = 'mixer-body';

    body.appendChild(this.buildLayerPanel());
    body.appendChild(this.buildChannelBank());
    body.appendChild(this.buildCenterPanel());
    body.appendChild(this.buildMainSection());

    app.appendChild(body);

    const footer = document.createElement('div');
    footer.className = 'mixer-footer';
    footer.innerHTML = `
      <span>Virtual X32 Compact Mixer &bull; 40-Input, 25-Bus</span>
      <span id="footer-ch-info">Ch 1 selected</span>
    `;
    app.appendChild(footer);

    this.updateLayerView();
    this.selectChannel(0);
  }

  buildLayerPanel() {
    const panel = document.createElement('div');
    panel.className = 'layer-panel';

    const title = document.createElement('div');
    title.style.cssText = 'font-size:8px;color:#666;text-align:center;margin-bottom:4px;letter-spacing:1px;';
    title.textContent = 'LAYERS';
    panel.appendChild(title);

    LAYER_NAMES.forEach((name, i) => {
      const btn = document.createElement('button');
      btn.className = 'layer-btn' + (i === 0 ? ' active' : '');
      btn.textContent = name;
      btn.dataset.layer = i;
      btn.addEventListener('click', () => this.setLayer(i));
      panel.appendChild(btn);
    });

    const div1 = document.createElement('div');
    div1.className = 'layer-divider';
    panel.appendChild(div1);

    const muteTitle = document.createElement('div');
    muteTitle.style.cssText = 'font-size:8px;color:#666;text-align:center;margin-bottom:4px;letter-spacing:1px;';
    muteTitle.textContent = 'MUTE GRP';
    panel.appendChild(muteTitle);

    for (let i = 0; i < 6; i++) {
      const btn = document.createElement('button');
      btn.className = 'utility-btn mute-group';
      btn.textContent = `MG ${i + 1}`;
      btn.addEventListener('click', () => {
        const mg = mixerState.state.muteGroups[i];
        mg.enabled = !mg.enabled;
        btn.classList.toggle('active', mg.enabled);
      });
      panel.appendChild(btn);
    }

    const div2 = document.createElement('div');
    div2.className = 'layer-divider';
    panel.appendChild(div2);

    const sofBtn = document.createElement('button');
    sofBtn.className = 'utility-btn sends-on-fader';
    sofBtn.textContent = 'SENDS ON\nFADER';
    sofBtn.addEventListener('click', () => {
      mixerState.state.sendsOnFader = !mixerState.state.sendsOnFader;
      sofBtn.classList.toggle('active', mixerState.state.sendsOnFader);
      this.updateLayerView();
    });
    panel.appendChild(sofBtn);

    const tbBtn = document.createElement('button');
    tbBtn.className = 'utility-btn talkback';
    tbBtn.textContent = 'TALK\nBACK';
    tbBtn.addEventListener('click', () => {
      mixerState.state.talkbackEnabled = !mixerState.state.talkbackEnabled;
      tbBtn.classList.toggle('active', mixerState.state.talkbackEnabled);
    });
    panel.appendChild(tbBtn);

    const tapBtn = document.createElement('button');
    tapBtn.className = 'utility-btn tap-tempo';
    tapBtn.textContent = 'TAP\nTEMPO';
    let lastTap = 0;
    tapBtn.addEventListener('click', () => {
      const now = performance.now();
      if (lastTap > 0) {
        const interval = now - lastTap;
        if (interval < 2000) {
          mixerState.state.tapTempo = Math.round(60000 / interval);
        }
      }
      lastTap = now;
    });
    panel.appendChild(tapBtn);

    return panel;
  }

  buildChannelBank() {
    const bank = document.createElement('div');
    bank.className = 'channel-bank';
    bank.id = 'channel-bank';

    for (let i = 0; i < 16; i++) {
      bank.appendChild(this.buildChannelStrip(i));
    }

    return bank;
  }

  buildChannelStrip(displayIndex) {
    const strip = document.createElement('div');
    strip.className = 'channel-strip';
    strip.dataset.displayIndex = displayIndex;

    const scribbleContainer = document.createElement('div');
    const ss = new ScribbleStrip(scribbleContainer, {
      name: mixerState.state.channels[displayIndex]?.name || `Ch ${displayIndex + 1}`,
      color: mixerState.state.channels[displayIndex]?.color || '#00ff88',
      number: displayIndex + 1,
      onChange: (data) => {
        const chIdx = this.getChannelIndex(displayIndex);
        if (chIdx < mixerState.state.channels.length) {
          mixerState.state.channels[chIdx].name = data.name;
          mixerState.state.channels[chIdx].color = data.color;
        }
      }
    });
    this.scribbleStrips[displayIndex] = ss;
    strip.appendChild(scribbleContainer);

    const btns = document.createElement('div');
    btns.className = 'ch-buttons';

    const soloBtn = document.createElement('button');
    soloBtn.className = 'ch-btn solo';
    soloBtn.textContent = 'SOLO';
    soloBtn.addEventListener('click', () => {
      const chIdx = this.getChannelIndex(displayIndex);
      const ch = mixerState.state.channels[chIdx];
      if (ch) {
        ch.solo = !ch.solo;
        soloBtn.classList.toggle('active', ch.solo);
      }
    });

    const muteBtn = document.createElement('button');
    muteBtn.className = 'ch-btn mute';
    muteBtn.textContent = 'MUTE';
    muteBtn.addEventListener('click', () => {
      const chIdx = this.getChannelIndex(displayIndex);
      const ch = mixerState.state.channels[chIdx];
      if (ch) {
        ch.mute = !ch.mute;
        muteBtn.classList.toggle('active', ch.mute);
        if (audioEngine.initialized) {
          audioEngine.updateChannelMute(chIdx, ch.mute);
        }
      }
    });

    const selBtn = document.createElement('button');
    selBtn.className = 'ch-btn select';
    selBtn.textContent = 'SEL';
    selBtn.addEventListener('click', () => {
      this.selectChannel(displayIndex);
    });

    btns.appendChild(soloBtn);
    btns.appendChild(muteBtn);
    btns.appendChild(selBtn);
    strip.appendChild(btns);

    const led = document.createElement('div');
    led.className = 'signal-led';
    strip.appendChild(led);

    const meterContainer = document.createElement('div');
    const meter = new Meter(meterContainer, { width: 8, height: 80, segments: 20 });
    this.channelMeters[displayIndex] = meter;
    strip.appendChild(meterContainer);

    const faderContainer = document.createElement('div');
    faderContainer.style.cssText = 'flex:1;display:flex;width:100%;min-height:0;';
    const fader = new Fader(faderContainer, {
      initialDb: mixerState.state.channels[displayIndex]?.faderDb ?? -Infinity,
      onChange: (db) => {
        const chIdx = this.getChannelIndex(displayIndex);
        const ch = mixerState.state.channels[chIdx];
        if (ch) {
          ch.faderDb = db;
          if (audioEngine.initialized) {
            audioEngine.updateChannelFader(chIdx, db);
          }
        }
      }
    });
    this.channelFaders[displayIndex] = fader;
    strip.appendChild(faderContainer);

    const srcBtns = document.createElement('div');
    srcBtns.className = 'source-btns';

    const fileBtn = document.createElement('button');
    fileBtn.className = 'source-btn';
    fileBtn.textContent = 'F';
    fileBtn.title = 'Load audio file';
    fileBtn.addEventListener('click', async () => {
      if (!audioEngine.initialized) await audioEngine.init();
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'audio/*';
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (file) {
          const chIdx = this.getChannelIndex(displayIndex);
          await audioEngine.loadAudioFile(chIdx, file);
          fileBtn.classList.add('active');
          micBtn.classList.remove('active');
          toneBtn.classList.remove('active');
        }
      });
      input.click();
    });

    const micBtn = document.createElement('button');
    micBtn.className = 'source-btn';
    micBtn.textContent = 'M';
    micBtn.title = 'Mic input';
    micBtn.addEventListener('click', async () => {
      if (!audioEngine.initialized) await audioEngine.init();
      const chIdx = this.getChannelIndex(displayIndex);
      const ok = await audioEngine.startMicInput(chIdx);
      if (ok) {
        micBtn.classList.add('active');
        fileBtn.classList.remove('active');
        toneBtn.classList.remove('active');
      }
    });

    const toneBtn = document.createElement('button');
    toneBtn.className = 'source-btn';
    toneBtn.textContent = 'T';
    toneBtn.title = 'Test tone (1kHz)';
    toneBtn.addEventListener('click', async () => {
      if (!audioEngine.initialized) await audioEngine.init();
      const chIdx = this.getChannelIndex(displayIndex);
      if (toneBtn.classList.contains('active')) {
        audioEngine.stopChannelSource(chIdx);
        toneBtn.classList.remove('active');
      } else {
        audioEngine.startTestTone(chIdx, 'sine', 1000);
        toneBtn.classList.add('active');
        fileBtn.classList.remove('active');
        micBtn.classList.remove('active');
      }
    });

    srcBtns.appendChild(fileBtn);
    srcBtns.appendChild(micBtn);
    srcBtns.appendChild(toneBtn);
    strip.appendChild(srcBtns);

    this.channelStrips[displayIndex] = {
      element: strip, soloBtn, muteBtn, selBtn, led, meter, fader
    };

    return strip;
  }

  buildCenterPanel() {
    const panel = document.createElement('div');
    panel.className = 'center-panel';

    this.detailContainer = document.createElement('div');
    this.detailContainer.className = 'channel-detail';
    panel.appendChild(this.detailContainer);

    const tftContainer = document.createElement('div');
    tftContainer.style.cssText = 'flex:1;display:flex;flex-direction:column;min-height:0;';
    this.tftScreen = new TftScreen(tftContainer);
    panel.appendChild(tftContainer);

    const rtaContainer = document.createElement('div');
    rtaContainer.className = 'rta-container';
    const rtaCanvas = document.createElement('canvas');
    rtaCanvas.width = 760;
    rtaCanvas.height = 240;
    rtaCanvas.style.cssText = 'width:100%;height:120px;display:block;';
    rtaContainer.appendChild(rtaCanvas);
    panel.appendChild(rtaContainer);
    this.rta = new RTA(rtaCanvas);

    return panel;
  }

  buildMainSection() {
    const section = document.createElement('div');
    section.className = 'main-section';

    const label = document.createElement('div');
    label.className = 'main-label';
    label.textContent = 'MAIN';
    section.appendChild(label);

    const meterWrap = document.createElement('div');
    meterWrap.className = 'main-meter-wrap';
    this.mainMeter = new Meter(meterWrap, { stereo: true, width: 24, height: 120, segments: 24 });
    section.appendChild(meterWrap);

    const faderWrap = document.createElement('div');
    faderWrap.className = 'main-fader-wrap';
    this.mainFader = new Fader(faderWrap, {
      initialDb: mixerState.state.main.faderDb,
      onChange: (db) => {
        mixerState.state.main.faderDb = db;
        if (audioEngine.initialized) {
          audioEngine.updateMainFader(db);
        }
      }
    });
    section.appendChild(faderWrap);

    const controls = document.createElement('div');
    controls.className = 'main-controls';
    new Knob(controls, {
      label: 'MONITOR', min: -90, max: 10, value: 0, size: 30,
      format: (v) => formatDb(v),
      onChange: (v) => { mixerState.state.monitorLevel = v; }
    });
    new Knob(controls, {
      label: 'PHONES', min: -90, max: 10, value: 0, size: 30,
      format: (v) => formatDb(v),
      onChange: (v) => { mixerState.state.phonesLevel = v; }
    });

    const mainMuteBtn = document.createElement('button');
    mainMuteBtn.className = 'ch-btn mute';
    mainMuteBtn.textContent = 'MUTE';
    mainMuteBtn.style.cssText = 'width:60px;margin-top:4px;';
    mainMuteBtn.addEventListener('click', () => {
      mixerState.state.main.mute = !mixerState.state.main.mute;
      mainMuteBtn.classList.toggle('active', mixerState.state.main.mute);
    });
    controls.appendChild(mainMuteBtn);

    section.appendChild(controls);
    return section;
  }

  buildChannelDetail() {
    const sel = mixerState.state.selectedChannel;
    const ch = mixerState.state.channels[sel];
    if (!ch) return;

    this.detailContainer.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'detail-header';
    header.innerHTML = `<span class="detail-ch-name" style="color:${ch.color}">${ch.name} (Ch ${sel + 1})</span>`;
    this.detailContainer.appendChild(header);

    const preampSection = document.createElement('div');
    preampSection.className = 'detail-section';
    preampSection.innerHTML = '<div class="detail-section-title">PREAMP</div>';
    const preampRow = document.createElement('div');
    preampRow.className = 'detail-row';

    new Knob(preampRow, {
      label: 'GAIN', min: 0, max: 72, value: ch.gainDb, step: 0.5, unit: 'dB', size: 34,
      color: '#ff8800',
      onChange: (v) => {
        ch.gainDb = v;
        if (audioEngine.initialized) audioEngine.updateChannelGain(sel, v);
      }
    });

    const p48Toggle = document.createElement('div');
    p48Toggle.className = 'detail-toggle' + (ch.phantomPower ? ' active' : '');
    p48Toggle.textContent = '+48V';
    p48Toggle.addEventListener('click', () => {
      ch.phantomPower = !ch.phantomPower;
      p48Toggle.classList.toggle('active', ch.phantomPower);
    });
    preampRow.appendChild(p48Toggle);

    const lcToggle = document.createElement('div');
    lcToggle.className = 'detail-toggle' + (ch.lowCutEnabled ? ' active' : '');
    lcToggle.textContent = 'LOW CUT';
    lcToggle.addEventListener('click', () => {
      ch.lowCutEnabled = !ch.lowCutEnabled;
      lcToggle.classList.toggle('active', ch.lowCutEnabled);
      if (audioEngine.initialized) audioEngine.updateChannelLowCut(sel, ch.lowCutEnabled, ch.lowCutFreq);
    });
    preampRow.appendChild(lcToggle);

    new Knob(preampRow, {
      label: 'LC FREQ', min: 20, max: 400, value: ch.lowCutFreq, step: 5, unit: 'Hz', size: 34,
      color: '#ffcc00',
      onChange: (v) => {
        ch.lowCutFreq = v;
        if (audioEngine.initialized) audioEngine.updateChannelLowCut(sel, ch.lowCutEnabled, v);
      }
    });

    preampSection.appendChild(preampRow);
    this.detailContainer.appendChild(preampSection);

    const eqSection = document.createElement('div');
    eqSection.className = 'detail-section';
    const eqTitle = document.createElement('div');
    eqTitle.className = 'detail-section-title';
    eqTitle.style.cursor = 'pointer';
    eqTitle.textContent = `EQ ${ch.eq.enabled ? 'ON' : 'OFF'}`;
    eqTitle.addEventListener('click', () => {
      ch.eq.enabled = !ch.eq.enabled;
      eqTitle.textContent = `EQ ${ch.eq.enabled ? 'ON' : 'OFF'}`;
    });
    eqSection.appendChild(eqTitle);

    const eqNames = ['Lo Shelf', 'Lo-Mid', 'Hi-Mid', 'Hi Shelf'];
    ch.eq.bands.forEach((band, bi) => {
      const row = document.createElement('div');
      row.className = 'detail-row';
      const lbl = document.createElement('span');
      lbl.style.cssText = 'font-size:8px;color:#666;width:100%;';
      lbl.textContent = eqNames[bi];
      row.appendChild(lbl);

      new Knob(row, {
        label: 'FREQ', min: 20, max: 20000, value: band.freq, step: 10, unit: 'Hz', size: 30,
        color: '#00ccff',
        onChange: (v) => {
          band.freq = v;
          if (audioEngine.initialized) audioEngine.updateChannelEq(sel, bi, { freq: v });
        }
      });
      new Knob(row, {
        label: 'GAIN', min: -15, max: 15, value: band.gain, step: 0.5, unit: 'dB', size: 30,
        color: band.gain >= 0 ? '#00ff88' : '#ff4444',
        onChange: (v) => {
          band.gain = v;
          if (audioEngine.initialized) audioEngine.updateChannelEq(sel, bi, { gain: v });
        }
      });
      new Knob(row, {
        label: 'Q', min: 0.1, max: 10, value: band.q, step: 0.1, size: 30,
        color: '#8888ff',
        onChange: (v) => {
          band.q = v;
          if (audioEngine.initialized) audioEngine.updateChannelEq(sel, bi, { q: v });
        }
      });
      eqSection.appendChild(row);
    });
    this.detailContainer.appendChild(eqSection);

    const gateSection = document.createElement('div');
    gateSection.className = 'detail-section';
    const gateTitle = document.createElement('div');
    gateTitle.className = 'detail-section-title';
    gateTitle.style.cursor = 'pointer';
    gateTitle.textContent = `GATE ${ch.gate.enabled ? 'ON' : 'OFF'}`;
    gateTitle.addEventListener('click', () => {
      ch.gate.enabled = !ch.gate.enabled;
      gateTitle.textContent = `GATE ${ch.gate.enabled ? 'ON' : 'OFF'}`;
    });
    gateSection.appendChild(gateTitle);
    const gateRow = document.createElement('div');
    gateRow.className = 'detail-row';
    new Knob(gateRow, { label: 'THR', min: -80, max: 0, value: ch.gate.threshold, unit: 'dB', size: 28, color: '#ff4444', onChange: (v) => { ch.gate.threshold = v; } });
    new Knob(gateRow, { label: 'RANGE', min: -80, max: 0, value: ch.gate.range, unit: 'dB', size: 28, color: '#ff8800', onChange: (v) => { ch.gate.range = v; } });
    new Knob(gateRow, { label: 'ATK', min: 0.1, max: 120, value: ch.gate.attack, step: 0.1, unit: 'ms', size: 28, onChange: (v) => { ch.gate.attack = v; } });
    new Knob(gateRow, { label: 'HOLD', min: 0, max: 500, value: ch.gate.hold, unit: 'ms', size: 28, onChange: (v) => { ch.gate.hold = v; } });
    new Knob(gateRow, { label: 'REL', min: 5, max: 500, value: ch.gate.release, unit: 'ms', size: 28, onChange: (v) => { ch.gate.release = v; } });
    gateSection.appendChild(gateRow);
    this.detailContainer.appendChild(gateSection);

    const compSection = document.createElement('div');
    compSection.className = 'detail-section';
    const compTitle = document.createElement('div');
    compTitle.className = 'detail-section-title';
    compTitle.style.cursor = 'pointer';
    compTitle.textContent = `COMPRESSOR ${ch.compressor.enabled ? 'ON' : 'OFF'}`;
    compTitle.addEventListener('click', () => {
      ch.compressor.enabled = !ch.compressor.enabled;
      compTitle.textContent = `COMPRESSOR ${ch.compressor.enabled ? 'ON' : 'OFF'}`;
      if (audioEngine.initialized) audioEngine.updateChannelCompressor(sel, ch.compressor);
    });
    compSection.appendChild(compTitle);
    const compRow = document.createElement('div');
    compRow.className = 'detail-row';
    new Knob(compRow, { label: 'THR', min: -60, max: 0, value: ch.compressor.threshold, unit: 'dB', size: 28, color: '#ff4444', onChange: (v) => { ch.compressor.threshold = v; if (audioEngine.initialized) audioEngine.updateChannelCompressor(sel, { threshold: v }); } });
    new Knob(compRow, { label: 'RATIO', min: 1, max: 20, value: ch.compressor.ratio, step: 0.5, size: 28, color: '#ffcc00', format: (v) => v + ':1', onChange: (v) => { ch.compressor.ratio = v; if (audioEngine.initialized) audioEngine.updateChannelCompressor(sel, { ratio: v }); } });
    new Knob(compRow, { label: 'ATK', min: 0.1, max: 200, value: ch.compressor.attack, step: 0.1, unit: 'ms', size: 28, onChange: (v) => { ch.compressor.attack = v; if (audioEngine.initialized) audioEngine.updateChannelCompressor(sel, { attack: v }); } });
    new Knob(compRow, { label: 'REL', min: 5, max: 2000, value: ch.compressor.release, unit: 'ms', size: 28, onChange: (v) => { ch.compressor.release = v; if (audioEngine.initialized) audioEngine.updateChannelCompressor(sel, { release: v }); } });
    new Knob(compRow, { label: 'GAIN', min: 0, max: 24, value: ch.compressor.gain, unit: 'dB', size: 28, color: '#00ff88', onChange: (v) => { ch.compressor.gain = v; } });
    compSection.appendChild(compRow);
    this.detailContainer.appendChild(compSection);

    const panSection = document.createElement('div');
    panSection.className = 'detail-section';
    panSection.innerHTML = '<div class="detail-section-title">PAN / OUTPUT</div>';
    const panRow = document.createElement('div');
    panRow.className = 'detail-row';
    new Knob(panRow, {
      label: 'PAN', min: -100, max: 100, value: Math.round(ch.pan * 100), size: 34,
      color: '#ff44ff',
      format: (v) => v === 0 ? 'C' : v < 0 ? 'L' + Math.abs(v) : 'R' + v,
      onChange: (v) => {
        ch.pan = v / 100;
        if (audioEngine.initialized) audioEngine.updateChannelPan(sel, ch.pan);
      }
    });
    panSection.appendChild(panRow);
    this.detailContainer.appendChild(panSection);

    const sendsSection = document.createElement('div');
    sendsSection.className = 'detail-section';
    sendsSection.innerHTML = '<div class="detail-section-title">BUS SENDS</div>';
    const sendsGrid = document.createElement('div');
    sendsGrid.className = 'sends-grid';
    for (let b = 0; b < 16; b++) {
      const wrapper = document.createElement('div');
      wrapper.className = 'send-knob-wrapper';
      new Knob(wrapper, {
        label: `B${b + 1}`, min: -90, max: 10, value: ch.sends[b].level === -Infinity ? -90 : ch.sends[b].level,
        size: 24, color: '#4488ff',
        format: (v) => v <= -89 ? '-inf' : v.toFixed(0),
        onChange: (v) => {
          ch.sends[b].level = v <= -89 ? -Infinity : v;
          if (audioEngine.initialized) audioEngine.updateChannelSend(sel, b, ch.sends[b].level);
        }
      });
      sendsGrid.appendChild(wrapper);
    }
    sendsSection.appendChild(sendsGrid);
    this.detailContainer.appendChild(sendsSection);
  }

  setLayer(layerIndex) {
    this.currentLayer = layerIndex;
    mixerState.state.currentLayer = layerIndex;
    document.querySelectorAll('.layer-btn').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.layer) === layerIndex);
    });
    this.updateLayerView();
  }

  getChannelIndex(displayIndex) {
    switch (this.currentLayer) {
      case 0: return displayIndex;
      case 1: return displayIndex + 8;
      case 2: return Math.min(displayIndex, 5);
      case 3: return Math.min(displayIndex, 7);
      case 4: return displayIndex;
      case 5: return displayIndex + 8;
      case 6: return Math.min(displayIndex, 5);
      case 7: return Math.min(displayIndex, 7);
      default: return displayIndex;
    }
  }

  getChannelsForLayer() {
    const layer = this.currentLayer;
    switch (layer) {
      case 0: return mixerState.state.channels.slice(0, 8);
      case 1: return mixerState.state.channels.slice(8, 16);
      case 2: return mixerState.state.auxInputs.slice(0, 6).concat([null, null]);
      case 3: return mixerState.state.fxReturns.slice(0, 8);
      case 4: return mixerState.state.buses.slice(0, 8);
      case 5: return mixerState.state.buses.slice(8, 16);
      case 6: return mixerState.state.matrices.slice(0, 6).concat([null, null]);
      case 7: return mixerState.state.dcaGroups;
      default: return mixerState.state.channels.slice(0, 8);
    }
  }

  updateLayerView() {
    const channels = this.getChannelsForLayer();
    const strips = document.querySelectorAll('.channel-strip');

    strips.forEach((strip, i) => {
      const ch = channels[i];
      if (!ch) {
        strip.style.opacity = '0.3';
        strip.style.pointerEvents = 'none';
        return;
      }
      strip.style.opacity = '1';
      strip.style.pointerEvents = 'auto';

      if (this.scribbleStrips[i]) {
        this.scribbleStrips[i].setName(ch.name);
        this.scribbleStrips[i].setColor(ch.color || '#00ff88');
      }

      if (this.channelFaders[i]) {
        this.channelFaders[i].setDb(ch.faderDb ?? -Infinity);
      }

      const csObj = this.channelStrips[i];
      if (csObj) {
        csObj.soloBtn.classList.toggle('active', !!ch.solo);
        csObj.muteBtn.classList.toggle('active', !!ch.mute);
      }
    });
  }

  selectChannel(displayIndex) {
    const prevSel = mixerState.state.selectedChannel;
    const chIdx = this.getChannelIndex(displayIndex);
    mixerState.state.selectedChannel = chIdx;

    document.querySelectorAll('.channel-strip').forEach((strip, i) => {
      strip.classList.toggle('selected', i === displayIndex);
      if (this.channelStrips[i]) {
        this.channelStrips[i].selBtn.classList.toggle('active', i === displayIndex);
      }
    });

    this.buildChannelDetail();
    if (this.tftScreen) this.tftScreen.update();

    const footerInfo = document.getElementById('footer-ch-info');
    const ch = mixerState.state.channels[chIdx];
    if (footerInfo && ch) {
      footerInfo.textContent = `${ch.name} selected | ${formatDb(ch.faderDb)} dB`;
    }
  }

  startMeters() {
    const update = () => {
      if (audioEngine.initialized) {
        for (let i = 0; i < 16; i++) {
          const chIdx = this.getChannelIndex(i);
          const level = audioEngine.getChannelLevel(chIdx);
          if (this.channelMeters[i]) {
            this.channelMeters[i].setLevel(level);
            this.channelMeters[i].draw();
          }
          const csObj = this.channelStrips[i];
          if (csObj) {
            csObj.led.classList.toggle('active', level > -60);
            csObj.led.classList.toggle('clip', level > -3);
          }
        }

        const mainLevel = audioEngine.getMainLevel();
        if (this.mainMeter) {
          this.mainMeter.setLevel(mainLevel.left, mainLevel.right);
          this.mainMeter.draw();
        }
      }
      this.meterAnimationId = requestAnimationFrame(update);
    };
    update();
    this.rta?.start();
  }

  refreshAll() {
    this.updateLayerView();
    const sel = mixerState.state.selectedChannel;
    this.selectChannel(sel < 8 ? sel : 0);
    if (this.mainFader) this.mainFader.setDb(mixerState.state.main.faderDb);
    if (audioEngine.initialized) audioEngine.applyMainState();
  }
}

const app = new MixerApp();
app.init();
