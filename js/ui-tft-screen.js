import { mixerState } from './state.js';
import { FX_TYPES, getFxParams } from './effects.js';
import { formatDb } from './utils.js';

const PAGES = ['home', 'meters', 'routing', 'setup', 'library', 'effects', 'monitor', 'scenes', 'assign'];

export class TftScreen {
  constructor(container) {
    this.container = container;
    this.currentPage = 'home';
    this.element = null;
    this.screenContent = null;
    this.render();
  }

  render() {
    this.element = document.createElement('div');
    this.element.className = 'tft-screen';

    const screenFrame = document.createElement('div');
    screenFrame.className = 'tft-frame';

    this.screenContent = document.createElement('div');
    this.screenContent.className = 'tft-content';

    const encodersLeft = document.createElement('div');
    encodersLeft.className = 'tft-encoders tft-encoders-left';
    for (let i = 0; i < 3; i++) {
      const enc = document.createElement('div');
      enc.className = 'tft-encoder';
      encodersLeft.appendChild(enc);
    }

    const encodersRight = document.createElement('div');
    encodersRight.className = 'tft-encoders tft-encoders-right';
    for (let i = 0; i < 3; i++) {
      const enc = document.createElement('div');
      enc.className = 'tft-encoder';
      encodersRight.appendChild(enc);
    }

    screenFrame.appendChild(encodersLeft);
    screenFrame.appendChild(this.screenContent);
    screenFrame.appendChild(encodersRight);

    const tabBar = document.createElement('div');
    tabBar.className = 'tft-tabs';
    for (const page of PAGES) {
      const tab = document.createElement('button');
      tab.className = 'tft-tab' + (page === this.currentPage ? ' active' : '');
      tab.textContent = page.charAt(0).toUpperCase() + page.slice(1);
      tab.addEventListener('click', () => this.setPage(page));
      tabBar.appendChild(tab);
    }

    this.element.appendChild(screenFrame);
    this.element.appendChild(tabBar);
    this.container.appendChild(this.element);

    this.renderPage();
  }

  setPage(page) {
    this.currentPage = page;
    mixerState.set('currentTftPage', page);
    const tabs = this.element.querySelectorAll('.tft-tab');
    tabs.forEach(t => t.classList.toggle('active', t.textContent.toLowerCase() === page));
    this.renderPage();
  }

  renderPage() {
    this.screenContent.innerHTML = '';
    switch (this.currentPage) {
      case 'home': this.renderHomePage(); break;
      case 'meters': this.renderMetersPage(); break;
      case 'routing': this.renderRoutingPage(); break;
      case 'setup': this.renderSetupPage(); break;
      case 'effects': this.renderEffectsPage(); break;
      case 'monitor': this.renderMonitorPage(); break;
      case 'scenes': this.renderScenesPage(); break;
      case 'assign': this.renderAssignPage(); break;
      case 'library': this.renderLibraryPage(); break;
    }
  }

  renderHomePage() {
    const sel = mixerState.state.selectedChannel;
    const ch = mixerState.state.channels[sel];
    if (!ch) return;

    const html = `
      <div class="tft-page tft-home">
        <div class="tft-header">HOME - ${ch.name} (Ch ${sel + 1})</div>
        <div class="tft-home-grid">
          <div class="tft-section">
            <div class="tft-section-title">PREAMP</div>
            <div class="tft-param">Gain: ${ch.gainDb.toFixed(1)} dB</div>
            <div class="tft-param">48V: ${ch.phantomPower ? 'ON' : 'OFF'}</div>
            <div class="tft-param">Low Cut: ${ch.lowCutEnabled ? ch.lowCutFreq + ' Hz' : 'OFF'}</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">EQ ${ch.eq.enabled ? 'ON' : 'OFF'}</div>
            ${ch.eq.bands.map((b, i) => `
              <div class="tft-param">${b.type === 'lowshelf' ? 'LoShelf' : b.type === 'highshelf' ? 'HiShelf' : 'Mid ' + i}: ${b.freq}Hz ${b.gain >= 0 ? '+' : ''}${b.gain.toFixed(1)}dB</div>
            `).join('')}
          </div>
          <div class="tft-section">
            <div class="tft-section-title">GATE ${ch.gate.enabled ? 'ON' : 'OFF'}</div>
            <div class="tft-param">Thr: ${ch.gate.threshold} dB</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">COMP ${ch.compressor.enabled ? 'ON' : 'OFF'}</div>
            <div class="tft-param">Thr: ${ch.compressor.threshold} dB</div>
            <div class="tft-param">Ratio: ${ch.compressor.ratio}:1</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">FADER</div>
            <div class="tft-param">Level: ${formatDb(ch.faderDb)} dB</div>
            <div class="tft-param">Pan: ${ch.pan === 0 ? 'C' : ch.pan < 0 ? 'L' + Math.abs(Math.round(ch.pan * 100)) : 'R' + Math.round(ch.pan * 100)}</div>
            <div class="tft-param">Mute: ${ch.mute ? 'ON' : 'OFF'}</div>
          </div>
        </div>
      </div>`;
    this.screenContent.innerHTML = html;
  }

