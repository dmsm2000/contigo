import { Component, computed, effect, inject, OnDestroy, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chevronBackOutline, sparklesOutline, volumeHighOutline, volumeMuteOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { FirstScreenService } from '../../core/first-screen.service';
import { GuideFx } from '../../core/guide-fx.service';
import { GuidePuzzleService } from '../../core/guide-puzzle.service';
import { ANSWER_KINDS, cheerKey, earnedLetter, GuideState, layerOf, letterSlots } from '../../core/guide.logic';
import { GuideAmbience } from './parts/ambience.component';
import { GuideJoin } from './parts/join.component';
import { GuideReveal } from './parts/reveal.component';
import { GuideSongStep } from './steps/song-step.component';
import { GuideTypewriter, typingTime } from './parts/typewriter.component';
import { GuideCelebrateStep } from './steps/celebrate-step.component';
import { GuideChoiceStep } from './steps/choice-step.component';
import { GuideCounterStep } from './steps/counter-step.component';
import { GuideHoldStep } from './steps/hold-step.component';
import { GuideOrderStep } from './steps/order-step.component';
import { GuideSafeStep } from './steps/safe-step.component';
import { GuideTapStep } from './steps/tap-step.component';
import { GuideTextStep } from './steps/text-step.component';
import { GuideWordStep } from './steps/word-step.component';

/** Quanto tempo é preciso carregar na fila de letras para abrir o salto secreto. */
const SKIP_PRESS_MS = 2500;
/** Quanto tempo fica o "Ainda não" à vista. */
const TRY_AGAIN_MS = 6000;
/** A velocidade do título (ms por letra) e quando começa. */
const TITLE_SPEED = 42;
const TITLE_START = 250;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * O guia: o único ecrã da conta do puzzle (ver `guide_accounts`). Mostra o passo de agora, que vem do servidor com as
 * respostas conferidas lá, e dá a cada momento a sua emoção: o fundo vivo, o título a escrever-se, a letra que nasce
 * a cada camada descascada, os sons e a vibração. É sempre escuro e quente, para a luz do quarto.
 *
 * O que se vê (`view`) anda um passo atrás do servidor enquanto se celebra uma resposta certa: primeiro o passo brilha,
 * depois a letra aparece, e só então entra o passo seguinte.
 */
@Component({
  selector: 'app-guide-page',
  imports: [
    IonContent,
    IonIcon,
    FormsModule,
    TranslocoPipe,
    GuideAmbience,
    GuideReveal,
    GuideJoin,
    GuideTypewriter,
    GuideTextStep,
    GuideCounterStep,
    GuideSafeStep,
    GuideChoiceStep,
    GuideOrderStep,
    GuideHoldStep,
    GuideWordStep,
    GuideTapStep,
    GuideSongStep,
    GuideCelebrateStep,
  ],
  templateUrl: './guide.page.html',
  styleUrl: './guide.page.scss',
})
export class GuidePage implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  protected readonly puzzle = inject(GuidePuzzleService);
  protected readonly fx = inject(GuideFx);

  /** O passo que está no ecrã. */
  protected readonly view = signal<GuideState | null>(null);
  protected readonly views = computed<GuideState[]>(() => {
    const v = this.view();
    return v ? [v] : [];
  });
  /** A resposta certa está a ser celebrada no próprio passo. */
  protected readonly solved = signal(false);
  /** Sobe a cada resposta errada (os passos abanam). */
  protected readonly wrongTick = signal(0);
  protected readonly tryAgain = signal(false);
  /** O passo está a sair (quando não há letra para mostrar). */
  protected readonly leaving = signal(false);
  /** A letra (ou a palavra) a nascer no meio do ecrã. */
  protected readonly reveal = signal<{ text: string; line: string } | null>(null);
  /** A palavra a juntar-se às letras do topo (CONTIGO + SEMPRE). */
  protected readonly join = signal<{ top: string; bottom: string; from: DOMRect[] } | null>(null);
  protected readonly leavingApp = signal(false);
  protected readonly leaveOffline = signal(false);

  private transitioning = false;
  private revealResolve: (() => void) | null = null;
  private joinResolve: (() => void) | null = null;
  private tryAgainTimer: ReturnType<typeof setTimeout> | undefined;

  // ---- o que se mostra à volta do passo
  protected readonly slots = computed(() => letterSlots(this.view()?.letters ?? [], this.view()?.slots ?? 0));
  protected readonly layer = computed(() => {
    const v = this.view();
    return v ? layerOf(v) : null;
  });
  protected readonly mood = computed<'warm' | 'dim' | 'glow' | 'celebrate'>(() => {
    const v = this.view();
    if (v?.kind === 'celebrate') return 'celebrate';
    if (v?.payload.style === 'dim') return 'dim';
    if (v?.payload.style === 'glow') return 'glow';
    return 'warm';
  });
  /** As bolinhas do progresso: uma por passo (feita, agora ou por vir). */
  protected readonly dots = computed(() => {
    const v = this.view();
    if (!v?.kind) return [];
    return Array.from({ length: v.total }, (_, index) => (index + 1 < v.step ? 'done' : index + 1 === v.step ? 'now' : 'next'));
  });
  protected readonly showHeader = computed(() => {
    const v = this.view();
    return !!v?.kind && v.kind !== 'celebrate' && v.payload.style !== 'dim' && v.payload.style !== 'glow' && v.slots > 0;
  });

  /** Na palavra final com letras para montar, a fila esconde-se (era dar a resposta); com a palavra escrita à mão, fica (SEMPRE diz uma metade). */
  protected readonly showLetters = computed(() => this.showHeader() && !(this.view()?.kind === 'word' && this.view()?.payload.input === 'tiles'));

  // ---- salto secreto
  protected readonly skipOpen = signal(false);
  protected skipCode = '';
  private skipTimer: ReturnType<typeof setTimeout> | undefined;

  private wakeLock: { release(): Promise<void> } | null = null;
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') void this.keepAwake();
  };
  /** O primeiro toque liga o som (o iPhone só deixa depois de um toque). */
  private readonly onPointer = () => this.fx.unlock();

  constructor() {
    addIcons({ chevronBackOutline, sparklesOutline, volumeHighOutline, volumeMuteOutline });
    // Não há dados do Início para esperar: o ecrã de abertura pode sair já.
    inject(FirstScreenService).ready();
    void this.puzzle.load();

    // O estado do servidor passa para o ecrã, a não ser a meio de uma celebração (aí é ela que decide quando).
    effect(() => {
      const state = this.puzzle.state();
      untracked(() => {
        if (!state || this.transitioning) return;
        if (this.view()?.step !== state.step) this.resetStepUi();
        this.view.set(state);
      });
    });

    void this.keepAwake();
    document.addEventListener('visibilitychange', this.onVisible);
    document.addEventListener('pointerdown', this.onPointer, true);
  }

  ngOnDestroy(): void {
    document.removeEventListener('visibilitychange', this.onVisible);
    document.removeEventListener('pointerdown', this.onPointer, true);
    clearTimeout(this.skipTimer);
    clearTimeout(this.tryAgainTimer);
    void this.wakeLock?.release().catch(() => undefined);
  }

  /** Os passos que têm título e texto por cima (os outros desenham-se sozinhos). */
  protected hasHeading(v: GuideState): boolean {
    return !!v.kind && ANSWER_KINDS.includes(v.kind);
  }

  /** Quando acaba de se escrever o título (o texto e o resto do passo aparecem depois). */
  protected titleEnd(v: GuideState): number {
    return typingTime(v.title, TITLE_SPEED, TITLE_START);
  }

  protected readonly titleSpeed = TITLE_SPEED;
  protected readonly titleStart = TITLE_START;

  /** O telemóvel não apaga o ecrã durante o puzzle (onde o sistema deixa). */
  private async keepAwake(): Promise<void> {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } };
      this.wakeLock = (await nav.wakeLock?.request('screen')) ?? null;
    } catch {
      // Sem suporte (ou recusado): o ecrã apaga-se como sempre.
    }
  }

  // ------------------------------------------------------------ respostas e passagens

  protected async submit(value: string | string[]): Promise<void> {
    if (this.transitioning || this.puzzle.busy()) return;
    this.transitioning = true;
    const before = this.view();
    const correct = await this.puzzle.answer(value);
    const after = this.puzzle.state();
    if (correct === true && after) {
      // Certo: o passo brilha (o cofre abre-se), e só depois vem a letra.
      if (before?.kind === 'safe') this.fx.unlockSafe();
      else this.fx.chime();
      this.fx.haptic('success');
      this.solved.set(true);
      await sleep(before?.kind === 'safe' ? 1500 : 1100);
      await this.moveTo(after, before);
      return;
    }
    if (after) this.view.set(after);
    if (correct === false) {
      this.fx.wrong();
      this.fx.haptic('error');
      this.wrongTick.update((tick) => tick + 1);
      this.tryAgain.set(true);
      clearTimeout(this.tryAgainTimer);
      this.tryAgainTimer = setTimeout(() => this.tryAgain.set(false), TRY_AGAIN_MS);
    }
    this.transitioning = false;
  }

  /** Um toque (ou o dedo mantido até ao fim) passa ao passo seguinte. */
  protected async advance(): Promise<void> {
    if (this.transitioning || this.puzzle.busy()) return;
    this.transitioning = true;
    const before = this.view();
    const ok = await this.puzzle.advance();
    const after = this.puzzle.state();
    if (!ok || !after) {
      this.transitioning = false;
      return;
    }
    await this.moveTo(after, before);
  }

  /** Mexer na resposta tira o "Ainda não": já é outra tentativa. */
  protected clearTryAgain(): void {
    clearTimeout(this.tryAgainTimer);
    this.tryAgain.set(false);
  }

  /** A passagem para o passo seguinte: com uma letra nova (ou a palavra feita), o momento da letra; senão, um desvanecer. */
  private async moveTo(next: GuideState, before: GuideState | null): Promise<void> {
    const letter = earnedLetter(before, next);
    const wordDone = before?.kind === 'word';
    const joined = wordDone ? this.joinPlan(before) : null;
    if (joined) {
      // A palavra acertada junta-se às letras do topo: "Contigo" aparece e o "Sempre" desce até ela.
      await new Promise<void>((resolve) => {
        this.joinResolve = resolve;
        this.join.set(joined);
      });
    } else if (letter || wordDone) {
      const text = letter ?? before?.payload.reveal ?? next.letters.join('');
      const line = this.transloco.translate(letter ? cheerKey(next) : 'guide.cheer.word');
      this.fx.sparkle();
      await new Promise<void>((resolve) => {
        this.revealResolve = resolve;
        this.reveal.set({ text, line });
      });
    } else {
      this.leaving.set(true);
      await sleep(650);
    }
    this.resetStepUi();
    this.view.set(next);
    this.transitioning = false;
  }

  /** O que o conteúdo manda mostrar ao acertar (ex.: "Contigo sempre"): a última palavra é a das letras do topo. */
  private joinPlan(before: GuideState | null): { top: string; bottom: string; from: DOMRect[] } | null {
    const words = (before?.payload.reveal ?? '').trim().split(/\s+/).filter(Boolean);
    if (words.length < 2) return null;
    const bottom = words[words.length - 1].toUpperCase();
    const top = words.slice(0, -1).join(' ').toUpperCase();
    const from = [...document.querySelectorAll('.letters .tile .back')].map((el) => el.getBoundingClientRect());
    return from.length === bottom.length ? { top, bottom, from } : null;
  }

  protected joinDone(): void {
    this.join.set(null);
    this.joinResolve?.();
    this.joinResolve = null;
  }

  protected revealDone(): void {
    this.reveal.set(null);
    this.revealResolve?.();
    this.revealResolve = null;
  }

  private resetStepUi(): void {
    this.solved.set(false);
    this.leaving.set(false);
    this.wrongTick.set(0);
    this.clearTryAgain();
    this.skipOpen.set(false);
  }

  protected async restart(): Promise<void> {
    await this.puzzle.restart();
  }

  // ------------------------------------------------------------ salto secreto

  /** Carregar uns segundos na fila de letras abre o campo do código para saltar um passo. */
  protected lettersDown(): void {
    clearTimeout(this.skipTimer);
    this.skipTimer = setTimeout(() => this.skipOpen.set(true), SKIP_PRESS_MS);
  }

  protected lettersUp(): void {
    clearTimeout(this.skipTimer);
  }

  protected async skip(): Promise<void> {
    const code = this.skipCode;
    this.skipCode = '';
    this.skipOpen.set(false);
    await this.puzzle.skip(code);
  }

  // ------------------------------------------------------------ sair

  /** Volta ao ecrã de entrada. */
  protected async back(): Promise<void> {
    if (this.leavingApp()) return;
    this.leavingApp.set(true);
    this.leaveOffline.set(false);
    try {
      if (await this.auth.signOut()) await this.router.navigateByUrl('/login', { replaceUrl: true });
      else this.leaveOffline.set(true);
    } finally {
      this.leavingApp.set(false);
    }
  }
}
