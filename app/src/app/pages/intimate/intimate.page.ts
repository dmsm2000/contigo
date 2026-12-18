import { Component, computed, DestroyRef, effect, inject, OnDestroy, signal } from '@angular/core';
import { IonContent, IonIcon, NavController, ViewWillEnter, ViewDidLeave } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { backspaceOutline, closeOutline, diceOutline, flame, heart, layersOutline, lockClosedOutline, refreshOutline, swapHorizontalOutline, syncOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import {
  answeredCount,
  INTIMATE_LEVELS,
  IntimateLevel,
  IntimatePrompt,
  nextRound,
  PIN_LENGTH,
  pushDigit,
  secondTurn,
  YnmAnswer,
} from '../../core/intimate.logic';
import { IntimateService } from '../../core/intimate.service';
import { drawCard, inRoom, newGame, next, pause, PLAY_GAMES, PlayGame, PlayState, resume, rollDice, spin, startTimer } from '../../core/intimate-play.logic';
import { RoomCounterComponent } from './counter.component';
import { PlayAction, RoomPlayComponent } from './play.component';
import { LanguageService } from '../../core/language.service';
import { ProfileService } from '../../core/profile.service';

type View =
  | 'loading'
  | 'pinEnter'
  | 'pinCreate'
  | 'pinConfirm'
  | 'pinCurrent'
  | 'pinNew'
  | 'home'
  | 'play'
  | 'handoff'
  | 'reveal'
  | 'soloDone'
  | 'matches'
  | 'game';

const ROUND_TOGETHER = 8;
const ROUND_SOLO = 10;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

/**
 * O modo Quarto: atrás de um PIN, com outra cara. Por agora, o jogo "Sim, Não, Talvez": no mesmo telemóvel (à vez, com o
 * ecrã tapado entre os dois) ou à distância (cada um no seu). Ao sair, fecha.
 */
@Component({
  selector: 'app-intimate',
  imports: [IonContent, IonIcon, TranslocoPipe, RoomCounterComponent, RoomPlayComponent],
  templateUrl: './intimate.page.html',
  styleUrl: './intimate.page.scss',
})
export class IntimatePage implements ViewWillEnter, ViewDidLeave, OnDestroy {
  private readonly nav = inject(NavController);
  private readonly transloco = inject(TranslocoService);
  private readonly auth = inject(AuthService);
  private readonly profile = inject(ProfileService);
  protected readonly language = inject(LanguageService).language;
  protected readonly intimate = inject(IntimateService);

  protected readonly keys = KEYS;
  protected readonly levels = INTIMATE_LEVELS;
  protected readonly pinLength = Array.from({ length: PIN_LENGTH });

  protected readonly view = signal<View>('loading');
  protected readonly pin = signal('');
  private firstPin = '';
  private currentPin = '';
  protected readonly pinError = signal<string | null>(null);
  protected readonly shake = signal(false);
  protected readonly busy = signal(false);
  protected readonly loadFailed = signal(false);

  protected readonly level = signal<IntimateLevel>(1);
  protected readonly mode = signal<'together' | 'solo'>('together');
  protected readonly round = signal<IntimatePrompt[]>([]);
  protected readonly queue = signal<IntimatePrompt[]>([]);
  protected readonly index = signal(0);
  protected readonly player = signal<string | null>(null);
  /** Para onde sai a carta respondida (a animação). */
  protected readonly leaving = signal<YnmAnswer | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly me = computed(() => this.auth.userId());
  protected readonly partner = computed(() => this.profile.partner());
  protected readonly myName = computed(() => this.profile.profile()?.name ?? '');
  protected readonly partnerName = computed(() => this.partner()?.name ?? this.transloco.translate('activity.theOther'));
  protected readonly playerName = computed(() => (this.player() === this.me() ? this.myName() : this.partnerName()));

  protected readonly people = computed(() => {
    const me = this.me();
    const partner = this.partner();
    const rows = me ? [{ id: me, name: this.myName() }] : [];
    if (partner) rows.push({ id: partner.id, name: partner.name });
    return rows.map((person) => ({ ...person, count: answeredCount(this.intimate.prompts(), this.intimate.progress(), person.id, this.level()) }));
  });

  // ---- Cartas, dados e roleta ----

  protected readonly playGames = PLAY_GAMES;
  protected readonly gameIcons: Record<PlayGame, string> = { cards: 'layers-outline', dice: 'dice-outline', roulette: 'sync-outline' };
  /** Onde se joga: aqui (um telemóvel) ou na sala (cada um no seu). */
  protected readonly where = signal<'here' | 'room'>('here');
  private readonly local = signal<PlayState | null>(null);
  protected readonly playing = computed(() => (this.where() === 'room' ? this.intimate.room() : this.local()));
  protected readonly names = computed<Record<string, string>>(() => Object.fromEntries(this.people().map((p) => [p.id, p.name])));
  protected readonly clock = signal(Date.now());
  protected readonly partnerHere = computed(() => inRoom(this.intimate.present(), this.partner()?.id ?? null, this.clock()));
  /** O outro está na sala com um jogo a decorrer: dá para entrar. */
  protected readonly roomInvite = computed(() => {
    const room = this.intimate.room();
    return room && this.partnerHere() && !this.intimate.inRoom() ? room.game : null;
  });

  protected readonly current = computed(() => this.queue()[this.index()] ?? null);
  protected readonly matchesShown = computed(() => this.intimate.matches().filter((m) => m.prompt.level <= this.level()));
  protected readonly roundMatches = computed(() => {
    const ids = new Set(this.round().map((p) => p.id));
    return this.intimate.matches().filter((m) => ids.has(m.prompt.id));
  });

  constructor() {
    addIcons({ backspaceOutline, closeOutline, diceOutline, flame, heart, layersOutline, lockClosedOutline, refreshOutline, swapHorizontalOutline, syncOutline });
    // Fechou por fora (a app foi para segundo plano): tapa logo tudo e volta a pedir o PIN.
    // O relógio da presença na sala.
    const clock = setInterval(() => this.clock.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
    let wasUnlocked = false;
    effect(() => {
      const unlocked = this.intimate.unlocked();
      if (wasUnlocked && !unlocked) this.relock();
      wasUnlocked = unlocked;
    });
  }

  private relock(): void {
    this.local.set(null);
    this.round.set([]);
    this.queue.set([]);
    this.index.set(0);
    this.player.set(null);
    this.firstPin = '';
    this.currentPin = '';
    this.reset();
    this.view.set('pinEnter');
  }

  async ionViewWillEnter(): Promise<void> {
    this.reset();
    if (this.intimate.unlocked()) {
      await this.openHome();
      return;
    }
    try {
      this.view.set((await this.intimate.hasPin()) ? 'pinEnter' : 'pinCreate');
    } catch {
      this.loadFailed.set(true);
    }
  }

  ionViewDidLeave(): void {
    this.intimate.lock();
  }

  ngOnDestroy(): void {
    this.intimate.lock();
  }

  protected exit(): void {
    this.intimate.lock();
    void this.nav.navigateRoot('/home', { animationDirection: 'back' });
  }

  // ---- PIN ----

  protected async key(value: string): Promise<void> {
    if (this.busy() || !value) return;
    this.pinError.set(null);
    if (value === 'del') {
      this.pin.update((pin) => pin.slice(0, -1));
      return;
    }
    const pin = pushDigit(this.pin(), value);
    this.pin.set(pin);
    if (pin.length === PIN_LENGTH) await this.submitPin(pin);
  }

  private async submitPin(pin: string): Promise<void> {
    const view = this.view();
    this.busy.set(true);
    try {
      if (view === 'pinEnter') {
        const result = await this.intimate.checkPin(pin);
        if (result === 'ok') await this.openHome();
        else this.fail(result === 'locked' ? 'intimate.pin.locked' : 'intimate.pin.wrong');
      } else if (view === 'pinCreate' || view === 'pinNew') {
        this.firstPin = pin;
        this.pin.set('');
        this.view.set('pinConfirm');
      } else if (view === 'pinConfirm') {
        if (pin !== this.firstPin) {
          this.firstPin = '';
          this.view.set(this.currentPin ? 'pinNew' : 'pinCreate');
          this.fail('intimate.pin.mismatch');
        } else if (this.currentPin) {
          const ok = await this.intimate.changePin(this.currentPin, pin);
          this.currentPin = '';
          this.firstPin = '';
          this.notice.set(this.transloco.translate(ok ? 'intimate.pin.changed' : 'intimate.pin.failed'));
          await this.openHome();
        } else {
          await this.intimate.createPin(pin);
          this.firstPin = '';
          await this.openHome();
        }
      } else if (view === 'pinCurrent') {
        this.currentPin = pin;
        this.pin.set('');
        this.view.set('pinNew');
      }
    } catch {
      this.fail('intimate.pin.failed');
    } finally {
      this.busy.set(false);
    }
  }

  private fail(key: string): void {
    this.pin.set('');
    this.pinError.set(this.transloco.translate(key));
    this.shake.set(true);
    navigator.vibrate?.([30, 40, 30]);
    setTimeout(() => this.shake.set(false), 450);
  }

  protected changePin(): void {
    this.currentPin = '';
    this.firstPin = '';
    this.pin.set('');
    this.notice.set(null);
    this.view.set('pinCurrent');
  }

  protected cancelPin(): void {
    this.currentPin = '';
    this.firstPin = '';
    this.pin.set('');
    this.view.set('home');
  }

  // ---- O jogo ----

  private async openHome(): Promise<void> {
    this.pin.set('');
    this.view.set('loading');
    try {
      await this.intimate.load();
      this.loadFailed.set(false);
    } catch {
      this.loadFailed.set(true);
    }
    this.view.set('home');
  }

  protected setLevel(level: IntimateLevel): void {
    this.level.set(level);
  }

  protected start(mode: 'together' | 'solo'): void {
    const me = this.me();
    if (!me) return;
    const partner = this.partner()?.id ?? null;
    const round = nextRound(this.intimate.prompts(), this.intimate.progress(), me, partner, this.level(), mode === 'together' ? ROUND_TOGETHER : ROUND_SOLO);
    this.notice.set(null);
    if (!round.length) {
      // Eu já respondi a tudo; a dois, talvez o outro ainda não.
      const theirs = partner && mode === 'together' ? nextRound(this.intimate.prompts(), this.intimate.progress(), partner, me, this.level(), ROUND_TOGETHER) : [];
      if (!theirs.length) {
        this.notice.set(this.transloco.translate(mode === 'solo' ? 'intimate.ynm.allDoneMine' : 'intimate.ynm.allDone'));
        return;
      }
      this.mode.set(mode);
      this.round.set(theirs);
      this.beginTurn(partner!, theirs);
      this.view.set('handoff');
      return;
    }
    this.mode.set(mode);
    this.round.set(round);
    this.beginTurn(me, round);
    this.view.set('play');
  }

  private beginTurn(person: string, queue: IntimatePrompt[]): void {
    this.player.set(person);
    this.queue.set(queue);
    this.index.set(0);
    this.leaving.set(null);
  }

  protected async answer(answer: YnmAnswer): Promise<void> {
    const prompt = this.current();
    const person = this.player();
    if (!prompt || !person || this.leaving()) return;
    this.leaving.set(answer);
    void this.intimate.answer(prompt.id, person, answer).catch(() => this.notice.set(this.transloco.translate('intimate.pin.failed')));
    await new Promise((resolve) => setTimeout(resolve, 260));
    this.leaving.set(null);
    if (this.index() + 1 < this.queue().length) {
      this.index.update((i) => i + 1);
      return;
    }
    await this.endTurn();
  }

  private async endTurn(): Promise<void> {
    const me = this.me();
    const partner = this.partner()?.id ?? null;
    if (this.mode() === 'together' && partner && this.player() === me) {
      const rest = secondTurn(this.round(), this.intimate.progress(), partner);
      if (rest.length) {
        this.beginTurn(partner, rest);
        this.view.set('handoff');
        return;
      }
    }
    await this.intimate.refreshMatches();
    this.view.set(this.mode() === 'together' ? 'reveal' : 'soloDone');
  }

  protected go(): void {
    this.view.set('play');
  }

  protected openMatches(): void {
    this.view.set('matches');
  }

  protected async home(): Promise<void> {
    this.view.set('home');
    await this.intimate.refreshMatches();
  }

  protected async resetMine(): Promise<void> {
    if (!confirm(this.transloco.translate('intimate.ynm.resetConfirm'))) return;
    try {
      await this.intimate.reset();
    } catch {
      this.notice.set(this.transloco.translate('intimate.pin.failed'));
    }
  }

  protected async startGame(game: PlayGame): Promise<void> {
    const me = this.me();
    if (!me) return;
    const players = [me, ...(this.partner() ? [this.partner()!.id] : [])];
    const state = newGame(game, this.level(), players);
    this.notice.set(null);
    if (this.where() === 'room') {
      try {
        await this.intimate.joinRoom();
        await this.intimate.setRoom(state);
      } catch {
        this.notice.set(this.transloco.translate('intimate.pin.failed'));
        return;
      }
    } else {
      this.local.set(state);
    }
    this.view.set('game');
  }

  /** Entrar no jogo que o outro já começou na sala. */
  protected async joinRoomGame(): Promise<void> {
    this.where.set('room');
    await this.intimate.joinRoom();
    if (this.intimate.room()) this.view.set('game');
  }

  protected async play(action: PlayAction): Promise<void> {
    const state = this.playing();
    if (!state) return;
    if (action.type === 'leave') {
      await this.leaveGame();
      return;
    }
    const now = Date.now();
    const pool = this.intimate.playables();
    const nextState =
      action.type === 'card' ? drawCard(state, action.kind, pool)
      : action.type === 'roll' ? rollDice(state, pool)
      : action.type === 'spin' ? spin(state, pool)
      : action.type === 'next' ? next(state)
      : action.type === 'timer' ? startTimer(state, action.seconds, now)
      : action.type === 'pause' ? pause(state, now)
      : resume(state, now);
    if (nextState === state) return;
    if (this.where() === 'room') {
      await this.intimate.setRoom(nextState).catch(() => this.notice.set(this.transloco.translate('intimate.pin.failed')));
    } else {
      this.local.set(nextState);
    }
  }

  protected async leaveGame(): Promise<void> {
    this.local.set(null);
    if (this.intimate.inRoom()) await this.intimate.leaveRoom();
    await this.home();
  }

  protected flames(level: number): unknown[] {
    return Array.from({ length: level });
  }

  private reset(): void {
    this.view.set('loading');
    this.pin.set('');
    this.pinError.set(null);
    this.notice.set(null);
    this.loadFailed.set(false);
  }
}
