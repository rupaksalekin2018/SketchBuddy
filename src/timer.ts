/** A countdown timer for timed drawing practice. */
export class Timer {
  total = 60;
  left = 60;
  running = false;
  private handle = 0;
  private endAt = 0;

  constructor(private onTick: (t: Timer) => void, private onDone: (t: Timer) => void) {}

  set(seconds: number): void {
    this.pause();
    this.total = seconds;
    this.left = seconds;
    this.onTick(this);
  }

  start(): void {
    if (this.running) return;
    if (this.left <= 0) this.left = this.total;
    this.running = true;
    this.endAt = performance.now() + this.left * 1000;
    this.handle = window.setInterval(() => this.tick(), 200);
    this.onTick(this);
  }

  pause(): void {
    if (!this.running) return;
    this.running = false;
    window.clearInterval(this.handle);
    this.left = Math.max(0, (this.endAt - performance.now()) / 1000);
    this.onTick(this);
  }

  reset(): void {
    this.pause();
    this.left = this.total;
    this.onTick(this);
  }

  private tick(): void {
    this.left = Math.max(0, (this.endAt - performance.now()) / 1000);
    if (this.left <= 0) {
      this.running = false;
      window.clearInterval(this.handle);
      this.onTick(this);
      this.onDone(this);
      return;
    }
    this.onTick(this);
  }

  static format(seconds: number): string {
    const s = Math.ceil(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
}

/** A short, soft sound. */
export function beep(): void {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 660;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.65);
    o.onended = () => void ctx.close();
  } catch {
    /* No sound available. */
  }
}
