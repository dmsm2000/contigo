import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../core/language.service';
import { LOCALES } from '../../core/trips.logic';
import { VersionService } from '../../core/version.service';

/** "Versão 1.0.87 · 2 dez, 14:35" e, ao lado, se é a mais recente. Com `detail`, mostra também o botão de atualizar. */
@Component({
  selector: 'app-version-line',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  template: `
    <div class="line" [attr.data-status]="v.status()">
      <span class="text">
        <strong>{{ 'version.label' | transloco }} {{ v.current.version }}</strong>
        @if (built()) {<small>{{ built() }} · {{ v.current.sha }}</small>}
      </span>
      <span class="pill" role="status">
        <i aria-hidden="true"></i>
        @switch (v.status()) {
          @case ('latest') {{{ 'version.latest' | transloco }}}
          @case ('outdated') {{{ 'version.outdated' | transloco: { version: v.newer()?.version } }}}
          @case ('unknown') {{{ 'version.unknown' | transloco }}}
          @case ('dev') {{{ 'version.dev' | transloco }}}
          @default {{{ 'version.checking' | transloco }}}
        }
      </span>
    </div>
    @if (v.status() === 'outdated') {
      <button class="ct-btn update" type="button" [disabled]="v.updating()" (click)="v.updateNow()">
        {{ (v.updating() ? 'version.updating' : 'version.update') | transloco }}
      </button>
      @if (v.notReady()) {<p class="note" role="status">{{ 'version.notReady' | transloco }}</p>}
    } @else if (detail() && (v.status() === 'unknown' || v.status() === 'latest')) {
      <button class="again" type="button" (click)="v.check()">{{ 'version.checkAgain' | transloco }}</button>
    }
  `,
  styles: `
    :host {
      display: block;
      margin: 20px 0 8px;
    }
    .line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 18px;
      background: var(--ct-sf);
    }
    .text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    strong {
      font-size: 14px;
      color: var(--ct-tx);
    }
    small {
      font-size: 12px;
      color: var(--ct-mu);
    }
    .pill {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 26px;
      padding: 0 10px;
      border-radius: 13px;
      background: var(--ct-bg);
      color: var(--ct-mu);
      font-size: 12px;
      font-weight: 600;
    }
    .pill i {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--ct-mu);
    }
    [data-status='latest'] .pill i {
      background: #3cb371;
    }
    [data-status='outdated'] .pill {
      background: var(--tone-morning-bg);
      color: var(--tone-morning-tx);
    }
    [data-status='outdated'] .pill i {
      background: #f0a030;
    }
    [data-status='checking'] .pill i {
      animation: pulse 1s ease-in-out infinite;
    }
    @keyframes pulse {
      50% {
        opacity: 0.3;
      }
    }
    .update {
      width: 100%;
      margin-top: 10px;
    }
    .note {
      margin: 8px 0 0;
      font-size: 13px;
      text-align: center;
      color: var(--ct-mu);
    }
    .again {
      display: block;
      margin: 6px auto 0;
      min-height: 40px;
      border: none;
      background: none;
      color: var(--ct-mu);
      font: 600 13px var(--ion-font-family);
      cursor: pointer;
    }
    @media (prefers-reduced-motion: reduce) {
      .pill i {
        animation: none !important;
      }
    }
  `,
})
export class VersionLineComponent {
  protected readonly v = inject(VersionService);
  private readonly language = inject(LanguageService);
  readonly detail = input(false);

  protected readonly built = computed(() => {
    const at = this.v.current.builtAt;
    if (!at) return '';
    const date = new Date(at);
    const locale = LOCALES[this.language.language()];
    // O mês pede-se sozinho: em pt-PT, dia e mês juntos dão números ("2/12").
    const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(date).replace('.', '').toLowerCase();
    const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date);
    return `${date.getDate()} ${month}, ${time}`;
  });
}
