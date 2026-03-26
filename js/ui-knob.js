import { clamp, mapRange } from './utils.js';

export class Knob {
  constructor(container, options = {}) {
    this.container = container;
    this.min = options.min ?? 0;
    this.max = options.max ?? 100;
    this.value = options.value ?? this.min;
    this.step = options.step ?? 1;
    this.label = options.label ?? '';
    this.unit = options.unit ?? '';
    this.format = options.format || ((v) => v.toFixed(this.step < 1 ? 1 : 0));
    this.onChange = options.onChange || (() => {});
    this.color = options.color || '#00ccff';
    this.size = options.size || 40;
    this.dragging = false;
    this.startY = 0;
    this.startValue = 0;
    this.element = null;
    this.render();
    this.bindEvents();
    this.updateVisual();
  }

  render() {
    this.element = document.createElement('div');
    this.element.className = 'knob-container';
    this.element.style.width = `${this.size + 16}px`;

    if (this.label) {
      const lbl = document.createElement('div');
      lbl.className = 'knob-label';
      lbl.textContent = this.label;
      this.element.appendChild(lbl);
    }

    this.knobBody = document.createElement('div');
    this.knobBody.className = 'knob-body';
    this.knobBody.style.width = `${this.size}px`;
    this.knobBody.style.height = `${this.size}px`;

    this.indicator = document.createElement('div');
    this.indicator.className = 'knob-indicator';
    this.knobBody.appendChild(this.indicator);

    this.ledRing = document.createElement('canvas');
    this.ledRing.className = 'knob-led-ring';
    this.ledRing.width = this.size + 12;
    this.ledRing.height = this.size + 12;
    this.ledRing.style.width = `${this.size + 12}px`;
    this.ledRing.style.height = `${this.size + 12}px`;

    const knobWrap = document.createElement('div');
    knobWrap.className = 'knob-wrap';
    knobWrap.appendChild(this.ledRing);
    knobWrap.appendChild(this.knobBody);
    this.element.appendChild(knobWrap);

    this.valueDisplay = document.createElement('div');
    this.valueDisplay.className = 'knob-value';
    this.element.appendChild(this.valueDisplay);

    this.container.appendChild(this.element);
  }

  bindEvents() {
    const onPointerDown = (e) => {
      e.preventDefault();
      this.dragging = true;
      this.startY = e.clientY;
      this.startValue = this.value;
      this.knobBody.classList.add('active');
      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = (e) => {
      if (!this.dragging) return;
      const dy = this.startY - e.clientY;
      const range = this.max - this.min;
      const sensitivity = e.shiftKey ? 600 : 200;
      const delta = (dy / sensitivity) * range;
      let newVal = this.startValue + delta;
      newVal = Math.round(newVal / this.step) * this.step;
      newVal = clamp(newVal, this.min, this.max);
      if (newVal !== this.value) {
        this.value = newVal;
        this.updateVisual();
        this.onChange(this.value);
      }
    };

    const onPointerUp = () => {
      this.dragging = false;
      this.knobBody.classList.remove('active');
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
    };

    this.knobBody.addEventListener('pointerdown', onPointerDown);

    this.knobBody.addEventListener('wheel', (e) => {
      e.preventDefault();
      const dir = e.deltaY > 0 ? -1 : 1;
      let newVal = this.value + dir * this.step;
      newVal = clamp(newVal, this.min, this.max);
      if (newVal !== this.value) {
        this.value = newVal;
        this.updateVisual();
        this.onChange(this.value);
      }
    }, { passive: false });

    this.knobBody.addEventListener('dblclick', () => {
      const defaultVal = (this.min + this.max) / 2;
      this.value = defaultVal;
      this.updateVisual();
      this.onChange(this.value);
    });
  }

  updateVisual() {
    const normalized = (this.value - this.min) / (this.max - this.min);
    const angle = mapRange(normalized, 0, 1, -135, 135);
    this.knobBody.style.transform = `rotate(${angle}deg)`;
    this.valueDisplay.textContent = this.format(this.value) + (this.unit ? ` ${this.unit}` : '');
    this.drawLedRing(normalized);
  }

  drawLedRing(normalized) {
    const ctx = this.ledRing.getContext('2d');
    const w = this.ledRing.width;
    const h = this.ledRing.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = (Math.min(w, h) / 2) - 2;

    ctx.clearRect(0, 0, w, h);

    const startAngle = (225 * Math.PI) / 180;
    const endAngle = (-45 * Math.PI) / 180;
    const totalArc = (2 * Math.PI) - (endAngle - startAngle + 2 * Math.PI) % (2 * Math.PI);

    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, startAngle - totalArc, true);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (normalized > 0.01) {
      const activeEnd = startAngle - totalArc * normalized;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAngle, activeEnd, true);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  setValue(val) {
    this.value = clamp(val, this.min, this.max);
    this.updateVisual();
  }
}
