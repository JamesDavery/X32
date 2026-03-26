import { clamp, faderPositionToDb, dbToFaderPosition, formatDb } from './utils.js';

export class Fader {
  constructor(container, options = {}) {
    this.container = container;
    this.value = options.initialDb ?? -Infinity;
    this.onChange = options.onChange || (() => {});
    this.dragging = false;
    this.element = null;
    this.thumb = null;
    this.trackHeight = 160;
    this.render();
    this.bindEvents();
    this.updatePosition();
  }

  render() {
    this.element = document.createElement('div');
    this.element.className = 'fader';

    const track = document.createElement('div');
    track.className = 'fader-track';

    const scaleMarks = document.createElement('div');
    scaleMarks.className = 'fader-scale';
    const marks = [
      { db: 10, label: '+10' }, { db: 5, label: '+5' }, { db: 0, label: '0' },
      { db: -5, label: '-5' }, { db: -10, label: '-10' }, { db: -20, label: '-20' },
      { db: -30, label: '-30' }, { db: -50, label: '-50' }
    ];
    for (const mark of marks) {
      const m = document.createElement('div');
      m.className = 'fader-mark';
      m.style.bottom = `${dbToFaderPosition(mark.db) * 100}%`;
      const line = document.createElement('span');
      line.className = 'fader-mark-line';
      const lbl = document.createElement('span');
      lbl.className = 'fader-mark-label';
      lbl.textContent = mark.label;
      m.appendChild(line);
      m.appendChild(lbl);
      scaleMarks.appendChild(m);
    }

    this.thumb = document.createElement('div');
    this.thumb.className = 'fader-thumb';

    const cap = document.createElement('div');
    cap.className = 'fader-cap';
    this.thumb.appendChild(cap);

    this.valueDisplay = document.createElement('div');
    this.valueDisplay.className = 'fader-value';
    this.valueDisplay.textContent = formatDb(this.value);

    track.appendChild(scaleMarks);
    track.appendChild(this.thumb);
    this.element.appendChild(track);
    this.element.appendChild(this.valueDisplay);
    this.container.appendChild(this.element);

    this.track = track;
  }

  bindEvents() {
    const onPointerDown = (e) => {
      e.preventDefault();
      this.dragging = true;
      this.thumb.classList.add('active');
      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = (e) => {
      if (!this.dragging) return;
      const rect = this.track.getBoundingClientRect();
      const y = clamp(e.clientY, rect.top, rect.bottom);
      const ratio = 1 - (y - rect.top) / rect.height;
      const pos = clamp(ratio, 0, 1);
      this.value = faderPositionToDb(pos);
      this.updatePosition();
      this.onChange(this.value);
    };

    const onPointerUp = () => {
      this.dragging = false;
      this.thumb.classList.remove('active');
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
    };

    this.thumb.addEventListener('pointerdown', onPointerDown);

    this.track.addEventListener('pointerdown', (e) => {
      if (e.target === this.thumb || this.thumb.contains(e.target)) return;
      const rect = this.track.getBoundingClientRect();
      const ratio = 1 - (e.clientY - rect.top) / rect.height;
      const pos = clamp(ratio, 0, 1);
      this.value = faderPositionToDb(pos);
      this.updatePosition();
      this.onChange(this.value);
      onPointerDown(e);
    });

    this.track.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.5 : 0.5;
      this.value = clamp(this.value + delta, -90, 10);
      if (this.value <= -89.5) this.value = -Infinity;
      this.updatePosition();
      this.onChange(this.value);
    }, { passive: false });

    this.thumb.addEventListener('dblclick', () => {
      this.value = 0;
      this.updatePosition();
      this.onChange(this.value);
    });
  }

  updatePosition() {
    const pos = dbToFaderPosition(this.value);
    this.thumb.style.bottom = `${pos * 100}%`;
    this.valueDisplay.textContent = formatDb(this.value);
  }

  setDb(db) {
    this.value = db;
    this.updatePosition();
  }
}
