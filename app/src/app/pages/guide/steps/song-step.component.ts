import { Component, computed, inject, input, output } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuideState, spotifyTrackId } from '../../../core/guide.logic';
import { GuideTypewriter, typingTime } from '../parts/typewriter.component';

/**
 * Uma música: a moldura do Spotify no meio do guia, com a nota dele por cima. O som é do Spotify (não há música no
 * código nem no servidor): sem sessão do Spotify no browser toca um excerto de uns 30 segundos; com sessão, a música
 * inteira. O "Continuar" aparece logo, para ela seguir quando quiser. Se o Spotify não carregar, há a ligação para o abrir.
 */
@Component({
  selector: 'app-guide-song-step',
  imports: [GuideTypewriter, TranslocoPipe],
  template: `
    <div class="song">
      @if (state().title) {<h1 class="title"><app-guide-typewriter [text]="state().title" [start]="300" /></h1>}
      @if (state().prompt) {<p class="prompt" [style.animation-delay.ms]="titleEnd()">{{ state().prompt }}</p>}
      @if (embed(); as src) {
        <div class="card" [style.animation-delay.ms]="titleEnd() + 600">
          <iframe [src]="src" title="Spotify" width="100%" height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>
        </div>
        <a class="open" [href]="openUrl()" target="_blank" rel="noopener" [style.animation-delay.ms]="titleEnd() + 1600">{{ 'guide.songOpen' | transloco }}</a>
      }
      <button class="go" type="button" [style.animation-delay.ms]="titleEnd() + 2600" [disabled]="busy()" (click)="advance.emit()">{{ state().payload.button ?? ('guide.continue' | transloco) }}</button>
    </div>
  `,
  styleUrl: './song-step.component.scss',
})
export class GuideSongStep {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly advance = output<void>();

  private readonly sanitizer = inject(DomSanitizer);
  private readonly id = computed(() => spotifyTrackId(this.state().payload.spotify));
  protected readonly titleEnd = computed(() => typingTime(this.state().title, 42, 300));
  /** Só se monta a moldura para um código de música válido (nunca um endereço qualquer). */
  protected readonly embed = computed<SafeResourceUrl | null>(() => {
    const id = this.id();
    return id ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://open.spotify.com/embed/track/${id}?utm_source=generator&theme=0`) : null;
  });
  protected readonly openUrl = computed(() => `https://open.spotify.com/track/${this.id() ?? ''}`);
}
