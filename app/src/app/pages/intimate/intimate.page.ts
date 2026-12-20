import { Component, computed, DestroyRef, effect, inject, OnDestroy, signal, untracked } from '@angular/core';
import { IonContent, IonIcon, NavController, ViewDidLeave, ViewWillEnter } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { backspaceOutline, chevronForward, closeOutline, createOutline, flame, heart, lockClosedOutline, peopleOutline, videocamOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { PIN_LENGTH, pushDigit } from '../../core/intimate.logic';
import { IntimateService } from '../../core/intimate.service';
import {
  drawCard,
  inRoom,
  newGame,
  next,
  passCard,
  pause,
  PLAY_GAMES,
  PlayGame,
  PlayState,
  resume,
  rollDice,
  setDiceMode,
  setHeat,
  startTimer,
} from '../../core/intimate-play.logic';
import { LanguageService } from '../../core/language.service';
import { ProfileService } from '../../core/profile.service';
import { RoomCardsComponent } from './cards.component';
import { RoomCounterComponent } from './counter.component';
import { PlayAction, RoomPlayComponent } from './play.component';

type View = 'loading' | 'pinEnter' | 'pinCreate' | 'pinConfirm' | 'pinCurrent' | 'pinNew' | 'home' | 'cards' | 'game';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

interface WakeLockLike {
  release(): Promise<void>;
}

/**
 * O modo Quarto: atrás de um PIN, com outra cara. O contador, Verdade ou Consequência e Dados, juntos (um telemóvel) ou
 * à distância (cada um no seu, a ver o mesmo). Ao sair, fecha.
 */
@Component({
  selector: 'app-intimate',
  imports: [IonContent, IonIcon, TranslocoPipe, RoomCardsComponent, RoomCounterComponent, RoomPlayComponent],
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
  protected readonly pinLength = Array.from({ length: PIN_LENGTH });

  protected readonly view = signal<View>('loading');
  protected readonly pin = signal('');
  private firstPin = '';
  private currentPin = '';
  protected readonly pinError = signal<string | null>(null);
  protected readonly shake = signal(false);
  protected readonly busy = signal(false);
  protected readonly loadFailed = signal(false);
  protected readonly notice = signal<string | null>(null);

  protected readonly me = computed(() => this.auth.userId());
  protected readonly partner = computed(() => this.profile.partner());
  protected readonly myName = computed(() => this.profile.profile()?.name ?? '');
  protected readonly partnerName = computed(() => this.partner()?.name ?? this.transloco.translate('activity.theOther'));
  protected readonly names = computed<Record<string, string>>(() => {
    const names: Record<string, string> = {};
    const me = this.me();
    if (me) names[me] = this.myName();
    const partner = this.partner();
    if (partner) names[partner.id] = partner.name;
    return names;
  });

  // ---- Os jogos ----

  protected readonly games = PLAY_GAMES;
  /** Como jogam: juntos (um telemóvel) ou à distância (cada um no seu, na sala). */
  protected readonly where = signal<'here' | 'room'>('here');
  private readonly local = signal<PlayState | null>(null);
  protected readonly playing = computed(() => (this.where() === 'room' ? this.intimate.room() : this.local()));
  protected readonly clock = signal(Date.now());
  protected readonly partnerHere = computed(() => inRoom(this.intimate.present(), this.partner()?.id ?? null, this.clock()));
  /** O outro está na sala com um jogo a decorrer: dá para entrar. */
  protected readonly roomInvite = computed(() => {
    const room = this.intimate.room();
    return room && this.partnerHere() && !this.intimate.inRoom() ? room.game : null;
  });
  protected readonly hasContent = computed(() => this.intimate.playables().some((p) => p.game === 'truth' || p.game === 'dare'));
  /** Voltar ao jogo depois de pôr o PIN outra vez (a app esteve muito tempo fechada a meio). */
  private resumeGame = false;
  private wakeLock: WakeLockLike | null = null;

  constructor() {
    addIcons({ backspaceOutline, chevronForward, closeOutline, createOutline, flame, heart, lockClosedOutline, peopleOutline, videocamOutline });
    const clock = setInterval(() => this.clock.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));

    // Fechou por fora (esteve muito tempo em segundo plano): volta a pedir o PIN, e depois continua o jogo.
    let wasUnlocked = false;
    effect(() => {
      const unlocked = this.intimate.unlocked();
      untracked(() => {
        if (wasUnlocked && !unlocked) this.relock();
      });
      wasUnlocked = unlocked;
    });

    // Durante um jogo, o ecrã não se apaga sozinho (o tempo dos dados não pode fechar o Quarto).
    effect(() => {
      const inGame = this.view() === 'game' && !this.intimate.covered();
      untracked(() => void (inGame ? this.keepAwake() : this.releaseAwake()));
    });
  }

  private relock(): void {
    this.resumeGame = this.view() === 'game';
    this.firstPin = '';
    this.currentPin = '';
    this.reset();
    this.view.set('pinEnter');
  }

  async ionViewWillEnter(): Promise<void> {
    this.reset();
    this.local.set(null);
    this.resumeGame = false;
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
    void this.releaseAwake();
  }

  ngOnDestroy(): void {
    this.intimate.lock();
    void this.releaseAwake();
  }

  protected exit(): void {
    this.intimate.lock();
    void this.nav.navigateRoot('/home', { animationDirection: 'back' });
  }

  private async keepAwake(): Promise<void> {
    const wake = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockLike> } }).wakeLock;
    if (!wake || this.wakeLock) return;
    try {
      this.wakeLock = await wake.request('screen');
    } catch {
      this.wakeLock = null;
    }
  }

  private async releaseAwake(): Promise<void> {
    const lock = this.wakeLock;
    this.wakeLock = null;
    await lock?.release().catch(() => undefined);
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
          this.view.set('home');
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

  // ---- O início ----

  private async openHome(): Promise<void> {
    this.pin.set('');
    this.view.set('loading');
    try {
      await this.intimate.load();
      this.loadFailed.set(false);
    } catch {
      this.loadFailed.set(true);
    }
    const resume = this.resumeGame;
    this.resumeGame = false;
    if (resume && this.where() === 'here' && this.local()) {
      this.view.set('game');
      return;
    }
    if (resume && this.where() === 'room' && this.intimate.room()) {
      await this.joinRoomGame();
      return;
    }
    this.local.set(null);
    this.view.set('home');
  }

  protected setWhere(where: 'here' | 'room'): void {
    this.where.set(where);
    this.notice.set(null);
  }

  protected openCards(): void {
    this.notice.set(null);
    this.view.set('cards');
  }

  protected home(): void {
    this.view.set('home');
  }

  protected async startGame(game: PlayGame): Promise<void> {
    const me = this.me();
    if (!me) return;
    const players = [me, ...(this.partner() ? [this.partner()!.id] : [])];
    const together = this.where() === 'here';
    // Quem começa: ao calhas.
    const state = newGame(game, players, together, 'auto', Math.random() < 0.5 ? 0 : 1);
    this.notice.set(null);
    if (!together) {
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
    try {
      await this.intimate.joinRoom();
    } catch {
      this.notice.set(this.transloco.translate('intimate.pin.failed'));
    }
    this.view.set(this.intimate.room() ? 'game' : 'home');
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
      : action.type === 'pass' ? passCard(state, pool)
      : action.type === 'next' ? next(state)
      // Lançar outra vez passa a vez (cada lançamento é uma jogada).
      : action.type === 'roll' ? rollDice(state.dice ? next(state) : state, pool)
      : action.type === 'mode' ? setDiceMode(state, action.mode)
      : action.type === 'heat' ? setHeat(state, action.heat)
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
    this.view.set('home');
  }

  private reset(): void {
    this.view.set('loading');
    this.pin.set('');
    this.pinError.set(null);
    this.notice.set(null);
    this.loadFailed.set(false);
  }
}
