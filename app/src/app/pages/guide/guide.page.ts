import { Component, computed, effect, ElementRef, inject, OnDestroy, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chevronBackOutline, chevronDownOutline, chevronUpOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { FirstScreenService } from '../../core/first-screen.service';
import { GuidePuzzleService } from '../../core/guide-puzzle.service';
import { blurFor, GuideState, holdFraction, letterSlots, moveItem, progressOf, revealedCount } from '../../core/guide.logic';

/** Quanto tempo é preciso carregar na fila de letras para abrir o salto secreto. */
const SKIP_PRESS_MS = 2500;

/**
 * O guia: o único ecrã da conta do puzzle (ver `guide_accounts`). Mostra o passo de agora, que vem do servidor com as
 * respostas por conferir lá. É sempre escuro e quente, para a luz do quarto. A seta de cima volta ao ecrã de entrada.
 */
@Component({
  selector: 'app-guide-page',
  imports: [IonContent, IonIcon, FormsModule, NgTemplateOutlet, TranslocoPipe],
  templateUrl: './guide.page.html',
  styleUrl: './guide.page.scss',
})
export class GuidePage implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly puzzle = inject(GuidePuzzleService);
  private readonly answerField = viewChild<ElementRef<HTMLInputElement>>('answerField');

  protected readonly state = this.puzzle.state;
  protected readonly leaving = signal(false);
  protected readonly leaveOffline = signal(false);

  // ---- o que se escreve e como corre
  protected answer = '';
  protected readonly wrong = signal(false);
  protected readonly cards = signal<{ id: string; text: string }[]>([]);
  protected readonly photoUrl = signal<string | null>(null);

  // ---- dedo mantido
  protected readonly held = signal(0);
  private holdTimer: ReturnType<typeof setInterval> | undefined;
  private holdStartedAt = 0;
  private holdDone = false;

  // ---- salto secreto
  protected readonly skipOpen = signal(false);
  protected skipCode = '';
  private skipTimer: ReturnType<typeof setTimeout> | undefined;

  private wakeLock: { release(): Promise<void> } | null = null;
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') void this.keepAwake();
  };

  private readonly stepNumber = computed(() => this.state()?.step ?? 0);
  protected readonly slots = computed(() => letterSlots(this.state()?.letters ?? [], this.state()?.slots ?? 0));
  protected readonly showLetters = computed(() => {
    const s = this.state();
    return !!s && !!s.kind && s.slots > 0 && s.kind !== 'celebrate' && s.payload.style !== 'dim' && s.payload.style !== 'glow';
  });
  protected readonly progress = computed(() => progressOf(this.state()?.step ?? 1, this.state()?.total ?? 0));
  protected readonly blur = computed(() => blurFor(this.state()?.fails ?? 0));
  protected readonly words = computed(() => (this.state()?.payload.message ?? '').split(/\s+/).filter(Boolean));
  protected readonly shownWords = computed(() => revealedCount(this.words().length, this.held()));
  /** Um passo de cada vez no ecrã: assim cada passo novo entra com a sua animação. */
  protected readonly views = computed<GuideState[]>(() => {
    const s = this.state();
    return s ? [s] : [];
  });
  protected readonly petals = Array.from({ length: 22 }, (_, index) => index);

  constructor() {
    addIcons({ chevronBackOutline, chevronDownOutline, chevronUpOutline });
    // Não há dados do Início para esperar: o ecrã de abertura pode sair já.
    inject(FirstScreenService).ready();
    void this.puzzle.load();

    // Cada passo novo começa limpo (uma resposta errada não limpa nada: o estado muda, o passo não).
    effect(() => {
      this.stepNumber();
      const s = untracked(() => this.state());
      untracked(() => {
        this.answer = '';
        this.wrong.set(false);
        this.held.set(0);
        this.holdDone = false;
        this.cards.set(s?.kind === 'order' ? [...(s.payload.cards ?? [])] : []);
        this.photoUrl.set(null);
        if (s?.kind === 'photo' && s.payload.image) void this.puzzle.imageUrl(s.payload.image).then((url) => this.photoUrl.set(url));
        if (s && (s.kind === 'text' || s.kind === 'word' || s.kind === 'photo' || s.kind === 'safe')) setTimeout(() => this.answerField()?.nativeElement.focus(), 500);
      });
    });

    void this.keepAwake();
    document.addEventListener('visibilitychange', this.onVisible);
  }

  ngOnDestroy(): void {
    document.removeEventListener('visibilitychange', this.onVisible);
    clearInterval(this.holdTimer);
    clearTimeout(this.skipTimer);
    clearTimeout(this.restartTimer);
    void this.wakeLock?.release().catch(() => undefined);
  }

  /** O telemóvel não apaga o ecrã durante o puzzle (onde o sistema deixa). */
  private async keepAwake(): Promise<void> {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } };
      this.wakeLock = (await nav.wakeLock?.request('screen')) ?? null;
    } catch {
      // Sem suporte (ou recusado): o ecrã apaga-se como sempre.
    }
  }

  // ------------------------------------------------------------ respostas

  protected async submit(): Promise<void> {
    const s = this.state();
    if (!s || !this.answer.trim()) return;
    await this.send(this.answer);
  }

  protected async submitOrder(): Promise<void> {
    await this.send(this.cards().map((card) => card.id));
  }

  private async send(value: string | string[]): Promise<void> {
    const correct = await this.puzzle.answer(value);
    // Certa: o estado novo já mudou de passo. Errada: abana e a pista (se já a há) aparece.
    if (correct === false) {
      this.wrong.set(true);
      setTimeout(() => this.wrong.set(false), 600);
    }
  }

  protected move(index: number, by: number): void {
    this.cards.update((list) => moveItem(list, index, index + by));
  }

  protected async tap(): Promise<void> {
    await this.puzzle.advance();
  }

  // ------------------------------------------------------------ dedo mantido

  protected holdStart(event: PointerEvent): void {
    event.preventDefault();
    const s = this.state();
    if (!s || this.holdDone || this.holdTimer) return;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      // Sem captura, o dedo que sai do quadrado também termina (pointerleave não está ligado): não faz falta.
    }
    this.holdStartedAt = performance.now();
    this.holdTimer = setInterval(() => {
      const fraction = holdFraction(performance.now() - this.holdStartedAt, s.payload.seconds ?? 8);
      this.held.set(fraction);
      if (fraction >= 1) void this.holdComplete();
    }, 50);
  }

  protected holdEnd(): void {
    clearInterval(this.holdTimer);
    this.holdTimer = undefined;
    // Largou antes do fim: o texto desvanece.
    if (!this.holdDone) this.held.set(0);
  }

  private async holdComplete(): Promise<void> {
    if (this.holdDone) return;
    this.holdDone = true;
    clearInterval(this.holdTimer);
    this.holdTimer = undefined;
    // Deixa o texto inteiro à vista um momento antes de passar ao seguinte.
    await new Promise((resolve) => setTimeout(resolve, 1800));
    await this.puzzle.advance();
  }

  // ------------------------------------------------------------ voltar ao início (no fim)

  /** Pede confirmação (um segundo toque) antes de recomeçar: no fim ninguém quer recomeçar por engano. */
  protected readonly restartAsked = signal(false);
  private restartTimer: ReturnType<typeof setTimeout> | undefined;

  protected async restart(): Promise<void> {
    if (!this.restartAsked()) {
      this.restartAsked.set(true);
      clearTimeout(this.restartTimer);
      this.restartTimer = setTimeout(() => this.restartAsked.set(false), 4000);
      return;
    }
    clearTimeout(this.restartTimer);
    this.restartAsked.set(false);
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
    const ok = await this.puzzle.skip(this.skipCode);
    this.skipCode = '';
    this.skipOpen.set(false);
    if (!ok) return;
  }

  // ------------------------------------------------------------ sair

  /** Volta ao ecrã de entrada. */
  protected async back(): Promise<void> {
    if (this.leaving()) return;
    this.leaving.set(true);
    this.leaveOffline.set(false);
    try {
      if (await this.auth.signOut()) await this.router.navigateByUrl('/login', { replaceUrl: true });
      else this.leaveOffline.set(true);
    } finally {
      this.leaving.set(false);
    }
  }
}
