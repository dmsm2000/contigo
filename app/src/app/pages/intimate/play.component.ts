import { Component, computed, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeOutline, diceOutline, pauseOutline, playOutline, timerOutline } from 'ionicons/icons';
import { CardKind, PlayState, secondsLeft } from '../../core/intimate-play.logic';
import { IntimatePrompt } from '../../core/intimate.logic';

export type PlayAction =
  | { type: 'card'; kind: CardKind }
  | { type: 'roll' }
  | { type: 'spin' }
  | { type: 'next' }
  | { type: 'timer'; seconds: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'leave' };

/** O tempo da roleta a girar (igual ao da animação). */
const SPIN_MS = 3200;
const ROLL_MS = 900;

/**
 * Um jogo do Quarto (cartas, dados ou roleta), desenhado a partir do estado. Não muda o estado: pede à página (que o
 * guarda no telemóvel, ou na sala para os dois).
 */
@Component({
  selector: 'app-room-play',
  imports: [IonIcon, TranslocoPipe],
  templateUrl: './play.component.html',
  styleUrl: './play.component.scss',
})
export class RoomPlayComponent {
  readonly state = input.required<PlayState>();
  readonly prompts = input.required<readonly IntimatePrompt[]>();
  readonly names = input.required<Record<string, string>>();
  readonly language = input.required<'pt' | 'es' | 'en'>();
  /** À distância: mostra se o outro está na sala. */
  readonly remote = input(false);
  readonly partnerHere = input(false);
  readonly partnerName = input('');
  readonly act = output<PlayAction>();

  protected readonly now = signal(Date.now());
  protected readonly rolling = signal(false);
  protected readonly spinning = signal(false);
  protected readonly rollFaces = signal<{ action: string; place: string; seconds: number } | null>(null);
  private alarmed = false;

  private readonly byId = computed(() => new Map(this.prompts().map((p) => [p.id, p])));
  protected readonly playerName = computed(() => this.names()[this.state().players[this.state().turn]] ?? '');
  protected readonly card = computed(() => {
    const card = this.state().card;
    const prompt = card ? this.byId().get(card.id) : null;
    return card && prompt ? { kind: card.kind, prompt } : null;
  });
  protected readonly dice = computed(() => {
    const dice = this.rollFaces() ?? this.state().dice;
    if (!dice) return null;
    return { action: this.text(dice.action), place: this.text(dice.place), seconds: dice.seconds };
  });
  protected readonly left = computed(() => secondsLeft(this.state(), this.now()));
  protected readonly timeUp = computed(() => this.left() === 0);
  protected readonly timerProgress = computed(() => {
    const timer = this.state().timer;
    const left = this.left();
    return timer && left !== null ? 1 - left / timer.seconds : 0;
  });
  protected readonly wheel = computed(() => {
    const players = this.state().players;
    return { a: this.names()[players[0]] ?? '', b: this.names()[players[1]] ?? '' };
  });
  protected readonly rotation = computed(() => {
    const spin = this.state().spin;
    if (!spin) return 0;
    const jitter = ((spin.n * 37) % 80) - 40;
    return spin.n * 1800 + (spin.to === 0 ? 270 : 90) + jitter;
  });

  constructor() {
    addIcons({ closeOutline, diceOutline, pauseOutline, playOutline, timerOutline });
    const timer = setInterval(() => this.now.set(Date.now()), 250);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    // Uma roleta nova ou uns dados novos animam, nos dois telemóveis; ao entrar a meio, já se vê o resultado.
    let lastSpin: number | null = null;
    let lastDice: string | null = null;
    effect(() => {
      const state = this.state();
      const spinN = state.spin?.n ?? 0;
      const diceKey = state.dice ? `${state.seq}:${state.dice.action}:${state.dice.place}` : '';
      untracked(() => {
        if (lastSpin !== null && spinN > lastSpin) this.animateSpin();
        if (lastDice !== null && diceKey && diceKey !== lastDice) this.animateRoll();
        lastSpin = spinN;
        lastDice = diceKey;
      });
    });

    // Quando o tempo acaba, o telemóvel vibra (uma vez).
    effect(() => {
      const up = this.timeUp();
      untracked(() => {
        if (up && !this.alarmed && !this.state().paused) {
          this.alarmed = true;
          navigator.vibrate?.([200, 100, 200]);
        }
        if (!up) this.alarmed = false;
      });
    });
  }

  protected text(id: string): string {
    return this.byId().get(id)?.text[this.language()] ?? '';
  }

  protected flames(level: number): unknown[] {
    return Array.from({ length: level });
  }

  protected send(action: PlayAction): void {
    if (this.spinning() || this.rolling()) return;
    this.act.emit(action);
  }

  private animateSpin(): void {
    this.spinning.set(true);
    setTimeout(() => this.spinning.set(false), SPIN_MS);
  }

  private animateRoll(): void {
    const actions = this.prompts().filter((p) => p.game === 'dice_action' && p.level <= this.state().level);
    const places = this.prompts().filter((p) => p.game === 'dice_place' && p.level <= this.state().level);
    if (!actions.length || !places.length) return;
    this.rolling.set(true);
    const started = Date.now();
    const tick = setInterval(() => {
      const r = (items: IntimatePrompt[]) => items[Math.floor(Math.random() * items.length)].id;
      this.rollFaces.set({ action: r(actions), place: r(places), seconds: [30, 60, 90, 120][Math.floor(Math.random() * 4)] });
      if (Date.now() - started > ROLL_MS) {
        clearInterval(tick);
        this.rollFaces.set(null);
        this.rolling.set(false);
      }
    }, 90);
  }
}
