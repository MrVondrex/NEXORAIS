import type { WeaponId } from '../../../../packages/shared/src/weapons.js';

/** Lightweight synthesized arcade feedback. No external audio assets or repeated loops are used. */
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 0.46;

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.035);
    }
  }

  fire(weapon: WeaponId): void {
    const tones: Record<WeaponId, [number, number, OscillatorType, number]> = {
      pulsar: [190, 82, 'sawtooth', 0.075],
      shard: [320, 125, 'square', 0.07],
      vector: [245, 105, 'triangle', 0.045],
      nova: [115, 48, 'sawtooth', 0.12],
      echo: [535, 180, 'triangle', 0.08],
      aurora: [860, 340, 'sine', 0.15],
      specter: [720, 260, 'sine', 0.11],
    };
    const [start, end, type, duration] = tones[weapon];
    this.tone(start, end, duration, type, 0.24);
  }

  hit(): void {
    this.tone(980, 620, 0.065, 'sine', 0.2);
  }

  elimination(): void {
    this.tone(520, 640, 0.09, 'triangle', 0.16, 0);
    this.tone(760, 980, 0.12, 'sine', 0.17, 0.085);
  }

  playerHit(): void {
    this.tone(125, 74, 0.16, 'triangle', 0.2);
  }

  reload(): void {
    this.tone(260, 410, 0.12, 'triangle', 0.11, 0);
    this.tone(410, 620, 0.1, 'sine', 0.09, 0.13);
  }

  dash(): void {
    this.tone(170, 560, 0.17, 'sawtooth', 0.12);
  }

  roundStart(): void {
    this.tone(340, 510, 0.13, 'triangle', 0.11, 0);
    this.tone(510, 760, 0.16, 'sine', 0.12, 0.12);
  }

  roundResult(won: boolean): void {
    if (won) {
      this.tone(390, 520, 0.16, 'triangle', 0.13, 0);
      this.tone(520, 780, 0.2, 'sine', 0.14, 0.14);
      this.tone(780, 1040, 0.22, 'sine', 0.12, 0.31);
    } else {
      this.tone(430, 310, 0.18, 'triangle', 0.12, 0);
      this.tone(310, 190, 0.22, 'sine', 0.1, 0.17);
    }
  }

  relayPulse(): void {
    this.tone(260, 420, 0.12, 'sine', 0.08);
  }

  private tone(
    fromHz: number,
    toHz: number,
    duration: number,
    type: OscillatorType,
    level: number,
    offset = 0,
  ): void {
    if (this.volume <= 0) return;
    const context = this.getContext();
    if (!context || !this.master) return;

    const startAt = context.currentTime + offset;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(1, fromHz), startAt);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), startAt + duration);
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), startAt + Math.min(0.012, duration * 0.35));
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.015);
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined' || !window.AudioContext) return null;
    if (!this.context) {
      this.context = new window.AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
    return this.context;
  }
}
