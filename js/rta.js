import { audioEngine } from './audio-engine.js';

export class RTA {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bands = 100;
    this.running = false;
    this.animationId = null;
  }

  start() {
    this.running = true;
    this.draw();
  }

  stop() {
    this.running = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  draw() {
    if (!this.running) return;
    const data = audioEngine.getRtaData();
    if (!data) {
      this.animationId = requestAnimationFrame(() => this.draw());
      return;
    }

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, w, h);

    const sampleRate = audioEngine.ctx?.sampleRate || 48000;
    const binCount = data.length;
    const freqPerBin = sampleRate / (binCount * 2);
    const minFreq = 20;
    const maxFreq = 20000;
    const minDb = -90;
    const maxDb = 0;

    ctx.strokeStyle = '#1a3a1a';
    ctx.lineWidth = 0.5;
    const gridFreqs = [50, 100, 200, 500, 1000, 2000, 5000, 10000];
    for (const f of gridFreqs) {
      const x = (Math.log10(f / minFreq) / Math.log10(maxFreq / minFreq)) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.fillStyle = '#336633';
      ctx.font = '9px monospace';
      ctx.fillText(f >= 1000 ? (f / 1000) + 'k' : f + '', x + 2, h - 4);
    }

    const gridDbs = [-80, -60, -40, -20, 0];
    for (const db of gridDbs) {
      const y = ((maxDb - db) / (maxDb - minDb)) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.fillStyle = '#336633';
      ctx.fillText(db + 'dB', 2, y - 2);
    }

    const barWidth = w / this.bands;
    for (let i = 0; i < this.bands; i++) {
      const fLow = minFreq * Math.pow(maxFreq / minFreq, i / this.bands);
      const fHigh = minFreq * Math.pow(maxFreq / minFreq, (i + 1) / this.bands);
      const binLow = Math.max(0, Math.floor(fLow / freqPerBin));
      const binHigh = Math.min(binCount - 1, Math.ceil(fHigh / freqPerBin));

      let sum = -Infinity;
      for (let b = binLow; b <= binHigh; b++) {
        if (data[b] > sum) sum = data[b];
      }

      const dbVal = Math.max(minDb, Math.min(maxDb, sum));
      const barH = ((dbVal - minDb) / (maxDb - minDb)) * h;
      const x = i * barWidth;

      const gradient = ctx.createLinearGradient(0, h, 0, h - barH);
      gradient.addColorStop(0, '#00aa44');
      gradient.addColorStop(0.6, '#88cc00');
      gradient.addColorStop(0.85, '#ffcc00');
      gradient.addColorStop(1, '#ff4422');

      ctx.fillStyle = gradient;
      ctx.fillRect(x + 1, h - barH, barWidth - 2, barH);
    }

    this.animationId = requestAnimationFrame(() => this.draw());
  }
}