  renderMetersPage() {
    const html = `
      <div class="tft-page tft-meters">
        <div class="tft-header">METERS</div>
        <canvas id="tft-meters-canvas" width="760" height="360"></canvas>
      </div>`;
    this.screenContent.innerHTML = html;
  }

  renderRoutingPage() {
    const html = `
      <div class="tft-page tft-routing">
        <div class="tft-header">ROUTING</div>
        <div class="tft-routing-grid">
          <div class="tft-section">
            <div class="tft-section-title">INPUT PATCHING</div>
            ${Array.from({ length: 16 }, (_, i) =>
              `<div class="tft-param">Ch ${i + 1}: Local In ${i + 1}</div>`
            ).join('')}
          </div>
          <div class="tft-section">
            <div class="tft-section-title">OUTPUT PATCHING</div>
            ${Array.from({ length: 8 }, (_, i) =>
              `<div class="tft-param">XLR Out ${i + 1}: Mix Bus ${i + 1}</div>`
            ).join('')}
          </div>
          <div class="tft-section">
            <div class="tft-section-title">AES50-A</div>
            <div class="tft-param tft-dim">Not connected</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">AES50-B</div>
            <div class="tft-param tft-dim">Not connected</div>
          </div>
        </div>
      </div>`;
    this.screenContent.innerHTML = html;
  }

  renderSetupPage() {
    const html = `
      <div class="tft-page tft-setup">
        <div class="tft-header">SETUP</div>
        <div class="tft-setup-grid">
          <div class="tft-section">
            <div class="tft-section-title">GLOBAL</div>
            <div class="tft-param">Sample Rate: 48.0 kHz</div>
            <div class="tft-param">Clock Source: Internal</div>
            <div class="tft-param">Firmware: 4.06 (virtual)</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">NETWORK</div>
            <div class="tft-param">IP: 192.168.0.1 (virtual)</div>
            <div class="tft-param">AES50-A: --</div>
            <div class="tft-param">AES50-B: --</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">USB</div>
            <div class="tft-param">X-USB: Connected (virtual)</div>
            <div class="tft-param">32x32 channels</div>
          </div>
        </div>
      </div>`;
    this.screenContent.innerHTML = html;
  }

