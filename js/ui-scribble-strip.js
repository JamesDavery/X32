export class ScribbleStrip {
  constructor(container, options = {}) {
    this.container = container;
    this.name = options.name || 'Ch 1';
    this.color = options.color || '#00ff88';
    this.number = options.number ?? 1;
    this.onChange = options.onChange || (() => {});
    this.element = null;
    this.render();
  }

  render() {
    this.element = document.createElement('div');
    this.element.className = 'scribble-strip';
    this.element.style.borderColor = this.color;
    this.element.style.color = this.color;

    this.numberEl = document.createElement('span');
    this.numberEl.className = 'scribble-number';
    this.numberEl.textContent = this.number;

    this.nameEl = document.createElement('span');
    this.nameEl.className = 'scribble-name';
    this.nameEl.textContent = this.name;

    this.element.appendChild(this.numberEl);
    this.element.appendChild(this.nameEl);
    this.container.appendChild(this.element);

    this.element.addEventListener('dblclick', () => this.startEdit());
    this.element.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.cycleColor();
    });
  }

  startEdit() {
    const input = document.createElement('input');
    input.className = 'scribble-input';
    input.value = this.name;
    input.maxLength = 12;
    input.style.color = this.color;
    this.nameEl.replaceWith(input);
    input.focus();
    input.select();

    const finish = () => {
      this.name = input.value || this.name;
      const span = document.createElement('span');
      span.className = 'scribble-name';
      span.textContent = this.name;
      input.replaceWith(span);
      this.nameEl = span;
      this.onChange({ name: this.name, color: this.color });
    };

    input.addEventListener('blur', finish);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
      if (e.key === 'Escape') {
        input.value = this.name;
        input.blur();
      }
    });
  }

  cycleColor() {
    const colors = [
      '#ff4444', '#ff8800', '#ffcc00', '#44ff44',
      '#00ff88', '#00ccff', '#4488ff', '#ff44ff',
      '#cc44ff', '#ffffff'
    ];
    const idx = colors.indexOf(this.color);
    this.color = colors[(idx + 1) % colors.length];
    this.element.style.borderColor = this.color;
    this.element.style.color = this.color;
    this.onChange({ name: this.name, color: this.color });
  }

  setName(name) {
    this.name = name;
    this.nameEl.textContent = name;
  }

  setColor(color) {
    this.color = color;
    this.element.style.borderColor = color;
    this.element.style.color = color;
  }
}
