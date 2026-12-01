import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState } from '../../../core/guide.logic';
import { GuideLap } from '../parts/lap.component';
import { GuideLetter } from '../parts/letter.component';
import { GuideTypewriter, typingTime } from '../parts/typewriter.component';

/** Quanto tempo fica cada frase da introdução sozinha antes da seguinte. */
const LINE_MS = 2200;

/**
 * Os passos de um toque: uma introdução (frases que aparecem uma a uma), os ecrãs calmos do final (`dim`: uma luz que
 * respira ou ondas de quem fala) e a palavra que brilha (`glow`), que ao tocar se desfaz em faíscas.
 */
@Component({
  selector: 'app-guide-tap-step',
  imports: [GuideLap, GuideLetter, GuideTypewriter, TranslocoPipe],
  template: `
    @switch (look()) {
      @case ('glow') {
        <div class="glow" [class.burst]="pressed()">
          <button class="word" type="button" [disabled]="busy() || pressed()" (click)="burst()" [attr.aria-label]="word()">
            @for (line of glowLines(); track $index) {
              <span class="row">
                @for (c of line; track c.i) {
                  <span class="ch" [style.--i]="c.i" [style.--a]="(c.i - (letters().length - 1) / 2) * 30 + 'deg'">{{ c.ch }}</span>
                }
              </span>
            }
          </button>
          @if (state().title) {<p class="under">{{ state().title }}</p>}
          <p class="hint-tap">{{ 'guide.tapWord' | transloco }}</p>
        </div>
      }
      @case ('dim') {
        <div class="dim">
          <h1 class="title"><app-guide-typewriter [text]="state().title" [speed]="85" [start]="400" /></h1>
          @if (state().prompt) {<p class="prompt" [style.animation-delay.ms]="titleEnd()">{{ state().prompt }}</p>}
          @if (state().payload.visual === 'waves') {
            <span class="waves" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
          } @else {
            <span class="orb" aria-hidden="true"></span>
          }
          <button class="faint" type="button" [style.animation-delay.ms]="titleEnd() + 2200" [disabled]="busy() || pressed()" (click)="go()">{{ state().payload.button ?? ('guide.continue' | transloco) }}</button>
        </div>
      }
      @default {
        @if (state().payload.letter; as letter) {
          <div class="intro">
            @if (state().title) {<h1 class="title"><app-guide-typewriter [text]="state().title" [start]="300" /></h1>}
            <app-guide-letter [paragraphs]="letter" [button]="state().payload.button" [busy]="busy() || pressed()" (done)="go()" />
          </div>
        } @else {
        <div class="intro">
          @if (state().title) {<h1 class="title"><app-guide-typewriter [text]="state().title" [start]="300" /></h1>}
          @if (state().payload.visual === 'lap') {<app-guide-lap [style.--start.ms]="lineStart()" />}
          @for (line of lines(); track $index; let i = $index) {
            <p class="line" [style.animation-delay.ms]="lineStart() + drawMs() + starts()[i]">{{ line }}</p>
          }
          @if (qrSvg(); as svg) {
            <div class="qr" [style.animation-delay.ms]="lineStart() + drawMs() + total()" [innerHTML]="svg" aria-hidden="true"></div>
          }
          @if (!state().payload.wait) {
            <button class="go" type="button" [style.animation-delay.ms]="lineStart() + drawMs() + total() + 400" [disabled]="busy() || pressed()" (click)="go()">{{ state().payload.button ?? ('guide.continue' | transloco) }}</button>
          }
        </div>
        }
      }
    }
  `,
  styleUrl: './tap-step.component.scss',
})
export class GuideTapStep {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly advance = output<void>();

  private readonly fx = inject(GuideFx);
  /** Quando entra cada frase: as compridas demoram mais a ler, por isso a seguinte espera um pouco mais. */
  protected readonly starts = computed(() => {
    let at = 0;
    return this.lines().map((line) => {
      const start = at;
      at += Math.max(LINE_MS, line.length * 55);
      return start;
    });
  });
  /** O tempo todo das frases (o botão e o QR aparecem depois). */
  protected readonly total = computed(() => this.lines().reduce((sum, line) => sum + Math.max(LINE_MS, line.length * 55), 0));
  protected readonly pressed = signal(false);
  /** O QR (SVG) do endereço do passo. A biblioteca só carrega quando há um QR para desenhar. */
  protected readonly qrSvg = signal<SafeHtml | null>(null);
  private readonly sanitizer = inject(DomSanitizer);

  constructor() {
    effect(() => {
      const url = this.state().payload.qr;
      if (!url) {
        this.qrSvg.set(null);
        return;
      }
      void import('qrcode-generator').then(({ default: qrcode }) => {
        const qr = qrcode(0, 'M');
        qr.addData(url);
        qr.make();
        // O SVG é gerado aqui (só quadrados), não vem de fora: pode confiar-se.
        this.qrSvg.set(this.sanitizer.bypassSecurityTrustHtml(qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true })));
      });
    });
  }
  protected readonly look = computed(() => this.state().payload.style ?? 'plain');
  protected readonly word = computed(() => this.state().payload.word ?? this.state().title);
  protected readonly letters = computed(() => [...this.word().replace(/\s+/g, '')]);
  /** A palavra em linhas (uma por palavra), cada letra com o seu número para a animação. */
  protected readonly glowLines = computed(() => {
    let i = 0;
    return this.word()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => [...part].map((ch) => ({ ch, i: i++ })));
  });
  protected readonly titleEnd = computed(() => typingTime(this.state().title, 85, 400));
  /** As frases começam depois do título (se houver) ou logo; com o texto do passo como primeira frase, se não houver frases. */
  protected readonly lines = computed(() => this.state().payload.lines ?? (this.state().prompt ? [this.state().prompt] : []));
  /** Com o desenho de "vem cá", as frases esperam que ele se desenhe quase todo. */
  protected readonly drawMs = computed(() => (this.state().payload.visual === 'lap' ? 3600 : 0));
  protected readonly lineStart = computed(() => (this.state().title ? typingTime(this.state().title, 42, 300) : 300));

  protected go(): void {
    if (this.pressed()) return;
    this.pressed.set(true);
    this.fx.unlock();
    this.fx.soft();
    this.fx.haptic('light');
    this.advance.emit();
  }

  /** A palavra desfaz-se em faíscas e só depois passa ao fim. */
  protected burst(): void {
    if (this.pressed()) return;
    this.pressed.set(true);
    this.fx.unlock();
    this.fx.sparkle();
    this.fx.haptic('success');
    setTimeout(() => this.advance.emit(), 1100);
  }
}
