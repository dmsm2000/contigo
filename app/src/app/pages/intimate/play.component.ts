import { Component, computed, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { arrowForward, chatbubbleEllipses, checkmark, chevronBack, dice, flame, flash, pause, play, timerOutline } from 'ionicons/icons';
import { IntimateLevel, IntimatePrompt } from '../../core/intimate.logic';
import { CardKind, currentPlayer, DICE_SECONDS, dicePool, DiceMode, Heat, HEATS, levelOf, PlayState, secondsLeft } from '../../core/intimate-play.logic';

export type PlayAction =
  | { type: 'card'; kind: CardKind }
  | { type: 'pass' }
  | { type: 'next' }
  | { type: 'roll' }
  | { type: 'mode'; mode: DiceMode }
  | { type: 'heat'; heat: Heat }
  | { type: 'timer'; seconds: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'leave' };

/** O tempo dos dados a rolar e da carta a sair (iguais às animações). */
const ROLL_MS = 1900;
const LEAVE_MS = 380;

export interface Die {
  label: string;
  faces: string[];
  /** Para onde roda (sempre voltas inteiras, para acabar com a face da frente). */
  rx: number;
  ry: number;
  time?: boolean;
}

/** Formata um tempo: "45 s", "2 min". */
export function formatSeconds(seconds: number): string {
  return seconds < 120 && seconds % 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
}

/** Um número pseudo-aleatório a partir de uma semente (para as faces de lado serem iguais nos dois telemóveis). */
function seeded(seed: number): () => number {
  let x = seed * 9301 + 49297;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

/**
 * Um jogo do Quarto (Verdade ou Consequência, ou Dados), desenhado a partir do estado. Não muda o estado: pede à página
 * (que o guarda no telemóvel, ou na sala para os dois).
 */
@Component({
  selector: 'app-room-play',
  imports: [IonIcon, TranslocoPipe],
  templateUrl: './play.component.html',
  styleUrl: './play.component.scss',
})
export class RoomPlayComponent {
  private readonly transloco = inject(TranslocoService);

  readonly state = input.required<PlayState>();
  readonly prompts = input.required<readonly IntimatePrompt[]>();
  readonly names = input.required<Record<string, string>>();
  readonly language = input.required<'pt' | 'es' | 'en'>();
  readonly me = input<string | null>(null);
  /** À distância: mostra se o outro está na sala. */
  readonly remote = input(false);
  readonly partnerHere = input(false);
  readonly partnerName = input('');
  readonly act = output<PlayAction>();

  protected readonly heats = HEATS;
  protected readonly now = signal(Date.now());
  protected readonly rolling = signal(false);
  /** A carta a sair da mesa (Feito). */
  protected readonly leaving = signal(false);
  /** "A aquecer… agora Picante": aparece quando o nível sobe sozinho. */
  protected readonly warmed = signal<IntimateLevel | null>(null);

  private readonly byId = computed(() => new Map(this.prompts().map((p) => [p.id, p])));
  protected readonly level = computed(() => levelOf(this.state()));
  protected readonly player = computed(() => currentPlayer(this.state()));
  protected readonly turnText = computed(() => {
    const player = this.player();
    if (this.remote() && player === this.me()) return this.transloco.translate('intimate.play.yourTurn');
    return this.transloco.translate('intimate.play.turnOf', { name: this.names()[player ?? ''] ?? '' });
  });
  protected readonly initial = computed(() => (this.names()[this.player() ?? ''] ?? '?').charAt(0).toUpperCase());

  protected readonly card = computed(() => {
    const card = this.state().card;
    const prompt = card ? this.byId().get(card.id) : null;
    if (!card || !prompt) return null;
    const penalty = card.penalty === null ? null : (this.byId().get(card.penalty)?.text[this.language()] ?? this.transloco.translate('intimate.play.penaltyDefault'));
    return { kind: card.kind, prompt, penalty, author: prompt.author ? (this.names()[prompt.author] ?? '') : null };
  });

  protected readonly left = computed(() => secondsLeft(this.state(), this.now()));
  protected readonly timeUp = computed(() => this.left() === 0);
  /** O que falta, como num relógio: "1:59" (ou "45" quando é menos de um minuto). */
  protected readonly leftText = computed(() => {
    const left = this.left() ?? 0;
    return left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
  });
  protected readonly timerProgress = computed(() => {
    const timer = this.state().timer;
    const left = this.left();
    return timer && left !== null ? 1 - left / timer.seconds : 0;
  });

  /** Os dados: cada um com a face da frente (o que saiu) e as outras cinco ao calhas. */
  protected readonly dice = computed<Die[]>(() => {
    const state = this.state();
    const d = state.dice;
    const n = d?.n ?? 0;
    const rnd = seeded(n + 1);
    const level = this.level();
    const texts = (game: IntimatePrompt['game']) => dicePool(this.prompts(), game, level, state.together).map((p) => p.text[this.language()]);
    const faces = (front: string, pool: string[]) => [front, ...Array.from({ length: 5 }, () => (pool.length ? pool[Math.floor(rnd() * pool.length)] : ''))];
    const spin = (i: number) => ({ rx: n * 360 * (2 + (i % 2)), ry: n * 360 * (3 - (i % 2)) });
    const label = (key: string) => this.transloco.translate(`intimate.dice.${key}`);
    const times = DICE_SECONDS[state.diceMode].map(formatSeconds);
    const time: Die = { label: label('time'), faces: faces(d ? formatSeconds(d.seconds) : '?', times), time: true, ...spin(2) };
    if (state.diceMode === 'position') {
      return [{ label: label('positionLabel'), faces: faces(d?.position ? this.text(d.position) : '?', texts('dice_position')), ...spin(0) }, { ...time, ...spin(1) }];
    }
    return [
      { label: label('action'), faces: faces(d?.action ? this.text(d.action) : '?', texts('dice_action')), ...spin(0) },
      { label: label('place'), faces: faces(d?.place ? this.text(d.place) : '?', texts('dice_place')), ...spin(1) },
      time,
    ];
  });
  protected readonly positionNote = computed(() => {
    const id = this.state().dice?.position;
    return id ? (this.byId().get(id)?.note?.[this.language()] ?? null) : null;
  });
  /** Juntos, nas carícias: quem faz a quem. */
  protected readonly who = computed(() => {
    const d = this.state().dice;
    const players = this.state().players;
    if (!d || d.who === null || players.length < 2) return null;
    return { a: this.names()[players[d.who]] ?? '', b: this.names()[players[1 - d.who]] ?? '' };
  });

  constructor() {
    addIcons({ arrowForward, chatbubbleEllipses, checkmark, chevronBack, dice, flame, flash, pause, play, timerOutline });
    const timer = setInterval(() => this.now.set(Date.now()), 200);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    // Uns dados novos rolam, nos dois telemóveis; ao entrar a meio, já se vê o resultado.
    let lastRoll: number | null = null;
    effect(() => {
      const n = this.state().dice?.n ?? 0;
      untracked(() => {
        if (lastRoll !== null && n > lastRoll) {
          this.rolling.set(true);
          navigator.vibrate?.([10, 40, 10, 40, 10, 60, 25]);
          setTimeout(() => this.rolling.set(false), ROLL_MS);
        }
        lastRoll = n;
      });
    });

    // No "aquecer", o nível sobe sozinho: avisa.
    let lastLevel: IntimateLevel | null = null;
    effect(() => {
      const level = this.level();
      const auto = this.state().heat === 'auto';
      untracked(() => {
        if (auto && lastLevel !== null && level > lastLevel) {
          this.warmed.set(level);
          navigator.vibrate?.([30, 50, 30]);
          setTimeout(() => this.warmed.set(null), 2800);
        }
        lastLevel = level;
      });
    });

    // Os últimos 3 segundos batem; no fim, vibra a sério (uma vez).
    let lastLeft: number | null = null;
    effect(() => {
      const left = this.left();
      untracked(() => {
        if (left !== null && lastLeft !== null && left < lastLeft && !this.state().paused) {
          if (left === 0) navigator.vibrate?.([250, 120, 250, 120, 400]);
          else if (left <= 3) navigator.vibrate?.(40);
        }
        lastLeft = left;
      });
    });
  }

  protected text(id: string): string {
    return this.byId().get(id)?.text[this.language()] ?? '';
  }

  protected flames(level: number): unknown[] {
    return Array.from({ length: level });
  }

  protected time(seconds: number): string {
    return formatSeconds(seconds);
  }

  protected send(action: PlayAction): void {
    if (this.rolling() || this.leaving()) return;
    if (action.type === 'card') navigator.vibrate?.(15);
    this.act.emit(action);
  }

  /** Feito: a carta sai da mesa e passa a vez. */
  protected done(): void {
    if (this.leaving()) return;
    this.leaving.set(true);
    navigator.vibrate?.(20);
    setTimeout(() => {
      this.leaving.set(false);
      this.act.emit({ type: 'next' });
    }, LEAVE_MS);
  }
}
