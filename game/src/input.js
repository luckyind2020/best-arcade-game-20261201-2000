// Keyboard + mouse + touch, reduced to one small state object the game reads
// every frame. Arrows/WASD steer, Space dashes, P pauses, M mutes, Enter
// starts. Touch: drag anywhere to steer the ship toward the finger, and the
// ship keeps firing on its own, so one thumb is enough to play.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.left = false;
    this.right = false;
    this.up = false;
    this.down = false;
    this.dashPressed = false;
    this.pausePressed = false;
    this.mutePressed = false;
    this.startPressed = false;
    this.touch = null; // {x, y} in logical arena coordinates, or null
    this.touchDash = false;
    this._lastTouchTap = 0;
    this._scale = 1;
    this._rect = null;

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key === ' ') this.dashPressed = true;
      if (e.key.toLowerCase() === 'p') this.pausePressed = true;
      if (e.key.toLowerCase() === 'm') this.mutePressed = true;
      if (e.key === 'Enter') this.startPressed = true;
      this._readDirection();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      this._readDirection();
    });

    canvas.addEventListener('pointerdown', (e) => {
      const p = this._toLogical(e);
      this.touch = p;
      const now = performance.now();
      if (now - this._lastTouchTap < 320) this.touchDash = true;
      this._lastTouchTap = now;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.touch) this.touch = this._toLogical(e);
    });
    const release = () => { this.touch = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  _readDirection() {
    const k = this.keys;
    this.left = k.has('arrowleft') || k.has('a');
    this.right = k.has('arrowright') || k.has('d');
    this.up = k.has('arrowup') || k.has('w');
    this.down = k.has('arrowdown') || k.has('s');
  }

  _toLogical(e) {
    const rect = e.target.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 960,
      y: ((e.clientY - rect.top) / rect.height) * 640,
    };
  }

  // One-shot flags the game consumes each frame, so a press fires once.
  consumeDash() { const v = this.dashPressed || this.touchDash; this.dashPressed = false; this.touchDash = false; return v; }
  consumePause() { const v = this.pausePressed; this.pausePressed = false; return v; }
  consumeMute() { const v = this.mutePressed; this.mutePressed = false; return v; }
  consumeStart() { const v = this.startPressed; this.startPressed = false; return v; }
}
