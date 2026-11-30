import { Injectable, signal } from '@angular/core';

const MUTE_KEY = 'contigo.guide.muted';

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Os sons e a vibração do guia. Os sons são sintetizados na hora (sem ficheiros nem direitos de autor): sinos suaves,
 * um bater de coração, um acorde no fim. O iPhone só deixa tocar som depois de um toque, por isso o primeiro toque no
 * guia chama `unlock()`. A vibração usa o que o telemóvel tiver; no iPhone é um truque (um interruptor escondido) que
 * só funciona nas versões recentes e dentro de um toque.
 */
@Injectable({ providedIn: 'root' })
export class GuideFx {
  readonly muted = signal(readMuted());
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private hapticLabel: HTMLLabelElement | null = null;

  /** Liga o som (tem de ser dentro de um toque). Pode chamar-se as vezes que for preciso. */
  unlock(): void {
    try {
      // No iPhone, com "playback" o som toca mesmo com o botão do silêncio ligado (onde o Safari o suporta).
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session && session.type !== 'playback') session.type = 'playback';
    } catch {
      // Sem suporte: segue o botão do silêncio, como sempre.
    }
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = 0.55;
        // Um eco curto e quente, para os sons não soarem secos.
        const delay = ctx.createDelay(1);
        delay.delayTime.value = 0.23;
        const feedback = ctx.createGain();
        feedback.gain.value = 0.3;
        const wet = ctx.createGain();
        wet.gain.value = 0.32;
        master.connect(ctx.destination);
        master.connect(delay);
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(wet);
        wet.connect(ctx.destination);
        this.ctx = ctx;
        this.out = master;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute(): void {
    this.muted.update((muted) => !muted);
    try {
      localStorage.setItem(MUTE_KEY, this.muted() ? '1' : '0');
    } catch {
      // Sem armazenamento: só não fica lembrado.
    }
  }

  // ------------------------------------------------------------ os sons

  /** Um clique pequenino (o + das pétalas, as rodas do cofre, uma letra). */
  tick(): void {
    this.note(1760, 0, 0.07, 0.05, 'triangle');
  }

  /** Escolher uma opção. */
  select(): void {
    this.note(880, 0, 0.3, 0.07);
    this.note(1318.5, 0.05, 0.35, 0.05);
  }

  /** Um toque para continuar. */
  soft(): void {
    this.note(659.25, 0, 0.6, 0.06);
    this.note(987.77, 0.08, 0.7, 0.04);
  }

  /** Ainda não: dois tons a descer, sem ser agressivo. */
  wrong(): void {
    this.note(392, 0, 0.3, 0.09, 'triangle');
    this.note(311.13, 0.13, 0.45, 0.08, 'triangle');
  }

  /** Certo: um arpejo de sinos. */
  chime(): void {
    [1046.5, 1318.5, 1568, 2093].forEach((freq, index) => this.note(freq, index * 0.09, 1.5, 0.11));
  }

  /** A letra a aparecer: um brilho alto. */
  sparkle(): void {
    [2093, 2637, 3136, 2637, 3520].forEach((freq, index) => this.note(freq, index * 0.06, 0.9, 0.035));
  }

  /** O cofre a abrir: um clique grave e um sino. */
  unlockSafe(): void {
    this.note(140, 0, 0.12, 0.25, 'triangle');
    this.note(210, 0.08, 0.1, 0.18, 'triangle');
    this.note(1568, 0.25, 1.3, 0.09);
  }

  /** O coração (enquanto o dedo está pousado). */
  heartbeat(): void {
    this.note(150, 0, 0.16, 0.28, 'triangle');
    this.note(120, 0.19, 0.2, 0.2, 'triangle');
  }

  /** O fim: um acorde que se abre devagar. */
  bloom(): void {
    [261.63, 392].forEach((freq) => this.note(freq, 0, 4, 0.07));
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((freq, index) => this.note(freq, 0.2 + index * 0.13, 3, 0.08));
  }

  private note(freq: number, at: number, duration: number, gain: number, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx;
    if (this.muted() || !ctx || !this.out) return;
    try {
      const start = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(gain, start + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(env);
      env.connect(this.out);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    } catch {
      // Um som que falha não pode estragar o puzzle.
    }
  }

  // ------------------------------------------------------------ a vibração

  haptic(kind: 'light' | 'success' | 'error' = 'light'): void {
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(kind === 'light' ? 8 : kind === 'success' ? [12, 60, 18] : [30, 40, 30]);
        return;
      }
      this.iosTap();
    } catch {
      // Sem vibração: não faz mal.
    }
  }

  /** No iPhone (iOS 18+), mudar um interruptor dá um toque de vibração. Fica escondido e fora do ecrã. */
  private iosTap(): void {
    if (!this.hapticLabel) {
      const label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      label.appendChild(input);
      document.body.appendChild(label);
      this.hapticLabel = label;
    }
    this.hapticLabel.click();
  }
}
