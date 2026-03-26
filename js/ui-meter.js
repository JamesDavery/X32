export class Meter {
  constructor(container, options = {}) {
    this.container = container;
    this.stereo = options.stereo || false;
    this.width = options.width || (this.stereo ? 20 : 10);
    this.height = options.height || 140;
    this.segments = options.segments || 24;
    this.peakHoldTime = 1500;
    this.levelL = -Infinity;
    this.levelR = -Infinity;
    this.peakL = -Infinity;
    this.peakR = -Infinity;
    this.peakTimerL = 0;
    this.peakTimerR = 0;
    this.canvas = null;
    this.ctx = null;
    this.render();
  }

  render() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'meter-canvas';
    this.canvas.width = this.width * 2;
    this.canvas.height = this.height * 2;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx = this.canvas.getContext('2d');
    this.container.appendChild(this.canvas);
  }

  setLevel(dbL, dbR) {
    this.levelL = dbL;
    this.levelR = dbR ?? dbL;
    const now = performance.now();
    if (this.levelL > this.peakL) {
      this.peakL = this.levelL;
      this.peakTimerL = now;
    } else if (now - this.peakTimerL > this.peakHoldTime) {
      this.peakL = this.levelL;
    }
    if (this.levelR > this.peakR) {
      this.peakR = this.levelR;
      this.peakTimerR = now;
    } else if (now - this.peakTimerR > this.peakHoldTime) {
      this.peakR = this.levelR;
    }
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.stereo) {
      this.drawBar(ctx, 1, 0, w / 2 - 2, h, this.levelL, this.peakL);
      this.drawBar(ctx, w / 2 + 1, 0, w / 2 - 2, h, this.levelR, this.peakR);
    } else {
      this.drawBar(ctx, 1, 0, w - 2, h, this.levelL, this.peakL);
    }
  }

  drawBar(ctx, x, y, barW, barH, db, peak) {
    const segH = barH / this.segments;
    const gap = 2;

    for (let i = 0; i < this.segments; i++) {
      const segBottom = barH - (i + 1) * segH;
      const segDb = -60 + (i / this.segments) * 72;
      const lit = db >= segDb;
      const isPeak = peak >= segDb && peak < segDb + (72 / this.segments);

      let color;
      if (i >= this.segments - 2) {
        color = lit || isPeak ? '#ff2222' : '#441111';
      } else if (i >= this.segments - 6) {
        color = lit || isPeak ? '#ffcc00' : '#443300';
      } else {
        color = lit || isPeak ? '#00cc44' : '#113311';
      }

      ctx.fillStyle = color;
      ctx.fillRect(x, segBottom + gap / 2, barW, segH - gap);
    }
  }
}