  renderEffectsPage() {
    const slots = mixerState.state.fxSlots;
    const html = `
      <div class="tft-page tft-effects">
        <div class="tft-header">EFFECTS RACK</div>
        <div class="tft-fx-grid">
          ${slots.map((slot, i) => `
            <div class="tft-fx-slot ${slot.enabled ? 'active' : ''}" data-slot="${i}">
              <div class="tft-fx-slot-header">
                <span class="tft-fx-slot-num">FX${i + 1}</span>
                <span class="tft-fx-slot-type">${i < 4 ? 'SIDE-CHAIN' : 'INSERT'}</span>
              </div>
              <select class="tft-fx-select" data-slot="${i}">
                ${FX_TYPES.map(fx => `<option value="${fx.id}" ${slot.type === fx.id ? 'selected' : ''}>${fx.name}</option>`).join('')}
              </select>
              <div class="tft-fx-params" data-slot="${i}">
                ${getFxParams(slot.type).map(p => `
                  <div class="tft-fx-param">
                    <span>${p.label}</span>
                    <span>${p.value}${p.unit || ''}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
    this.screenContent.innerHTML = html;

    this.screenContent.querySelectorAll('.tft-fx-select').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const slot = parseInt(e.target.dataset.slot);
        const type = e.target.value;
        mixerState.set(`fxSlots.${slot}.type`, type);
        this.renderPage();
      });
    });
  }

  renderMonitorPage() {
    const html = `
      <div class="tft-page tft-monitor">
        <div class="tft-header">MONITOR / CONTROL ROOM</div>
        <div class="tft-setup-grid">
          <div class="tft-section">
            <div class="tft-section-title">MONITOR SOURCE</div>
            <div class="tft-param tft-active">Main L/R</div>
            <div class="tft-param">Solo Bus</div>
            <div class="tft-param">Bus 1-2</div>
            <div class="tft-param">Bus 3-4</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">SOLO MODE</div>
            <div class="tft-param ${mixerState.state.soloMode === 'pfl' ? 'tft-active' : ''}">PFL (Pre-Fader Listen)</div>
            <div class="tft-param ${mixerState.state.soloMode === 'afl' ? 'tft-active' : ''}">AFL (After-Fader Listen)</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">TALKBACK</div>
            <div class="tft-param">Dest: Bus 1-16</div>
            <div class="tft-param">${mixerState.state.talkbackEnabled ? 'ACTIVE' : 'Inactive'}</div>
          </div>
        </div>
      </div>`;
    this.screenContent.innerHTML = html;
  }

  renderScenesPage() {
    const html = `
      <div class="tft-page tft-scenes">
        <div class="tft-header">SCENES / CUES</div>
        <div class="tft-scenes-grid">
          <div class="tft-section tft-scene-list">
            <div class="tft-section-title">SCENES</div>
            <div class="tft-scene-scroll">
              ${Array.from({ length: 20 }, (_, i) => {
                const scene = mixerState.scenes[i];
                return `<div class="tft-scene-item ${scene ? 'stored' : ''}" data-scene="${i}">
                  <span class="tft-scene-num">${(i + 1).toString().padStart(3, '0')}</span>
                  <span class="tft-scene-name">${scene ? 'Scene ' + (i + 1) : '-- empty --'}</span>
                </div>`;
              }).join('')}
            </div>
            <div class="tft-scene-buttons">
              <button class="tft-btn" id="scene-store">STORE</button>
              <button class="tft-btn" id="scene-recall">RECALL</button>
            </div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">CUE LIST</div>
            <div class="tft-cue-info">
              <div class="tft-param">Current Cue: ${mixerState.currentCue + 1} / ${mixerState.cueList.length}</div>
              <div class="tft-param">Cues: ${mixerState.cueList.length}</div>
            </div>
            <button class="tft-btn tft-btn-go" id="cue-go">GO</button>
            <button class="tft-btn" id="cue-add">ADD CUE</button>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">FILE</div>
            <button class="tft-btn" id="scene-export">EXPORT</button>
            <button class="tft-btn" id="scene-import">IMPORT</button>
          </div>
        </div>
      </div>`;
    this.screenContent.innerHTML = html;
    this.bindSceneEvents();
  }

  bindSceneEvents() {
    const storeBtn = this.screenContent.querySelector('#scene-store');
    const recallBtn = this.screenContent.querySelector('#scene-recall');
    const goBtn = this.screenContent.querySelector('#cue-go');
    const addCueBtn = this.screenContent.querySelector('#cue-add');
    const exportBtn = this.screenContent.querySelector('#scene-export');
    const importBtn = this.screenContent.querySelector('#scene-import');

    let selectedScene = 0;
    this.screenContent.querySelectorAll('.tft-scene-item').forEach(item => {
      item.addEventListener('click', () => {
        this.screenContent.querySelectorAll('.tft-scene-item').forEach(el => el.classList.remove('selected'));
        item.classList.add('selected');
        selectedScene = parseInt(item.dataset.scene);
      });
    });

    if (storeBtn) storeBtn.addEventListener('click', () => {
      mixerState.storeScene(selectedScene);
      this.renderPage();
    });

    if (recallBtn) recallBtn.addEventListener('click', () => {
      mixerState.recallScene(selectedScene);
      this.renderPage();
      if (window.mixerApp) window.mixerApp.refreshAll();
    });

    if (goBtn) goBtn.addEventListener('click', () => {
      mixerState.goNextCue();
      this.renderPage();
      if (window.mixerApp) window.mixerApp.refreshAll();
    });

    if (addCueBtn) addCueBtn.addEventListener('click', () => {
      mixerState.addCue(selectedScene);
      this.renderPage();
    });

    if (exportBtn) exportBtn.addEventListener('click', () => {
      const data = mixerState.exportState();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'x32-scene.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    if (importBtn) importBtn.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (file) {
          const text = await file.text();
          mixerState.importState(text);
          this.renderPage();
          if (window.mixerApp) window.mixerApp.refreshAll();
        }
      });
      input.click();
    });
  }

  renderAssignPage() {
    const html = `
      <div class="tft-page tft-assign">
        <div class="tft-header">ASSIGN</div>
        <div class="tft-assign-grid">
          <div class="tft-section">
            <div class="tft-section-title">CUSTOM CONTROLS (Set A)</div>
            ${Array.from({ length: 8 }, (_, i) =>
              `<div class="tft-param">Button ${i + 1}: Unassigned</div>`
            ).join('')}
          </div>
          <div class="tft-section">
            <div class="tft-section-title">CUSTOM ENCODERS</div>
            ${Array.from({ length: 4 }, (_, i) =>
              `<div class="tft-param">Encoder ${i + 1}: Unassigned</div>`
            ).join('')}
          </div>
        </div>
      </div>`;
    this.screenContent.innerHTML = html;
  }

  renderLibraryPage() {
    const html = `
      <div class="tft-page tft-library">
        <div class="tft-header">LIBRARY</div>
        <div class="tft-setup-grid">
          <div class="tft-section">
            <div class="tft-section-title">CHANNEL PRESETS</div>
            <div class="tft-param">Vocal (Lead)</div>
            <div class="tft-param">Vocal (Backup)</div>
            <div class="tft-param">Kick Drum</div>
            <div class="tft-param">Snare</div>
            <div class="tft-param">Acoustic Guitar</div>
            <div class="tft-param">Electric Guitar</div>
            <div class="tft-param">Bass DI</div>
            <div class="tft-param">Piano</div>
          </div>
          <div class="tft-section">
            <div class="tft-section-title">EFFECT PRESETS</div>
            <div class="tft-param">Vocal Reverb</div>
            <div class="tft-param">Drum Room</div>
            <div class="tft-param">Slap Delay</div>
            <div class="tft-param">Long Delay</div>
          </div>
        </div>
      </div>`;
    this.screenContent.innerHTML = html;
  }

  update() {
    if (this.currentPage === 'home') this.renderHomePage();
  }
}
